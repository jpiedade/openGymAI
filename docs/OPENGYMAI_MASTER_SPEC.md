# OpenGymAI — Master Specification v1.0

Status: proposed / M0 foundation. Baseline: openGym v1.4.6, commit 97f0c91925106f505838e22e7cdc9ce49a323deb. Upstream: DuarteSantos8/openGym.

## 1. Product and scope
A mobile-first personal training companion, built as an incremental fork, not a rewrite. Primary outcomes: adherence, strength/hypertrophy, body composition and aerobic efficiency. Time and available equipment drive a daily recommendation. The user controls all decisions; AI is optional. No medical diagnosis or guaranteed outcomes.

P0: a recommendation in two choices (time, place), quick start/resume, reliable exercise alternatives, 5-minute daily circuit, 30/40/45-minute gym or home sessions, one cardio activity at the end of strength sessions, history and offline operation. P1: comparable cardio trends, recovery-aware planning, coach integration. P2: nutrition integration only if justified; no separate nutrition engine in MVP.

## 2. UX
Four primary destinations: Today, Train, Progress, Coach. Settings reachable from Today. Library, plans and history remain accessible from contextual links; no destructive feature removal. If Coach is unavailable/off, retain a useful offline experience and show its status rather than a broken action.
Today: active session resume first; recommended session; time selector 5/30/40/45; gym/home (existing equipment profiles); one start button; preview with estimated time and rationale; simple recovery context only if valid data exists.
Train: exercise media, sets/reps/load, prior result, rest timer, obvious Alternatives affordance on every exercise, undo where supported, finish/skip. No redundant data entry.
Progress: strength per exercise, weekly consistency, body trend, comparable cardio pace/HR, missing-data states. Do not equate scale weight with muscle or fat.
Coach: explain decisions, suggest changes, require explicit approval for modifications; offer local endpoint or no provider.

## 3. Reuse-first architecture
Keep React 19/Vite, Zustand, Capacitor 8, Node API and native watch/health bridges. No new backend, cloud database or agent framework. Reuse existing sync, migrations, auth, backup, media and translations.
- frontend/src/views/Home.jsx and components/TabBar.jsx: adapt presentation and routes, preserve active-session resume, navigation/deep links and settings.
- lib/modules.js / modules-copy.js and page-layout.js: implement simplified preset using existing gates, not deletion; preserve user choices and per-key sync. Review tests and locale keys before adding strings.
- lib/session-start.js, session-builder.js, progression.js, session-targets.js, rotation.js, queue.js: reuse native prescription and logging, do not implement a parallel progression engine.
- lib/exercise-substitutes.js, routine-backups.js, active-exercise-swap.js, equipment.js, gym-inventory.js: use native alternatives and catalogue IDs.
- components/CircuitPlayer.jsx, lib/circuit.js, store/useCircuit.js: reuse timer and workout lifecycle.
- lib/health-segments.js, heart-rate.js, cardio-kind.js, cardio-goals.js, vitals.js: audit existing cardio and health behavior before extending.
- lib/coach-adapt.js, coach-context.js and API Coach core: reuse provider and approval flow.
New code should be small pure modules under frontend/src/lib, with adapters to existing stores; no separate shadow history. Preserve original IDs and backups.

## 4. Exercise substitution contract (P0)
Always show an Alternatives action on every exercise (before and during training), including Daily 5 and timed/cardio entries. Prefer 3–5 safe, eligible alternatives where available; if fewer, explain why and allow manual library search or skip. Never invent a catalogue ID or imply a different movement is equivalent.
Rank explicit routine backups, reviewed movement-family matches, then clearly labelled related movements. Respect equipment, movement mode, primary muscles, user exclusions and availability; label changes of pattern/stimulus. Deduplicate IDs and exclude the current exercise. Persist favorites/exclusions only after explicit choice; distinguish Today only from future preference.
Use independent historical load and units for the replacement; never blindly copy kilograms. If no history, ask for a conservative starting load or use bodyweight where applicable. Keep prescribed stimulus, adapt sets/reps/time/rest within a realistic time budget. Preserve any completed sets with their original exercise ID. Use native swap flow and explicit confirmation after logging. Do not modify the source routine on a temporary swap.
Acceptance: occupied machine, no equipment, custom/unknown movement, no valid substitute, different tracking mode, no history, partially logged set, grouped exercise, and Watch/sync concurrency all covered.

## 5. Adaptive planning (P0)
Inputs: requested duration (5/30/40/45 min), gym profile/equipment, user preferences, available history, planned rotation, recovery signals when available. Start with deterministic templates; LLM never required. Do not overwrite routine/history when proposing. Preserve balance across sessions, realistic rests and exercise technique; reduce optional volume rather than force intensity. Show estimates and allow skip/adjust. Never start automatically.
Use budget in seconds, including prep, rest, transitions, cardio and cooldown. Five-minute mode must include the ready countdown and transitions; do not silently exceed 300 seconds. Default 30/40/45 minute session reserves a final cardio block; user can disable it. Do not claim a precise finish time when user pauses or equipment is occupied. No overlapping active sessions.
If recovery inputs are absent, do not invent scores. If user reports pain or alarming symptoms, stop intense recommendation; do not prescribe through pain. Intensity guidance is conservative and user-controlled.

## 6. Cardio (P0/P1)
One run = one activity/entry with ordered segments, not one exercise ID per speed. Audit existing time/speed rows and health export first; extend schema only if necessary. Store segment duration, speed, distance and optional incline/HR with explicit units. Total duration = sum of segments; average speed = total distance / total time; HR aggregate time-weighted over valid samples, coverage shown. Keep activity and historical identity. Avoid double-counting HealthKit imports/exports. Compare HR at comparable speed, incline, duration, conditions; no inferred diagnosis or fabricated VO2max. Unknown HR zones stay unknown until configured or valid estimate is available. Do not prescribe daily maximal efforts.

## 7. Data/security
Local-first, offline workout start/log/finish, user-controlled self-host/sync. No telemetry or personal health records in public repo, fixtures, PRs or logs. AI provider disabled by default; explicit consent and minimal context for external provider. Credentials only via existing secure storage/env, never commits. Backward-compatible additive changes with roundtrip tests; export original and test restore before migrations. Keep AGPL notices and comply with network-source obligations; review separate catalogue/media licenses, trademarks and signing identities before distribution. Fork release uses own bundle ID and signing credentials; do not impersonate upstream or use its production endpoints by default.

## 8. Milestones and acceptance
M0 Foundation (P0): audit exact baseline, document architecture and scope, isolated PR; verify CI and baseline frontend/API/MCP tests and install path; audit release/mirror workflows and licenses. No release from fork until audited.
M1 Simplified Experience (P0): Today + nav + settings, accessible and reversible simplified mode. Existing history/library/plan remain reachable, resume intact, no regression in watch.
M2 Exercise Intelligence (P0): permanent alternatives affordance, ranking/preferences, safe swaps and native progression; integration tests and offline tests.
M3 Adaptive Training (P0): deterministic time/equipment planning, native routine/session construction, Daily 5 circuit and time budgets; no history corruption, active session preserved.
M4 Cardio Intelligence (P0/P1): one run, ordered segments, native tracking/health reconciliation, comparable trends; test pace math, units, missing samples and import/export.
M5 Personal Coach (P1): recovery-aware recommendations, optional local/external coach with approval and consent. No secrets or network required for core.
M6 Release (P1): full regression, iOS/Android build, accessibility, backup/restore, sync and offline acceptance, bundle identity and documented install. Owner approval before deployment.

## 9. Engineering workflow / Definition of Done
One small branch and PR per increment; no direct main writes, no automatic merge, owner approves. Preserve upstream as remote and regularly reconcile small diffs. Review upstream changes before cherry-pick/merge. No rewriting history.
For each PR: explicit scope, affected paths, test plan/results, migration/rollback, privacy review, screenshots for UI and open questions. CI must pass where available: frontend npm ci, npm test, npm run typecheck, npm run build; API npm ci and npm test; MCP tests per package; native smoke tests where relevant. Check translations, accessibility and offline/backup behavior. No claim of passing tests that have not run. Review inherited workflows for upstream publication, mirrors, secrets, signing and permissions. Do not enable release jobs until explicitly approved.
