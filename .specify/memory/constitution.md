<!--
SYNC IMPACT REPORT
==================
Version change: [unversioned template] → 1.0.0
Modified principles: N/A (initial ratification — all principles are new)

Added sections:
  - Core Principles (4 principles: Code Quality, Testing Standards, UX Consistency, Performance Requirements)
  - Quality Gates
  - Development Workflow
  - Governance

Removed sections:
  - PRINCIPLE_5 slot (template had 5; project uses 4 per user request)

Templates reviewed:
  - .specify/templates/plan-template.md ✅ — Constitution Check section references gates; principles align
  - .specify/templates/spec-template.md ✅ — Success Criteria section aligns with measurable performance and UX requirements
  - .specify/templates/tasks-template.md ✅ — Test task sections, quality/performance phases align with new principles
  - .specify/templates/commands/ ✅ — No command files present; N/A

Follow-up TODOs:
  - TODO(PROJECT_STACK): Confirm technology stack to make performance thresholds more specific
    (currently use reasonable defaults that MUST be revised per feature plan.md)
-->

# iaDAM Constitution

## Core Principles

### I. Code Quality (NON-NEGOTIABLE)

Every line of code committed to this project MUST be clean, readable, and maintainable.
Specifically:

- Code MUST follow the project's established style guide and linting rules; no lint
  warnings are permitted in merged code.
- Functions and modules MUST have a single, clearly-named responsibility (Single
  Responsibility Principle). Functions exceeding 40 lines MUST be refactored unless
  a documented justification is provided in the PR.
- Magic numbers and unexplained constants MUST be replaced with named constants or
  configuration values.
- Dead code, commented-out blocks, and unused imports MUST be removed before merging.
- All public interfaces MUST have doc comments describing purpose, parameters, and
  return values.

**Rationale**: Maintainability compounds over time. Code that is hard to read is hard
to test, debug, and extend — directly increasing the cost of every future feature.

### II. Testing Standards (NON-NEGOTIABLE)

All features MUST be covered by automated tests before they can be merged. Test discipline
is non-negotiable:

- Unit tests MUST cover all business logic functions. Target: ≥ 80% line coverage on
  new code; no merge permitted below this threshold.
- Integration tests MUST cover every public API endpoint and inter-service boundary.
- Tests MUST be written before or alongside implementation (Test-Driven or Test-Alongside).
  Tests MUST fail first (Red) before implementation makes them pass (Green).
- Tests MUST be deterministic: no random data, no time-dependent assertions without
  mocking, no dependency on execution order.
- Flaky tests MUST be fixed immediately and MUST NOT be skipped as a workaround.

**Rationale**: Untested code is unverified code. Tests are the primary mechanism for
communicating intent, preventing regressions, and enabling safe refactoring.

### III. User Experience Consistency

All user-facing interfaces MUST adhere to the project's established UX patterns and
design system:

- Visual components (colors, typography, spacing, iconography) MUST be drawn exclusively
  from the shared design system. No one-off styles are permitted without design approval.
- Interaction patterns MUST be consistent: identical actions MUST behave identically
  across all screens and flows (e.g., form submission, error display, loading states).
- Every user-facing error MUST provide a clear, actionable message. Generic "An error
  occurred" messages are prohibited.
- Accessibility: all interactive UI elements MUST meet WCAG 2.1 AA standards (keyboard
  navigability, sufficient contrast ratios, ARIA labels where required).
- New UI components MUST be reviewed against existing components to avoid duplication.

**Rationale**: Inconsistency erodes user trust and increases cognitive load. A coherent
interface feels like a product, not a collection of features.

### IV. Performance Requirements

Features MUST meet defined performance thresholds before shipping. Performance is a
first-class requirement, not a post-launch concern:

- API response times MUST be ≤ 200ms at p95 under normal load conditions.
- Page/screen initial load MUST complete within 2 seconds on a standard connection.
- Background and batch operations MUST NOT block the main thread or degrade interactive
  performance for concurrent users.
- Any feature introducing a query or operation with O(n²) or worse complexity MUST
  include a documented justification and an approved remediation plan.
- Performance MUST be measured before and after any change that touches data access,
  rendering, or computation-heavy paths. Results MUST be included in the PR description.

**Rationale**: Performance is a UX requirement. Slow software drives users away and
compounds infrastructure costs. Catching regressions early is far cheaper than fixing
them after release.

## Quality Gates

Every feature or change MUST pass the following gates before merging into the main branch:

- **Gate 1 – Lint & Format**: Zero lint errors; code formatted per project style config.
- **Gate 2 – Test Coverage**: New code at ≥ 80% line coverage; all existing tests pass.
- **Gate 3 – Integration Tests**: All integration tests pass in CI.
- **Gate 4 – Performance Baseline**: No p95 regression beyond +20% for affected endpoints.
  Attach benchmark output to PR for any performance-sensitive change.
- **Gate 5 – UX Review**: Any user-facing change reviewed against the design system and
  accessibility checklist before merge.

A PR MUST NOT be merged if any gate fails. Gates may only be bypassed with a documented
exception approved by a project lead, logged in the PR.

## Development Workflow

- **Branching**: Feature branches MUST be created from `main`. Branch names MUST follow
  the pattern `###-short-description` (e.g., `042-user-login-flow`).
- **Code Review**: Every PR MUST receive at least one approval from a team member who
  did not author the change. Reviews MUST check for compliance with all four Core
  Principles.
- **Commit Messages**: MUST follow Conventional Commits format
  (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `perf:`, `chore:`). Commits MUST be
  atomic: one logical change per commit.
- **CI/CD**: All Quality Gates are enforced automatically in CI. A failing CI pipeline
  MUST be resolved before requesting review — do not ask reviewers to overlook CI
  failures.
- **Definition of Done**: A task is done when: code merged to `main`, all gates passed,
  feature verified in the integration environment, and relevant documentation updated.

## Governance

This constitution supersedes all other project practices and informal agreements.
Where a conflict exists between this document and any other guideline, this constitution
takes precedence.

**Amendment procedure**:
1. Propose the change by opening a PR against `.specify/memory/constitution.md`.
2. The PR MUST include: rationale for the change, impact on existing work, and a
   migration plan if existing code violates the new principle.
3. Amendment requires approval from at least two project leads.
4. Upon merge, `LAST_AMENDED_DATE` and `CONSTITUTION_VERSION` MUST be updated following
   semantic versioning rules (see below).

**Versioning policy**:
- MAJOR: backward-incompatible removal or redefinition of a Core Principle.
- MINOR: new principle or section added, or material expansion of existing guidance.
- PATCH: clarifications, wording improvements, typo fixes.

**Compliance review**: Compliance with this constitution MUST be verified at every code
review. Complex or unusual deviations MUST be justified in a `Complexity Tracking`
section in the feature's `plan.md`.

**Version**: 1.0.0 | **Ratified**: 2026-03-12 | **Last Amended**: 2026-03-12
