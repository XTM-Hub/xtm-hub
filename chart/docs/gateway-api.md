# Gateway API (`gatewayApi`)

With `gatewayApi.enabled: true`, the chart renders standard Gateway API `HTTPRoute`s for the hub host, attached
to an existing Gateway (`gatewayApi.parentRef`). It works with any Gateway API implementation: everything
specific to one (timeouts, retries, body size, IP allowlists...) goes in `gatewayApi.extraObjects`.

## Prerequisites

- The Gateway API CRDs (`gateway.networking.k8s.io/v1`).
- A Gateway with an HTTPS listener (`parentRef.httpsSectionName`, `https` by default) and an HTTP listener
  (`parentRef.httpSectionName`, `http` by default) that accept routes, and ListenerSets, from the release
  namespace.
- With `listenerSets.enabled` (default): the `ListenerSet` kind (Gateway API v1.5 or later). Every host
  has its own certificate and gets its own HTTPS listener in a ListenerSet of the release. Without
  ListenerSets, every host uses the HTTPS listener of the Gateway, which must then serve their certificate.
- With `replaceIngress`: cert-manager, for the certificates the chart then requests (`tls_issuer`). The
  HTTP-01 challenges must reach the solver: an issuer whose solver is an Ingress class cannot renew a host
  whose DNS points to the Gateway.
- external-dns started with `--gateway-listener-sets`, if it publishes the DNS from the routes: without it, the hosts
  with their own listener in a ListenerSet get no record.
- With `probe.enabled`: the Prometheus operator `Probe` CRD (`monitoring.coreos.com/v1`) and a Blackbox
  exporter (`probe.proberUrl`).
- The client address: the API trusts one proxy hop (`trust_proxy` of its configuration, `TRUST_PROXY`), on
  which its IP rate limits rely. The Gateway must be the only proxy in front of the hub and append the client
  address to `X-Forwarded-For`, as ingress-nginx does. Before moving the DNS, check the address the API sees,
  including with a forged `X-Forwarded-For` header.

## Values

| Value | Default | Description |
|---|---|---|
| `enabled` | `false` | Render the route of the hub host. |
| `replaceIngress` | `false` | Stop rendering the Ingresses of the routed hosts. |
| `management` | `false` | Also route minio, pgadmin and kibana (when its Ingress is enabled). The elasticsearch Ingress is never routed. |
| `parentRef.name`, `parentRef.namespace` | `""` | The Gateway. Required. |
| `parentRef.httpsSectionName` | `https` | HTTPS listener of the Gateway, used without ListenerSets. |
| `parentRef.httpSectionName` | `http` | HTTP listener of the Gateway, for the redirects to HTTPS. Empty = no redirect route. |
| `listenerSets.enabled`, `.port`, `.tlsOptions` | `true`, `443`, `{}` | ListenerSet listeners of the hosts, and their `tls.options`. |
| `annotations` | `{}` | Added to every HTTPS route (e.g. external-dns). |
| `ingressAnnotations` | `{}` | Added to (overriding) the Ingresses of the routed hosts, while they exist. |
| `labels` | `{}` | Added to every gateway resource. |
| `requestTimeout` | `0s` | Request timeout of the routes (`0s` = none). |
| `redirectStatusCode` | `301` | Status code of the redirects to HTTPS. |
| `probe.*` | disabled | Probe of the hub host, at the URL of its Ingress probe. The management hosts are not probed through the routes. |
| `extraObjects` | `[]` | Extra manifests rendered with the routes, through `tpl`. |

The HTTPS routes are named `<namespace>-<release>-route` and `-<minio|pgadmin|kibana>-route`; the redirect
routes `-redirect` and `-management-redirect` never own the DNS (`external-dns.alpha.kubernetes.io/controller: ignore`).

## From Ingress to routes

On a release installed before `gatewayApi` existed, upgrade with `--reset-then-reuse-values` rather than
`--reuse-values`, which would leave out the defaults the routes need.

1. `enabled: true`: the routes are rendered next to the Ingresses, which keep serving and owning the DNS. Use
   `ingressAnnotations` and `annotations` to choose which side external-dns publishes and which side is probed
   (e.g. `external-dns.alpha.kubernetes.io/controller: ignore` and `prometheus.io/probe: "false"` on the
   Ingresses with `probe.enabled: true`, once the DNS moves to the Gateway).
2. `replaceIngress: true`: the Ingresses of the routed hosts are removed. The hosts then get an explicit
   cert-manager `Certificate` for the same secret (`xtmhub-cert`, and `xtmhub-cert-minio`,
   `xtmhub-cert-pgadmin`, `xtmhub-cert-kibana` with `management`), which the cert-manager shim of the Ingress
   maintained so far. `xtmhub.wwwRedirect` is only served by the Ingress: the chart refuses it with
   `replaceIngress`.

The routes carry none of the nginx annotations of the Ingresses (the body size, the retries, the connection
timeout, the IP allowlists of the management interfaces, `kibana.ingress.annotations`...): give the equivalent
policies of the implementation in `extraObjects`, or the routed hosts lose them.

A Certificate created by the cert-manager shim is owned by its Ingress and is not managed by Helm. Before
`replaceIngress: true`, hand it over to the release, or Helm refuses to create it:

```sh
release=<release name>
namespace=<namespace>
# xtmhub-cert, plus xtmhub-cert-minio, xtmhub-cert-pgadmin and xtmhub-cert-kibana with management
for certificate in xtmhub-cert; do
  kubectl -n "$namespace" patch certificate "$certificate" --type=json \
    -p='[{"op":"remove","path":"/metadata/ownerReferences"}]'
  kubectl -n "$namespace" label certificate "$certificate" app.kubernetes.io/managed-by=Helm --overwrite
  kubectl -n "$namespace" annotate certificate "$certificate" \
    meta.helm.sh/release-name="$release" meta.helm.sh/release-namespace="$namespace" --overwrite
done
```

## Implementation policies (`extraObjects`)

Each item is a map or a string, rendered through `tpl` with the chart context. Example with kgateway, for the
body size, retries and connection timeout the nginx Ingress applies to the hub host:

```yaml
gatewayApi:
  extraObjects:
    - apiVersion: gateway.kgateway.dev/v1alpha1
      kind: TrafficPolicy
      metadata:
        name: "{{ .Release.Namespace }}-{{ .Release.Name }}-policy"
      spec:
        targetRefs:
          - group: gateway.networking.k8s.io
            kind: HTTPRoute
            name: "{{ .Release.Namespace }}-{{ .Release.Name }}-route"
        buffer:
          maxRequestSize: 256Mi
        retry:
          attempts: 3
          retryOn: [connect-failure, reset, retriable-status-codes]
          statusCodes: [502, 503, 504]
    - apiVersion: gateway.kgateway.dev/v1alpha1
      kind: BackendConfigPolicy
      metadata:
        name: "{{ .Release.Namespace }}-{{ .Release.Name }}-backend"
      spec:
        targetRefs:
          - group: ""
            kind: Service
            name: xtmhub-front
        connectTimeout: 30s
```
