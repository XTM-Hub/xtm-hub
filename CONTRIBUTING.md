# Contributing to XTM Hub

Thank you for reading this documentation and considering making your contribution to the project. Any contribution that helps us improve the platform is valuable and much appreciated.

In order to help you understand the project, where we are heading and how you can contribute, below are several resources and answers.

Do not hesitate to shoot us an [email](mailto:contact@filigran.io) or join us on our [Slack channel](https://community.filigran.io). Most of the articles below are an introduction for our [detailed documentation](https://docs.hub.filigran.io/latest/).


## Why contribute?

[XTM Hub](https://filigran.io/solutions/xtm-hub/) is the **unified entry point** for Filigran's ecosystem.
It allows community members, prospects and customers to easily discover our offerings, access resources, and engage with one another (if you want to know more about XTM Hub, you can read the [detailed documentation](https://docs.hub.filigran.io/latest/)).

Whether you are an organisation or an individual working or studying in the field of cybersecurity and cyberdefense, or simply as an individual looking for a technical challenge, contributing to the XTM Hub project may represent a great opportunity for you.

* You will be able to adapt the tool to your core interests and methods of work by developing features or fixing bugs you are most interested in.


## Code of Conduct

XTM Hub has adopted a Code of Conduct that we expect project participants to adhere to. Please read the [full text](https://github.com/XTM-Hub/xtm-hub/blob/main/CODE_OF_CONDUCT.md) so that you can understand which actions will and will not be tolerated.


## How can you contribute?

Any contribution is appreciated, and many don’t imply coding. Contributions can range from a suggestion for improving documentation, requesting a new feature, reporting a bug, to developing features or fixing bugs yourself.

For general suggestions or questions about the project or the documentation, you can open an issue on the repository with the label "question". We will answer as soon as possible. If you do not wish to publish on the repository, please see the section below [**"How can you get in touch for other questions?"**](#howcanyougetintouchforotherquestions).

* Just using XTM Hub and opening issues if everything is not working as expect will be a huge step forward. See our section about opening an issue. To report a bug, please refer to the [bug reporting module](https://github.com/XTM-Hub/xtm-hub/issues/new?template=1-bug_report.md). To suggest a new feature, please fill in the feature request [form](https://github.com/XTM-Hub/xtm-hub/issues/new?template=2-feature_request.md).

* Don’t hesitate to flag us an issue with the documentation or the templates if you find them incomplete or not clear enough. You can do that either by opening a [bug report](https://github.com/XTM-Hub/xtm-hub/issues/new?template=1-bug_report.md) or by sending us a message on our [Slack channel](https://community.filigran.io).

* You can look through opened issues and help triage them (ask for more information, suggest workarounds, suggest label, flag issues etc.)

* If you are interested in contributing to the development of XTM Hub, please refer to the [detailed documentation](https://docs.hub.filigran.io/latest/). You can either fix an issue that is meaningful to you or develop a feature requested by others.

* All commit and Pull Request titles follow the [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) convention — see the **Commit, pull request & issue conventions** section below. The old `[package]` bracket prefix is **discontinued**; use the package (`backend`, `frontend`, `doc`) as the lowercase scope instead (e.g. `feat(frontend): add card component (#123)`).


### How can you get in touch for other questions?

If you need support or you wish to engage a discussion about the XTM Hub platform, feel free to join us on our [Slack channel](https://community.filigran.io). You can also send us an [email](mailto:contact@filigran.io).


<!-- filigran-conventions:start -->
## Commit, pull request & issue conventions

To keep the backlog consistent and searchable across all Filigran projects, this
repository follows a shared title and label convention. The full taxonomy lives
in [`.github/LABELS.md`](.github/LABELS.md). In short:

* **Titles** — All commit, pull request and issue titles follow the
  [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
  specification with a GitHub issue reference:
  `type(scope?)!?: description (#issue)` (e.g.
  `feat(api): add bulk export endpoint (#1234)`). The description starts with a
  lowercase letter and has no trailing period; preserve acronyms and proper
  nouns. Types: `feat`, `fix`, `chore`, `docs`, `style`, `refactor`, `perf`,
  `test`, `build`, `ci`, `revert`.

* **No more bracket prefixes** — The old `[backend]` / `[frontend]` /
  `[component]` prefixes are **discontinued**; use a Conventional Commits scope
  instead (e.g. `fix(backend): ...`).

* **GitHub reference** — Pull request titles **must** end with the related issue
  reference, e.g. `(#1234)` (the PR title becomes the squash-merge commit). Every
  pull request must be linked to an issue. Enforcement is preventive and applied
  at the organization level; **Renovate** pull requests are exempt.

* **Signed commits** — All commits must be signed. See the
  [GitHub documentation on signing commits](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits).

* **Labels** — Every **issue** carries one primary type label matching its title
  prefix (`feature` for `feat:`, `bug` for `fix:`, `documentation` for `docs:`)
  plus optional area labels, and its GitHub **Type** (Feature / Bug / Task) set
  to match. **Pull requests carry a restricted label set** — exactly one
  ownership label (`filigran team` or `community`), optionally `vibe-coded` (an
  AI-assisted change the author reviews first), and the automatic language /
  `dependencies` labels. Type, area/scope and workflow labels are issue-only. Do
  not use the deprecated `enhancement` / `feature request` labels — use
  `feature`. See [`.github/LABELS.md`](.github/LABELS.md) for the shared palette
  ([`.github/labels.yml`](.github/labels.yml)).
<!-- filigran-conventions:end -->


## AI coding agents

The repository is set up for **Claude Code** and **GitHub Copilot** at the same time, from one corpus of guidance.
You do not have to configure anything: clone the repo and your tool picks up its own entry point.

| | Claude Code | GitHub Copilot |
| --- | --- | --- |
| Entry point | `CLAUDE.md`, whose only line is `@AGENTS.md`. With both files present Claude Code reads `CLAUDE.md` and pulls `AGENTS.md` in through that import — so **edit `AGENTS.md`** | [`.github/copilot-instructions.md`](.github/copilot-instructions.md), which `@`-includes `AGENTS.md` too |
| Per-area rules | [`.claude/rules/*.md`](.claude/rules), loaded only when a file matches their `paths` glob | the same files, `@`-included by `copilot-instructions.md` — all of them, always |
| Skills | [`.claude/skills/*/SKILL.md`](.claude/skills) | the same directory, which Copilot reads natively |
| Agents | [`.claude/agents/*.md`](.claude/agents) | [`.github/agents/*.agent.md`](.github/agents) |
| Shared settings | `.claude/settings.json` | — |

Every rule exists exactly once, in `.claude/rules/`. There are no symlinks, no generated copies and no
`.github/instructions/` directory. Copilot gets the whole set through one `@` include line per rule in
`copilot-instructions.md`.

**Why Copilot gets them unscoped.** Its path-scoped mechanism cannot be relied on here: the CLI discovers
`.github/instructions/` files but never applies their `applyTo` glob (measured, not assumed), and Copilot in
JetBrains does not read `AGENTS.md` at all. An `@` include is expanded in `copilot-instructions.md`, `AGENTS.md`
and `CLAUDE.md`, but never in a `*.instructions.md` file. Including everything unconditionally is the only shape
that reaches every Copilot client without duplicating a single line. Claude Code keeps proper scoping.

### Where to make a change

- **A rule that is true in every session** (a command, a mandatory convention, repository etiquette) → `AGENTS.md`.
  Keep it short: it is loaded into every conversation, and a bloated entry point makes agents ignore the rules that
  matter.
- **A rule for one area of the codebase** → the matching `.claude/rules/*.md`, adjusting its `paths` glob if the
  scope changes. Never copy its content into `AGENTS.md`. A brand-new rule also needs its `@` include line in
  `copilot-instructions.md`, or Copilot will not see it.
- **What a functional use case does and why** (purpose, key concepts, data model, entry points, invariants,
  design choices with their PR, owner) → its `.claude/rules/use-cases/<use-case>.md`, scoped by `paths` to the
  use case's code and public documentation page. Technical-layer rules stay in the files above: a use case file
  links to them and never restates them. The owner named at the top reviews changes to it.
- **A task playbook** (how to write a migration, how to review) → a skill under `.claude/skills/`.
- **Agent behaviour** → **both** `.claude/agents/<name>.md` and `.github/agents/<name>.agent.md`. This is the only
  deliberate duplication in the setup: the two tools name their tools differently, so the files cannot be shared.
  Their behavioural rules must stay identical; only the frontmatter `tools:` list may differ.

### Local settings

`.claude/settings.json` is committed and shared: it pre-approves the repository's own `yarn` and read-only `git`
commands, and blocks edits to generated output. Put anything personal in `.claude/settings.local.json`, which is
gitignored.

### Keeping it honest

This guidance drifts as the code moves. Before changing it — or when reviewing a pull request that touches it —
run the `hub-review` skill ([`.claude/skills/hub-review/SKILL.md`](.claude/skills/hub-review/SKILL.md)). It audits
the whole surface for stale references, contradictions, mismatches with the real code, and duplication, and asks
rather than guessing when something is ambiguous.
