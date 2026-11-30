{{- /* Defaults to nginx when unset. An unsupported value fails: a typo must not silently drop the gateway resources. */ -}}
{{- define "gatewayApi.mode" -}}
{{- $mode := "nginx" -}}
{{- if ne (.Values.gatewayApi).mode nil -}}
{{- $mode = (.Values.gatewayApi).mode -}}
{{- end -}}
{{- if not (has $mode (list "nginx" "dual" "kgateway")) -}}
{{- fail (printf "gatewayApi.mode %q is not supported: use nginx, dual or kgateway" $mode) -}}
{{- end -}}
{{ $mode }}
{{- end }}

{{- /* The gateway objects (ListenerSet, HTTPRoutes, policies) are rendered. Returns "true" or "". */ -}}
{{- define "gatewayApi.enabled" -}}
{{- if ne (include "gatewayApi.mode" .) "nginx" -}}true{{- end -}}
{{- end }}

{{- /* The nginx Ingresses are rendered. Returns "true" or "". */ -}}
{{- define "gatewayApi.ingressEnabled" -}}
{{- if ne (include "gatewayApi.mode" .) "kgateway" -}}true{{- end -}}
{{- end }}

{{- /* Defaults to nginx when unset. An unsupported value fails: a typo must not silently move the DNS back to nginx. */ -}}
{{- define "gatewayApi.dnsOwner" -}}
{{- $dnsOwner := "nginx" -}}
{{- if ne (.Values.gatewayApi).dnsOwner nil -}}
{{- $dnsOwner = (.Values.gatewayApi).dnsOwner -}}
{{- end -}}
{{- if not (has $dnsOwner (list "nginx" "kgateway")) -}}
{{- fail (printf "gatewayApi.dnsOwner %q is not supported: use nginx or kgateway" $dnsOwner) -}}
{{- end -}}
{{ $dnsOwner }}
{{- end }}

{{- /*
external-dns publishes the gateway IP: always in kgateway mode, and in dual mode only once
gatewayApi.dnsOwner is set to kgateway (manual switch). Returns "true" or "".
*/ -}}
{{- define "gatewayApi.dnsOnGateway" -}}
{{- $mode := include "gatewayApi.mode" . -}}
{{- $dnsOwner := include "gatewayApi.dnsOwner" . -}}
{{- if or (eq $mode "kgateway") (and (eq $mode "dual") (eq $dnsOwner "kgateway")) -}}true{{- end -}}
{{- end }}

{{- /*
Rejects the settings the gateway path cannot honour yet, instead of silently dropping a redirect or an
access control at cutover. Input: root.
*/ -}}
{{- define "gatewayApi.validate" -}}
{{- if and (include "gatewayApi.dnsOnGateway" .) .Values.xtmhub.wwwRedirect -}}
{{- fail "xtmhub.wwwRedirect relies on ingress-nginx and is not supported while DNS is on kgateway: unset it" -}}
{{- end -}}
{{- if and .Values.gatewayApi.migrateManagement .Values.kibana.enabled .Values.kibana.ingress.enabled -}}
{{- range $key, $_ := (.Values.kibana.ingress.annotations | default dict) -}}
{{- if hasPrefix "nginx.ingress.kubernetes.io/auth-" $key -}}
{{- fail (printf "the annotation %s of kibana.ingress has no equivalent in gatewayApi mode: the authentication would be dropped at cutover" $key) -}}
{{- end -}}
{{- if eq $key "nginx.ingress.kubernetes.io/denylist-source-range" -}}
{{- fail "the annotation nginx.ingress.kubernetes.io/denylist-source-range of kibana.ingress is not read in gatewayApi mode: the kibana whitelist would let the denied subnets through" -}}
{{- end -}}
{{- end -}}
{{- end -}}
{{- end }}

{{- /*
Annotations set by the user on an Ingress. The external-dns controller one is dropped when the chart
already sets it to ignore, so that the generated value wins and the key is not emitted twice.
Input: dict "annotations" (the user map) "ignored" (the chart sets controller: ignore).
*/ -}}
{{- define "gatewayApi.customAnnotations" -}}
{{- $annotations := .annotations -}}
{{- if .ignored -}}
{{- $annotations = omit $annotations "external-dns.alpha.kubernetes.io/controller" -}}
{{- end -}}
{{- if $annotations -}}
{{- toYaml $annotations -}}
{{- end -}}
{{- end }}
