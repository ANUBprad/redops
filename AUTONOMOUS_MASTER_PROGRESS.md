# AUTONOMOUS MASTER PROGRESS BACKLOG

Branch: `develop` (never `main`). Loop: AUDIT → IMPLEMENT → TEST → DIFF → COMMIT → PUSH → VERIFY → REASSESS.
Trigger file: `opencode.md`. Manifesto/AGENTS.md applies. Priority heuristic: **1 data corruption → 2 security/tenant isolation → 3 provider cost → 4 reliability → 5 API behavior**.

## Unit Statuses
- **DONE** — implemented, tested (full suite + focused), committed, pushed, `HEAD == origin/develop` verified.
- **READY** — audited, plan known, next unit to pick.
- **DISCOVERED** — surfaced by audit, needs deeper triage before implementation.

---

## Active / Previous Units

| Unit | Status | Notes |
|---|---|---|
| P6-C11 evaluation item-id contract (pre-mission backlog) | DONE | commit df44888 |
| **Alembic chain repair** — single linear head, SQLite E2E | DONE | commit 6ec13ba (`fix(alembic): repair migration chain...`). Fixed 011/014 broken down_revisions, 006 duplicate index, 018/020 SQLite FK inline constraint. New test `backend/tests/integration/test_alembic_migration_chain.py` (3 tests). Full suite: 2862 passed. |
| **FIND-01 — progress counter inflation** | DONE | commit 3d3bd37 (`fix(progress): apply cumulative progress as deltas...`). UpdateRunProgressHandler + UpdateAgentRunProgressHandler now apply deltas vs persisted state (idempotent on retry); regression test `test_update_progress_applies_cumulative_deltas` (fails pre-fix). Full suite: 2863 passed. |

---

## Backlog (by priority)

### P1 — Data corruption / incorrect results
- **(closed) FIND-01 — run progress counter double-counting.** Fixed via delta application in both handlers. See DONE row. | CLOSED |

### P2 — Security / tenant isolation
- **S-01 — tenant role escalation.** Members can self-promote / invite OWNER / remove the last owner; RBAC enforcement layer possibly dead code. Route-by-route audit then enforce at the single shared authorization choke point. | DONE | commit ca98730 (`fix(tenant): enforce role choke point and last-owner safeguard on member mutations`). Role choke point `OrganizationService.require_role(user_id, org_id, *roles)` + last-owner safeguard `_assert_not_last_owner`; wired into remove_member / change_member_role; router invite/change-role/remove all call `require_role(OWNER, ADMIN)`. 3 regression tests fail pre-fix. Full suite 2866 passed. Pushed to develop, fix `ca98730` ancestor of remote tip `5c68cbe`.
- **S-02 — cross-tenant IDOR.** Verify ownership checks exist on every resource route (evaluations CRUD, runs incl. cancel/retry, experiments, profiles, red-team, replay, agents, schedules, audit, notifications, analytics, observability). Fix the shared `get_current_user`/ownership resolver once. | DISCOVERED
- **S-03 — `get_current_user` trusts JWT subject without DB membership check.** | DISCOVERED
- **S-04 — API keys may be decorative; refresh-token rotation broken.** | DISCOVERED
- **AUTHZ — RBAC layer dead-code verification.** | DISCOVERED

### P3 — Provider cost / duplicated paid work
- No items yet. (Reduced after retry/durability work in P6; re-evaluate after FIND-01.)

### P4 — Reliability
- **M-01 — migration 023 offline `--sql` mode crashes** (`sa.inspect(bind)` on MockConnection → `NoInspectionAvailable`). Make 023 (and check siblings) work under `--sql` via `EnvironmentalError`-safe inspection. | DISCOVERED
- **M-02 — SQLite-dialect FK divergence** intentionally accepted (018/020 skip inline FK on SQLite; document ceiling). `ponytail:` divergences live in the migration code. | DISCOVERED
- **R-04 — Red-team config dead fields.** Verify `attack_definition_ids`, `severity`, `max_scenarios`, `continue_on_violation` actually drive behavior or are dead config → remove or wire. | DISCOVERED
- **R-05 — Redis event-bus PEL/ordering concerns; Temporal worker concurrency a dead config.** | DISCOVERED

### P5 — API behavior / docs
- **A-01 — frontend/backend contract drift.** Frontend may call `GET /projects`; backend nests under `/api/v1/orgs/{org_id}/projects`. No `/datasets` route exists. `APP_VERSION` mismatch. Verify against real frontend usage; fix docs or routes. | DISCOVERED
- **A-02 — alembic `path_separator` deprecation warning** in chain test output; add `path_separator = os` to `alembic.ini`. | DISCOVERED

---

## Open Environment Notes
- Preserve byte-identical, never commit: `backend/app/agents/runtime/agent_loop.py`, `frontend/package-lock.json`, `opencode.md` (and all phase-report `.md` files).
- Verify `HEAD == origin/develop == commit` after every push (evaluation tenant-gate fix `b778593`; earlier 3d3bd37, b778593 oracle, 6ec13ba).
- Alembic CLI needs a temp ini (env.py uses `config.get_main_option("sqlalchemy.url")`); SQLite E2E via `sqlite+aiosqlite:///<tmp>`.
---

## S-03 — association-based tenant-isolation sweep (closure record)

**Scope:** every by-id resource that derives its tenant from an *association row* (membership), not from a URL path org segment. Swept the full by-id surface: evaluations (+metrics-config), runs (incl. results/events/replay/aggregates), experiments, profiles, schedules, agents + agent-runs, red-team (campaigns/defs/report), replay/observability, analytics/aggregations.

**Shared choke points added once (root cause, not per-route):**
- `require_current_org_membership` — validates JWT user is an **active member** of `current_user.org_id`; returns the org id. Used by create/list where the body used to carry `project_id`/`created_by` (now forced to caller org).
- `require_owned_evaluation` — revalidates membership, then loads the evaluation and asserts `project_id == caller org` (403 cross-tenant; 404 absent). Used by every by-id evaluation route + the metrics enabled-metrics configure route.

**Deliverable — RESOURCE | OPERATION | TENANT BOUNDARY | EVIDENCE | STATUS:**

| RESOURCE | OPERATION | TENANT BOUNDARY (gate) | EVIDENCE (regression) | STATUS |
|---|---|---|---|---|
| evaluations | create | caller JWT org (`project_id`/`created_by` forced, body ignored) | `test_member_can_create_evaluation`, `test_cross_tenant_create_rejected` | PROVEN + FIXED |
| evaluations | list | caller JWT org (list filter forced to org) | `test_member_can_list_own_org_evaluations`; cross-tenant list → 403 | PROVEN + FIXED |
| evaluations | get/update/delete/duplicate/archive/ready | `require_owned_evaluation` (project_id == org) | `test_cross_tenant_evaluation_is_forbidden` (6 param by-id routes) | PROVEN + FIXED |
| metrics | configure enabled-metrics | `require_owned_evaluation` on [patch]/metrics/evaluations/{id}/enabled-metrics | `test_member_can_configure_evaluation_metrics` + cross-tenant 403 | PROVEN + FIXED |

**N8 verdict — REST/JSON API-key auth: RESOLVED (absent-by-design).** `validate_key`/API-key path has zero callers in the routing/auth tree (no bearer-READY static-key resolver; JWT is the only `get_current_user` path). No live cross-tenant vector exists, so no vulnerability and no API-key feature needs inventing. Documented, not implemented. Re-audit only if an external tool ever activates the API-key path. | RESOLVED
