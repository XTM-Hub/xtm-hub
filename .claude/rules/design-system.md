---
paths:
  - "apps/frontend/**"
---

# Design system (`@filigran/design-system`)

`@filigran/design-system` is the app's UI library. The legacy `@filigran/ui` copy and its theme are gone (epic #3507):
lint rejects an `@filigran/ui` import and the utility classes only that theme generated
(`xtm-hub-theme-rules/no-legacy-theme-class` in `apps/frontend/eslint.config.mjs`).

- Use the package's consumer skill, `fds-code`, at the path the *Filigran Design System — usage* block of the root
  `AGENTS.md` names, with the rules and usage contracts it routes to. They ship with the installed version and win
  over memory.
- New code imports a component from `@filigran/design-system` when it exists there, and from its folder in
  `src/components/ui/` when the app rebuilt it.
- Adopting a design system component moves every call site and deletes the app's own version, as pull request #3614
  does for `Button`.
- A component the design system lacks, or lists only as `planned`, is never rebuilt in the app: keep what the app
  already uses for it and report the gap the way the skill's `rules/Gaps.md` says (a *Component gap* issue on the
  design system repository). A pull request description is not a gap report.
- A migration swaps the app's component for its design system counterpart and keeps the design system's own look:
  visual differences with the surrounding code are expected, never hidden by restyling. A choice made without the
  design team between two options that fit equally is traced for later validation in the pull request, never guessed
  silently. Beyond what the design system component's API imposes (a single-file field, a dialog's sizing or
  keyboard handling), the migration changes nothing else: the code around it and the components next to it stay as
  they are until their own item.
