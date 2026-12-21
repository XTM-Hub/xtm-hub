# Security Policy

## Supported Versions

Only the latest stable release of XTM Hub is supported for updates and bug fixes. The latest release is listed on the [releases page](https://github.com/XTM-Hub/xtm-hub/releases/latest). Any previous version is not supported, and users are advised to use it "at their own risk".

The hosted service at [hub.filigran.io](https://hub.filigran.io) always runs the latest release.

## Reporting a Vulnerability

Please report (suspected) security vulnerabilities via GitHub's security advisory reporting system: submit your vulnerability via [this link](https://github.com/XTM-Hub/xtm-hub/security/advisories/new).

**Do not report a vulnerability in a public issue, a pull request, a discussion or the community Slack.**

Please note the following requirements (all are required):

* Summary of the suspected vulnerability
* Detailed information as to what the suspected vulnerability does and what it has access to
* Proof of Concept (code samples at minimum, reproduction video optional)
  * The PoC must show how the vulnerability can actually access sensitive data or perform an unauthorized action. Simply triggering an alert popup in a browser is not a security vulnerability.
* Impact summary (who does this impact and how)

Optionally you may also add your estimated CVSS 3.1 score, though we may adjust it. There is no need to submit a CVE request, as we will do that as part of the advisory process.

You will receive a response from us within 72 hours. If the issue is confirmed, we will release a patch as soon as possible depending on complexity, but historically within a few days.

Please note that we follow a very strict internal and public disclosure policy. Typically, a patch will be issued and included in a release. We then place a warning that a security vulnerability has been patched and delay detailed disclosure by 2 to 8 weeks depending on the severity of the issue. If you have any resources, such as blog posts, that you intend to publish and would like us to include in our disclosure, please advise us as soon as possible.

Before doing any public disclosure, we ask that you speak to us first, to ensure we are not releasing too much information before a patch is available and users have had time to upgrade.

## Scope

In scope: the code in this repository (backend, frontend, deployment chart) and the hosted service at [hub.filigran.io](https://hub.filigran.io).

Please do not:

* Access, modify or exfiltrate data that does not belong to you. Stop as soon as you have shown the issue, and report it.
* Run denial-of-service, load or automated scanning tests against the hosted service.
* Use social engineering, phishing or physical attacks against Filigran staff, users or infrastructure.

Vulnerabilities in the products XTM Hub connects to, such as [OpenCTI](https://github.com/OpenCTI-Platform/opencti) or [OpenAEV](https://github.com/OpenAEV-Platform/openaev), must be reported in their own repositories.

## Security Process Summary

Below is a breakdown of our security process in order to set expectations:

* Initial submission of the vulnerability via GitHub's Advisory system
* Begin internal tracking and communication to the reporter
* Internal validation of the vulnerability
* Internal notification and scheduling for patch development
* Begin development of the patch
* Validation of the patch (internally and with the reporter)
* GitHub advisory cleanup
* Requesting of a CVE via GitHub
* Disclosure and communication draft
* Patch released with an initial warning via the release notes
* Email communication to Filigran Enterprise customers
* Mandatory waiting period (between 2 and 8 weeks)
* Publishing the GitHub Advisory and CVE
* Public disclosure (via blog post)
* Email communication to Filigran Enterprise customers

## Other reporting platforms and bounties

Filigran does not support other reporting platforms: all security vulnerabilities must be reported via the GitHub Advisory system. If you are unable to report via this method, you may open a security ticket with us by emailing [security@filigran.io](mailto:security@filigran.io) and we will create one on your behalf. However, if you do not have a GitHub user account, we will not be able to share the private fork, pull request, or any other information with you during the process.

List of some (though not all) platforms we do not support:

* huntr.dev
* Direct email or communication to Filigran employees (Slack or email)
* Stack Overflow

Filigran does not currently offer, and has no plans to offer, any bug bounties, swag, or any other reward for reporting vulnerabilities. At most, during our public disclosure, we can give credit to the reporter and link to any social accounts you wish to have us add, including linking to your own blog post detailing the vulnerability if you wish.
