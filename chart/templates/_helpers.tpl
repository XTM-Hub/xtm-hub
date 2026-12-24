{{- /* The gateway resources are rendered. Returns "true" or "". Input: root. */ -}}
{{- define "gatewayApi.enabled" -}}
{{- if (.Values.gatewayApi).enabled -}}true{{- end -}}
{{- end }}

{{- /* The HTTPRoutes of the management interfaces are rendered. Returns "true" or "". Input: root. */ -}}
{{- define "gatewayApi.managementEnabled" -}}
{{- if and (include "gatewayApi.enabled" .) .Values.gatewayApi.management -}}true{{- end -}}
{{- end }}

{{- /* The Ingress of the hub host is rendered. Returns "true" or "". Input: root. */ -}}
{{- define "gatewayApi.ingressEnabled" -}}
{{- if not (and (include "gatewayApi.enabled" .) .Values.gatewayApi.replaceIngress) -}}true{{- end -}}
{{- end }}

{{- /* The Ingresses of the management interfaces are rendered. Returns "true" or "". Input: root. */ -}}
{{- define "gatewayApi.managementIngressEnabled" -}}
{{- if not (and (include "gatewayApi.managementEnabled" .) .Values.gatewayApi.replaceIngress) -}}true{{- end -}}
{{- end }}

{{- /* Input: root. */ -}}
{{- define "gatewayApi.validate" -}}
{{- if not (and .Values.gatewayApi.parentRef.name .Values.gatewayApi.parentRef.namespace) -}}
{{- fail "gatewayApi.enabled requires gatewayApi.parentRef.name and gatewayApi.parentRef.namespace (the existing Gateway the routes attach to)" -}}
{{- end -}}
{{- /* without its section, a route would attach to every listener, the HTTP one included */ -}}
{{- if not (and .Values.gatewayApi.parentRef.httpsSectionName .Values.gatewayApi.listenerSets) -}}
{{- fail "gatewayApi.enabled requires the default values of gatewayApi (parentRef.httpsSectionName, listenerSets): upgrade with --reset-then-reuse-values, not --reuse-values" -}}
{{- end -}}
{{- if not (.Capabilities.APIVersions.Has "gateway.networking.k8s.io/v1/HTTPRoute") -}}
{{- fail "gatewayApi.enabled requires the Gateway API CRDs (gateway.networking.k8s.io/v1 HTTPRoute) on the target cluster" -}}
{{- end -}}
{{- if and .Values.gatewayApi.replaceIngress .Values.xtmhub.wwwRedirect -}}
{{- fail "xtmhub.wwwRedirect is served by the Ingress only: unset it before gatewayApi.replaceIngress" -}}
{{- end -}}
{{- end }}

{{- /* Fails when a ListenerSet is rendered on a cluster without the kind. Input: root. */ -}}
{{- define "gatewayApi.requireListenerSet" -}}
{{- if not (.Capabilities.APIVersions.Has "gateway.networking.k8s.io/v1/ListenerSet") -}}
{{- fail "gatewayApi.listenerSets.enabled requires the ListenerSet CRD (gateway.networking.k8s.io/v1, Gateway API v1.5 or later) on the target cluster; disable it to attach every host to gatewayApi.parentRef.httpsSectionName" -}}
{{- end -}}
{{- end }}

{{- /* The labels block of a gateway resource, from gatewayApi.labels; empty without labels. Input: root. */ -}}
{{- define "gatewayApi.labels" -}}
{{- with .Values.gatewayApi.labels -}}
labels:
  {{- toYaml . | nindent 2 }}
{{- end -}}
{{- end }}

{{- /*
A map with others on top, as YAML. Not merge, which ignores the empty values that blank a key.
Input: dict "base" (map) "overrides" (map or nothing).
*/ -}}
{{- define "gatewayApi.override" -}}
{{- $result := deepCopy .base -}}
{{- range $key, $value := .overrides }}
{{- $_ := set $result $key $value }}
{{- end }}
{{- toYaml $result }}
{{- end }}

{{- /*
The annotations of an Ingress, with gatewayApi.ingressAnnotations on top while its host also has a route.
The chart's ones are left as written otherwise.
Input: dict "root" (root context) "routed" (the host has a route) "annotations" (the rendered YAML).
*/ -}}
{{- define "gatewayApi.ingressAnnotations" -}}
{{- $overrides := dict -}}
{{- if .routed -}}
{{- $overrides = .root.Values.gatewayApi.ingressAnnotations | default dict -}}
{{- end -}}
{{- if $overrides -}}
{{- include "gatewayApi.override" (dict "base" (fromYaml .annotations) "overrides" $overrides) -}}
{{- else -}}
{{- .annotations | trim -}}
{{- end -}}
{{- end }}

{{- /*
parentRef of an HTTPS route: its listener in the release ListenerSet, or the HTTPS listener of the Gateway
without ListenerSets. Input: dict "root" (root context) "listenerSet" (ListenerSet name) "section" (its listener name).
*/ -}}
{{- define "gatewayApi.httpsParentRef" -}}
{{- $parentRef := .root.Values.gatewayApi.parentRef -}}
{{- if .root.Values.gatewayApi.listenerSets.enabled -}}
- group: gateway.networking.k8s.io
  kind: ListenerSet
  name: {{ .listenerSet }}
  sectionName: {{ .section }}
{{- else -}}
- group: gateway.networking.k8s.io
  kind: Gateway
  name: {{ $parentRef.name }}
  namespace: {{ $parentRef.namespace }}
  sectionName: {{ $parentRef.httpsSectionName }}
{{- end -}}
{{- end }}

{{- /* The ListenerSet header, attached to the Gateway. Input: dict "root" (root context) "name". */ -}}
{{- define "gatewayApi.listenerSet" -}}
{{- include "gatewayApi.requireListenerSet" .root }}
apiVersion: gateway.networking.k8s.io/v1
kind: ListenerSet
metadata:
  name: {{ .name }}
  {{- with include "gatewayApi.labels" .root }}{{ . | nindent 2 }}{{ end }}
spec:
  parentRef:
    group: gateway.networking.k8s.io
    kind: Gateway
    name: {{ .root.Values.gatewayApi.parentRef.name }}
    namespace: {{ .root.Values.gatewayApi.parentRef.namespace }}
  listeners:
{{- end }}

{{- /* One HTTPS listener of a ListenerSet. Input: dict "root" (root context) "name" "hostname" "secretName". */ -}}
{{- define "gatewayApi.listener" -}}
- name: {{ .name }}
  protocol: HTTPS
  port: {{ .root.Values.gatewayApi.listenerSets.port }}
  hostname: {{ .hostname | quote }}
  tls:
    mode: Terminate
    certificateRefs:
      - name: {{ .secretName }}
    {{- with .root.Values.gatewayApi.listenerSets.tlsOptions }}
    options:
      {{- toYaml . | nindent 6 }}
    {{- end }}
  allowedRoutes:
    namespaces:
      from: Same
{{- end }}

{{- /*
cert-manager does not watch ListenerSets nor HTTPRoutes: once the Ingress is gone, the certificate its
cert-manager shim maintained is requested explicitly, for the same secret.
Input: dict "root" (root context) "name" (Certificate and secret name) "issuer" (ClusterIssuer) "dnsNames".
*/ -}}
{{- define "gatewayApi.certificate" -}}
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: {{ .name }}
  {{- with include "gatewayApi.labels" .root }}{{ . | nindent 2 }}{{ end }}
spec:
  secretName: {{ .name }}
  issuerRef:
    name: {{ .issuer }}
    kind: ClusterIssuer
  dnsNames:
    {{- toYaml .dnsNames | nindent 4 }}
{{- end }}

{{- /*
An HTTPS route of one host to one Service, with gatewayApi.annotations on top of the chart's annotations.
Input: dict "root" (root context) "name" "hostname" "parentRef" (rendered) "annotations" (the chart's) "backend" "port".
*/ -}}
{{- define "gatewayApi.route" -}}
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: {{ .name }}
  annotations:
    {{- include "gatewayApi.override" (dict "base" .annotations "overrides" .root.Values.gatewayApi.annotations) | nindent 4 }}
  {{- with include "gatewayApi.labels" .root }}{{ . | nindent 2 }}{{ end }}
spec:
  hostnames:
    - {{ .hostname }}
  parentRefs:
    {{- .parentRef | nindent 4 }}
  rules:
    - backendRefs:
        - name: {{ .backend }}
          port: {{ .port }}
      {{- with .root.Values.gatewayApi.requestTimeout }}
      timeouts:
        request: {{ . }}
      {{- end }}
{{- end }}

{{- /* The HTTP to HTTPS redirect route of hostnames. Input: dict "root" (root context) "name" "hostnames". */ -}}
{{- define "gatewayApi.redirectRoute" -}}
{{- $parentRef := .root.Values.gatewayApi.parentRef -}}
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: {{ .name }}
  annotations:
    # redirect routes never own the DNS: the HTTPS routes are the single DNS source of a host
    external-dns.alpha.kubernetes.io/controller: ignore
  {{- with include "gatewayApi.labels" .root }}{{ . | nindent 2 }}{{ end }}
spec:
  hostnames:
    {{- toYaml .hostnames | nindent 4 }}
  parentRefs:
    - group: gateway.networking.k8s.io
      kind: Gateway
      name: {{ $parentRef.name }}
      namespace: {{ $parentRef.namespace }}
      sectionName: {{ $parentRef.httpSectionName }}
  rules:
    - filters:
        - type: RequestRedirect
          requestRedirect:
            scheme: https
            statusCode: {{ .root.Values.gatewayApi.redirectStatusCode }}
{{- end }}

{{- /*
A Prometheus operator Probe of routed hosts, for the hosts probed through their Ingress (Blackbox discovery
of the prometheus.io/probe annotation), at the same URLs. Input: dict "root" (root context) "name" "targets".
*/ -}}
{{- define "gatewayApi.probe" -}}
{{- $probe := .root.Values.gatewayApi.probe -}}
apiVersion: monitoring.coreos.com/v1
kind: Probe
metadata:
  name: {{ .name }}
  labels:
    {{- include "gatewayApi.override" (dict "base" (dict "prometheus.io/probe" "true") "overrides" .root.Values.gatewayApi.labels) | nindent 4 }}
spec:
  {{- with $probe.jobName }}
  jobName: {{ . | quote }}
  {{- end }}
  module: {{ $probe.module }}
  prober:
    url: {{ required "gatewayApi.probe.proberUrl is required with gatewayApi.probe.enabled" $probe.proberUrl }}
    path: {{ $probe.proberPath }}
  targets:
    staticConfig:
      static:
        {{- toYaml .targets | nindent 8 }}
      relabelingConfigs:
        # the host as instance, as for the Blackbox probes of the Ingresses
        - sourceLabels: [__param_target]
          regex: 'https://([^/]+)/.*'
          targetLabel: instance
{{- end }}
