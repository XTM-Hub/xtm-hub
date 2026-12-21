# Gateway API migration

`gatewayApi.mode` is `nginx` (default), `dual` (Ingress and kgateway side by side) or `kgateway`
(no Ingress). In `dual`, `gatewayApi.dnsOwner` chooses who external-dns publishes the IP of
(`nginx` by default, `kgateway` to switch the DNS). The minio, pgadmin and kibana interfaces only
follow with `gatewayApi.migrateManagement: true`. The elasticsearch Ingress stays on nginx: its backend
is HTTPS and its annotations carry the mTLS settings.

Anything but `dual` or `kgateway` for `gatewayApi.mode`, and anything but `kgateway` for
`gatewayApi.dnsOwner`, is `nginx`, a typo included: check the rendered resources after changing them.

## Availability probe (`gatewayApi.probe`)

The platform Blackbox discovery only reads Ingresses. Once the DNS is on kgateway (`kgateway` mode, or
`dual` with `gatewayApi.dnsOwner: kgateway`), the Ingress stops being probed (`prometheus.io/probe:
"false"`) and the chart renders a Prometheus operator Probe for the host instead, so the host is probed
once, on the side that serves it.

Only the hub host is probed. The minio, pgadmin and kibana interfaces are no longer monitored once
migrated (`gatewayApi.migrateManagement: true` with the DNS on kgateway): their Ingresses stop being
probed, and no Probe replaces them.

`gatewayApi.probe.enabled: true` is therefore required in those modes, and the upgrade fails without it,
rather than leaving the instance unmonitored. Before switching the DNS:

- the target cluster must have the Probe CRD (`monitoring.coreos.com/v1`);
- `gatewayApi.probe.proberUrl` must point to the Blackbox exporter (`host:port`).

## Client addresses and management whitelists

The Hub API needs the original client address when its DNS moves to kgateway, even when management
migration is disabled. Its anonymous GraphQL and document download IP limits skip private `req.ip`
values, while other IP limits group callers by this address. If the API resolves a node or proxy
address instead of the client address, those limits can be bypassed or shared by unrelated callers.

Configure the pool's forwarded headers and the API's `TRUST_PROXY` for the verified proxy path. Do not
increase the trusted-hop count without validating every path by which requests can reach the API.
Before switching the Hub DNS, test the gateway directly with the intended hostname and verify that
the API resolves the public address of the test client, including when the request carries a forged
`X-Forwarded-For: 10.0.0.1`. Do not switch the Hub DNS until these checks pass.

With `gatewayApi.migrateManagement: true`, the pool must present the original client address to the
kgateway IP whitelists, or derive it through a correctly configured trusted proxy. If all requests
appear to come from a node or proxy address inside an allowed range, the whitelist cannot distinguish
outside clients; the default whitelists include `10.0.0.0/8`.

Before switching DNS, verify the client address used by the pool's IP checks. Test the gateway directly
with the intended hostname from both an allowed address and an address outside the whitelist: the first
must reach the interface and the second must be rejected. Do not migrate management traffic until this
check passes for every enabled interface.

Helm creates the management routes before their whitelist policies (it applies the kinds it does not know
in alphabetical order), and the routes do not depend on the policies. A failed upgrade can therefore leave
a route open until the policy exists. Upgrade with `--atomic` (`--rollback-on-failure` on Helm 4) so a
failure rolls back, then check that an address outside the whitelist is rejected on every interface.

## Handing a Certificate over to the chart (`dual` to `kgateway`)

The cert-manager shim of the Ingresses creates the Certificates while the Ingresses exist. Once they are
gone (`kgateway` mode) the chart renders them itself, but Helm refuses to take over a Certificate it does
not own, and the shim's Certificates are deleted with the Ingress they belong to. Before the upgrade to
`kgateway`, detach and adopt each Certificate:

```sh
release=<release name>
namespace=<namespace>
# xtmhub-cert, plus xtmhub-cert-minio, xtmhub-cert-pgadmin and xtmhub-cert-kibana with migrateManagement
for certificate in xtmhub-cert; do
  kubectl -n "$namespace" patch certificate "$certificate" --type=json \
    -p='[{"op":"remove","path":"/metadata/ownerReferences"}]'
  kubectl -n "$namespace" label certificate "$certificate" app.kubernetes.io/managed-by=Helm --overwrite
  kubectl -n "$namespace" annotate certificate "$certificate" \
    meta.helm.sh/release-name="$release" meta.helm.sh/release-namespace="$namespace" --overwrite
done
```

The Secrets are kept, so the hosts keep their certificate during the switch.

## Certificates issued with an nginx HTTP-01 solver

The HTTP listener of the pool redirects every path to HTTPS, `/.well-known/acme-challenge/` included.
A ClusterIssuer whose solver is the nginx Ingress HTTP-01 one (`le-prod-http`) can therefore not issue
or renew the certificates of a host once its DNS is on kgateway, because the challenge reaches the gateway
instead of the solver. Every host of this chart has its own certificate: use a DNS-01 issuer for
`tls_issuer` before switching the DNS.

## www redirect

`xtmhub.wwwRedirect` is an ingress-nginx annotation. It keeps working in `dual` mode while nginx owns the
DNS, but the chart refuses it once the DNS is on kgateway (`kgateway` mode, or `dual` with
`gatewayApi.dnsOwner: kgateway`): unset it first.

## Cache headers of the static assets

The gateway adds no `Cache-Control` header: the front sets its own. nginx added `Cache-Control: public`
and a one month expiry to the static assets of successful responses only, which the gateway cannot
restrict to a status.

## Request buffering and gateway capacity

The gateway policies buffer request bodies in memory, with limits of 256Mi per request for the Hub,
Minio and pgAdmin, and 512Mi per request for Kibana. These are per-request limits, not a total memory
budget: concurrent uploads multiply the memory required in the shared gateway pool.

Before sending traffic to kgateway, size and load-test the pool for concurrent uploads across all
hosted applications, leaving headroom for Envoy and other traffic. Monitor memory during cutover;
exhausting the pool can disrupt other applications sharing it.
