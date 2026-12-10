# Homelytics — AGENTS.md
> Product name: Homelytics (locked by the project lead). FairNest was the temporary working title.
> Read this file before implementing, editing, integrating, or testing project code.
> The project lead's latest instructions override older planning notes.

## 1. Product Mission

Build a family chore and encouragement platform that helps households share work fairly, motivates children through meaningful rewards, and makes parent decisions clear and accountable.

FairNest is not merely a checklist. The product includes:
- Family profiles and parent/child experiences.
- Chore planning, quality criteria, recurring schedules, and fair allocation.
- Points, custom reward goals, reward requests, and redemptions.
- Parent review, feedback, and appeal.
- Child requests for additional chores.
- Household rules and age-appropriate chore eligibility.
- Family Garden and Personal Companion gamification.
- An activity timeline and auditable points history.

Design principle: fair effort, clear expectations, constructive encouragement, and no humiliation or sibling-shaming.

## 2. Agent Allocation — Claude 40 / Cursor 40 / Codex 20

The planned implementation split is:
- Claude Code: **40%** (main family experience and feature UI)
- Cursor Agent: **40%** (core logic, fairness, data integrity, backend contracts)
- ChatGPT / Codex: **20%** (supporting UI: Family Garden, companion, challenges, timeline, household rules)
- Cursor is also the final integration and QA workspace after all three branches are combined.

Percentages describe ownership of initial feature implementation, not a promise of exact token, time, or line-count equality. The project lead may rebalance tasks if an agent is blocked or the buildathon clock requires it.

### 2.0 GitHub workstream branches (source of truth)

All parallel work ships through GitHub. Do **not** exchange zip files, pasted file dumps, or off-repo attachment bundles as the handoff method.

| Agent | Branch | Approx share |
|-------|--------|--------------|
| Claude Code | `work/claude` | ~40% (main family / feature UI) |
| Cursor Agent (core / backend) | `work/cursor` | ~40% (allocation, ledger, rewards domain, contracts) |
| ChatGPT / Codex (supporting UI) | `work/codex` | ~20% (garden, companion, challenges, timeline, rules UI) |
| Integration / combine | merge into `main` | after the three land |

Repo: `SilverArrowARS3719/Supabase-Builder-Day-Homelytics`

Rules:
- Each agent clones the repo and works **only** on its assigned branch.
- Commit and push regularly so the branch tip is the deliverable.
- Prefer opening a PR into `main` from the workstream branch when the slice is ready for review (keep PR draft until the project lead says otherwise, unless asked to mark ready).
- Shared contracts (schema, types, API shapes, route conventions) land on `main` first when possible, or as a small PR everyone can rebase onto. Do not invent incompatible contracts on a private branch.
- Never force-push shared history on `main`. Avoid rewriting another agent's branch.
- Integration merges GitHub branches/PRs; it does not re-upload loose files.

### 2.1 Claude Code — 40%: Main family experience and feature UI

**Branch:** `work/claude`

Claude owns implementation of the following UI and frontend feature modules:

1. **Family setup and profile experience**
   - Custom family onboarding/profile setup.
   - Parent and child profile views.
   - Profile selection / family profile session flow for the demo.
   - Role-appropriate navigation and screens.
   - Age and parent-configured eligibility information displayed clearly.

2. **Chore planning and completion experience**
   - Weekly chore planner interface.
   - Chore create/edit/detail screens.
   - Chore quality checklist and completion submission.
   - Recurring chore setup and schedule display.
   - Parent review screen for completion and point decisions.
   - Feedback and appeal UI.

3. **Reward and points experience**
   - Child reward request form.
   - Parent reward request review interface.
   - Accepted reward display with parent-set points target and progress.
   - Reward shop and redemption request screens.
   - Points balance, goal tracker, and transaction/history UI.
   - Child additional-chore request interface.

4. **Core app UI**
   - Design tokens, typography, reusable components, and responsive layouts.
   - Parent and child home/dashboard screens.
   - Empty, loading, error, and success states.
   - Accessible, polished interactions.
   - Connect screens to agreed backend contracts; do not invent incompatible schemas.

Claude must push real implementation, run/setup instructions, component notes, and a GitHub handoff—not only mockups.

### 2.2 Cursor Agent — 40%: Core logic, fairness, and data integrity

**Branch:** `work/cursor`

Cursor Agent owns implementation of the following feature modules and their tests (core / backend slice at 40%), separate from its later integration role:

1. **Fair chore allocation engine**
   - Workload/difficulty scoring; compare effort, not only task count.
   - Eligibility filtering based on parent-defined age/suitability settings.
   - Rotation of recurring and undesirable chores.
   - Respect fixed assignments and parent overrides.
   - Deterministic tie-breaking and reproducible results.
   - Produce understandable assignment explanations.

2. **Points ledger and decision rules**
   - Award, withhold, adjust, and deduct points through traceable events.
   - Prevent duplicate awards for one completion.
   - Ensure balance calculations remain consistent with ledger entries.
   - Require a reason for point deductions and withheld points.
   - Support optional evidence attachment references.

3. **Reward and request domain logic**
   - Child-submitted custom reward requests.
   - Parent accept/reject decision states.
   - Parent-defined point target after acceptance (example: 250 points).
   - Reward redemption and approval rules.
   - Prevent duplicate redemption and unauthorized target changes.

4. **Additional chore request logic**
   - Child requests an extra chore to earn points.
   - Parent approves, rejects, or assigns an eligible chore.
   - Request follows ordinary completion and points-review rules.

5. **Shared backend contracts**
   - Database schema/migrations and shared types for Cursor-owned modules.
   - Validation, data constraints, and backend interfaces.
   - Test fixtures and unit tests for fairness, ledger, and reward logic.

Cursor Agent must push real implementation, tests, setup notes (in-repo README or docs), and a GitHub handoff on `work/cursor`—not only advice or pseudocode—before it begins the final merge on `main`.

### 2.3 ChatGPT / Codex — 20%: Supporting experience, gamification, and quality-facing UI

**Branch:** `work/codex`

Codex owns the supporting UI slice (20%) for the following implementation modules:

1. **Family Garden**
   - Shared, non-competitive family progress visual.
   - Chore completion contributes to a family garden/space.
   - Simple milestone states and visual feedback.
   - Avoid complex 3D or time-consuming assets for the MVP.

2. **Personal Companion**
   - A friendly optional child companion/avatar experience.
   - Positive, non-shaming encouragement and progress messages.
   - Cosmetic or supportive progression only; no guilt, punishment, or manipulative pressure.
   - Use reusable local assets/CSS where practical.

3. **Bonus Chore Challenges**
   - Parent-created optional bonus challenges.
   - Clear eligibility, points, deadline, and status.
   - Challenge completion uses the standard chore review and ledger pathway.

4. **Activity Timeline**
   - Family activity feed UI for chore assignments, completions, reward requests, parent decisions, point adjustments, and challenge events.
   - Filters or event categories if time permits.
   - Use the shared audit/event contract; do not create a second conflicting history system.

5. **Household Rules interface**
   - Parent settings UI for review requirements, chore eligibility, age suitability, extra-chore requests, and reward controls.
   - Display rules clearly to children where relevant.
   - Coordinate with Cursor's backend policy contracts and Claude's parent settings shell.

Codex must push these assigned features, integration notes, and a GitHub handoff on `work/codex`.

## 3. Cursor Final Integration and QA — After the Workstream Builds

When Codex, Claude, and Cursor Agent finish their assigned work on their branches, the project lead combines everything in Cursor via GitHub: fetch the three workstream branches (and/or merge their PRs), then integrate on `main`.

Cursor's integration responsibilities:
- Read this AGENTS.md and all three GitHub handoff reports (PR descriptions and/or `HANDOFF.md` on each branch tip).
- Inspect every branch/PR diff before editing.
- Merge branches without blindly overwriting one agent with another.
- Resolve imports, types, API mismatches, dependency conflicts, and path collisions.
- Preserve feature ownership history where practical (prefer merge commits or clearly attributed PRs over squashing away authorship when it helps audit).
- Connect screens to actual data and business logic; remove misleading mock behavior.
- Run the app, build, lint, and available tests.
- Check responsive behavior, accessibility, and error/loading states.
- Review authorization and data security.
- Fix integration bugs using small, targeted commits on the integration branch / `main`.
- Do not perform a broad rewrite merely to impose a personal coding style.
- Produce a final report (PR description or in-repo doc): merged branches/PRs, commands/tests run, pass/fail results, unresolved issues, and demo readiness.

## 4. Parallel Work and Module Ownership

The three agents develop independently against agreed contracts on separate GitHub branches. They must not assume another agent's unmerged commits are already available on their branch.

Before coding:
1. The project lead confirms task assignments.
2. All agents read this file and the current README/spec on their branch (rebase or merge latest `main` first).
3. Agree on stack, directory structure, shared types, database names, route conventions, and API contracts—prefer landing those on `main` early.
4. Establish which agent owns each module/path; record ownership in PRs when unclear.
5. Identify dependencies between deliverables and sequence shared-contract PRs first.

During coding:
- Stay within assigned ownership on your branch.
- Do not silently change shared database schemas or APIs on a workstream branch without a contract update everyone can pull.
- If a shared contract needs revision, open/document a proposal (issue or short PR to `main`) and list affected modules first.
- Avoid editing another agent's owned modules unless explicitly asked; if unavoidable, note it in the PR.
- Never create a parallel duplicate implementation of the same feature on another branch.
- Do not claim completion for a UI mock that is not connected.
- Keep commits focused and explain any necessary cross-boundary changes in the PR/handoff.

### GitHub handoff (required for each workstream)

Each agent's branch tip (and ideally its PR into `main`) must include:

- Work completed and feature status.
- Key paths created/modified (from `git` / the PR file list—not a separate file dump).
- Shared contracts consumed or provided, and the commit/PR that defines them.
- Dependencies and installation changes.
- Database migrations/setup steps.
- Required environment variable **names** (never secret values).
- How to run the module/app from this branch.
- Tests run and results.
- Known bugs, incomplete items, assumptions, and integration steps for the final merge.
- Branch name, latest commit SHA, and PR URL when one exists.

Optional but recommended: a short `HANDOFF.md` at the branch root so integration can read one place after `git fetch`.

## 5. Product Roles, Profiles, and Age Safety

Parent profiles have household administration permissions. Child profiles have restricted, age-appropriate access.

Parents can:
- Create/manage family members and ages.
- Set chore eligibility and household rules.
- Plan, assign, edit, and approve chores.
- Review completed work and point decisions.
- Accept/reject reward requests and set targets.
- Approve/reject additional chore requests.
- Review point history, evidence, and activity timeline.

Children can:
- View their own chores and relevant family goals.
- View chore quality criteria.
- Submit completion for review.
- Read feedback and submit an appeal/review request.
- Request custom rewards.
- Request extra chores.
- View their points, approved reward targets, and relevant history.
- Participate in family garden and companion features.

Age-based recommendations must be configurable by parents. Never assign a child a chore marked ineligible. Age alone should not be treated as a complete assessment of capability.

For the buildathon, a seeded household and profile switcher may simulate family sessions. Clearly label this as demo mode. Production permissions must be enforced server-side/database-side, not solely by hiding UI controls.

## 6. Chores: Planner, Quality, and Recurrence

A chore may contain:
- Name, description, room/category.
- Workload/difficulty points and optional estimated duration.
- Eligibility and parent-configured suitability.
- Assigned member(s), fixed or allocated.
- Schedule, due date, recurrence rule, and status.
- Quality checklist / acceptance criteria.
- Optional photo evidence requirement.
- Parent review requirement.
- Points or bonus configuration.

### Weekly chore planner
- Parents can plan chores for a week.
- Show assignments by day and member.
- Support basic edit/override.
- Allocation should account for workload and rotation across the selected period.

### Chore quality
- Parents can define checkable completion criteria.
- Child sees criteria before starting and when submitting.
- Parent feedback references specific criteria, not vague criticism.
- Do not treat photo evidence as mandatory for every chore unless configured.

### Recurring chores
- Support a simple recurrence model appropriate to the MVP (daily/weekly/selected days).
- Generate upcoming instances safely without duplicates.
- Recurring chores use rotation and fairness history where applicable.
- Parent can pause, edit, or end a recurring rule.

## 7. Fairness Dashboard

Show workload across family members using chore effort/points and relevant history, not just raw task count.

Dashboard should:
- Explain the metric in simple terms.
- Show a weekly view and useful trend/history.
- Distinguish assigned workload from completed workload.
- Account for parent-configured fixed responsibilities where feasible.
- Avoid ranking children in a shaming way.
- Offer a rebalance suggestion or parent override when distribution appears uneven.

Fairness is a decision-support feature, not a claim that an algorithm knows every family's circumstances.

## 8. Completion, Parent Decision, Feedback, and Appeal

Completion workflow:
1. Child views task and quality checklist.
2. Child marks it complete and submits any configured evidence.
3. If approval is enabled, parent reviews it.
4. Parent chooses **Award points** or **Withhold points**.
5. If withholding, parent must enter a reason; photo evidence may be attached.
6. Parent can cancel before confirming.
7. The event is recorded and the child can see the decision and permitted explanation/evidence.

### Feedback and appeal
- Feedback should identify what needs improvement.
- Child may request a review or ask to redo the chore.
- Parent may approve the appeal, ask for a redo, or maintain the decision with an explanation.
- Avoid an adversarial or punitive tone.
- Every final decision is recorded in the activity/audit history.

## 9. Points Ledger, Deductions, and Rejected-Points History

Use an auditable ledger/event approach rather than silently editing a balance.

Record:
- Points awarded.
- Points withheld (including zero-point decision and reason).
- Previously awarded points removed/adjusted.
- Chore completion/review/appeal events.
- Reward request and decision.
- Reward redemption and fulfillment.
- Extra chore request and decision.
- Bonus challenge events.
- Household-rule changes that materially affect behavior.

Each relevant event should include:
- Household/member references.
- Event type and status.
- Points delta, if any.
- Related chore/reward/challenge.
- Actor who made the decision.
- Timestamp.
- Reason/explanation.
- Evidence reference, if any.
- Appropriate metadata.

Provide a dedicated history/filter for rejected or withheld chore points and point deductions. Prevent duplicate awards and keep displayed balances consistent with ledger entries.

## 10. Rewards, Goal Tracker, and Custom Requests

Parents may add rewards such as treats, family activities, toys, or other household-approved rewards.

Child-request workflow:
1. Child proposes a reward not already in the catalogue.
2. Parent accepts or rejects.
3. If accepted, parent sets a specific points target (example: 250 points) and optional conditions/notes.
4. Child sees the approved target, current progress, and points remaining.
5. Child requests redemption when eligible.
6. Parent confirms fulfillment according to household settings.

Rules:
- Child cannot change a parent-set target.
- Rejection may include a clear reason and is recorded.
- Do not deduct points twice.
- Make redemption state explicit (requested, approved, fulfilled, rejected/cancelled).
- Reward Goal Tracker shows progress without pressuring or shaming the child.

## 11. Extra Chores and Bonus Challenges

### Child-requested extra chores
- Child can ask for additional work to earn points.
- Parent can approve, reject, or select a suitable task.
- Apply eligibility and household rules.
- Approved extra chores use the normal completion, review, and ledger flow.

### Bonus chore challenges
- Parent creates optional time-bound or milestone challenges.
- Challenge includes objective, eligible members, points, deadline, and status.
- Shared/family challenges may reward teamwork.
- No unsafe tasks or excessive workload; parents remain responsible for suitability.

## 12. Household Rules

Parents may configure:
- Which chores are age/suitability-eligible for each child.
- Whether completion needs approval.
- Whether evidence is required for selected chores.
- Whether children can request extra chores.
- Whether children can request custom rewards.
- How overdue chores are handled.
- Whether bonus challenges are available.
- Household-specific point/reward policies.

Rules must be visible and understandable. Backend enforcement must match the UI.

## 13. Family Garden and Personal Companion

### Family Garden
- Shared progress representation for the household.
- Chore completion contributes to a collective garden/space.
- Include simple growth states and milestone celebration.
- Do not make one child responsible for the whole family's progress.
- Keep the MVP implementation lightweight (CSS/SVG/local assets; avoid complex rendering).

### Personal Companion
- Optional friendly avatar/companion for a child's profile.
- Encouraging messages, gentle reminders, and progress celebration.
- Avoid guilt mechanics, loss aversion, punitive decay, or manipulative engagement.
- Keep content age-appropriate and parent-configurable.

## 14. Activity Timeline

Provide a chronological family timeline for important events:
- Chore created/assigned/updated.
- Chore completed/submitted.
- Points awarded/withheld/deducted.
- Feedback/appeal submitted and resolved.
- Reward requested/accepted/rejected/redeemed.
- Extra chore requested/approved/rejected/completed.
- Bonus challenge created/completed.
- Household rules changed.

Use one shared event source/contract. Do not create separate incompatible activity histories in different agent modules. Access should be household-scoped and role-appropriate.

## 15. Visual and Interaction Principles

- Warm, modern, friendly, and trustworthy.
- Professional enough for parents; engaging but not babyish for children/teens.
- Consistent design tokens, typography, spacing, and reusable components.
- Clear status labels and understandable point values.
- Strong loading, empty, success, and error states.
- Mobile-responsive first, with a usable desktop layout.
- No misleading buttons or fake data presented as saved.
- Avoid unnecessary animations or expensive assets in the timed MVP.

## 16. Security and Privacy

- Keep secrets and service-role keys out of frontend/source control.
- Use environment variables and server-side functions for privileged operations.
- Apply household-scoped access controls and database policies.
- Children cannot edit parent decisions, points ledgers, reward targets, rules, or another member's profile.
- Evidence photos must use private storage and authorized access; validate file type/size.
- Do not expose public evidence URLs unless deliberately safe.
- Document demo-only authentication/profile switching honestly.
- Minimize collection of children's personal information.

## 17. Buildathon Priorities

The feature roadmap is broader than a 90-minute build. Do not attempt to implement everything at production depth in one session.

### Demo-critical vertical slice
1. Seeded family and profile switching.
2. Parent creates/plans chores.
3. Fair assignment across eligible profiles.
4. Child sees and completes a chore.
5. Parent awards or withholds points with a reason.
6. Points/history reflect the decision.
7. Child requests a reward.
8. Parent approves and sets a target.
9. Child sees reward progress.
10. Basic activity timeline/fairness summary.

### Build in this order if time allows
- Weekly planner and recurring chores.
- Quality checklist and feedback/appeal.
- Extra chore requests and bonus challenges.
- Household rules.
- Family Garden and Personal Companion.
- Evidence upload and richer audit filters.

Prioritize a reliable end-to-end demo over disconnected feature quantity. Use seeded/demo data where needed, but clearly mark mocked functionality.

## 18. Integration Acceptance Checklist

Cursor must test after merging the three GitHub branches into `main`:

- [ ] Parent and child profiles show correct roles and age settings.
- [ ] Ineligible chores are not assigned to a child.
- [ ] Allocation balances workload reasonably and rotates tasks.
- [ ] Parent-fixed chores remain fixed.
- [ ] Weekly and recurring tasks do not duplicate.
- [ ] Quality criteria are visible and usable.
- [ ] Child can submit completion.
- [ ] Points cannot be awarded twice for one completion.
- [ ] Parent can award or withhold points.
- [ ] Withholding requires a reason and creates a history event.
- [ ] Point deduction requires a reason and creates a ledger event.
- [ ] Child can view feedback and request an appeal/redo.
- [ ] Custom reward request can be accepted/rejected.
- [ ] Accepted reward has parent-set target and visible progress.
- [ ] Redemption cannot occur twice or deduct incorrectly.
- [ ] Child can request an extra chore; parent can decide.
- [ ] Bonus challenge follows eligibility and review rules.
- [ ] Family Garden and companion are supportive, not punitive.
- [ ] Activity timeline reflects actual recorded events.
- [ ] Household rules are enforced by backend and UI.
- [ ] Evidence is private and access-controlled.
- [ ] Mobile and desktop layouts work.
- [ ] No secrets are exposed.
- [ ] Demo-only behavior is documented.

## 19. Final Deliverable and Handoff

### Claude handoff (`work/claude`)
- [ ] Assigned 40% UI/feature implementation is complete or status is explicit.
- [ ] Branch pushed; latest SHA and PR URL listed.
- [ ] Key paths and contracts listed (from git/PR).
- [ ] Run instructions and dependencies included in-repo.
- [ ] UI connected to actual backend where available; mocks labeled.
- [ ] Known issues and integration notes included (`HANDOFF.md` and/or PR body).

### Cursor Agent handoff (`work/cursor`)
- [ ] Assigned 40% core/backend feature implementation is complete or status is explicit.
- [ ] Branch pushed; latest SHA and PR URL listed.
- [ ] Key paths and contracts listed (from git/PR).
- [ ] Schema/migrations/setup included in-repo.
- [ ] Tests and results included.
- [ ] Known issues and integration notes included (`HANDOFF.md` and/or PR body).

### Codex handoff (`work/codex`)
- [ ] Assigned 20% supporting UI modules are implemented or status is explicit.
- [ ] Branch pushed; latest SHA and PR URL listed.
- [ ] Key paths and shared event/contract usage listed (from git/PR).
- [ ] Tests and setup notes included in-repo.
- [ ] Known issues and integration notes included (`HANDOFF.md` and/or PR body).

### Cursor final integration report (`main`)
- [ ] All three GitHub handoffs / PRs reviewed.
- [ ] Branches merged without destructive overwrite.
- [ ] Build and app run attempted.
- [ ] Acceptance checklist results reported.
- [ ] Remaining bugs and demo limitations reported.
- [ ] Project lead receives a clear demo-ready / not-yet-ready status.

## 20. Change Control

- The project lead owns product decisions and approves significant scope changes.
- Ask before changing agent ownership, branch assignments, or core contracts.
- If blocked, report the exact issue and a small proposed fix (issue or PR comment).
- Do not invent credentials, account details, or data.
- Report actual test outcomes; never say "tested" if only code inspection occurred.
