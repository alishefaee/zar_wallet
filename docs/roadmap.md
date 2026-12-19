# ZarWallet Tauri — Feature Roadmap

Rule for every feature: **Rust first** (migration → model → repo → service → commands → rich tests), **then UI**
(api hooks → components/pages → minimal smoke tests). Each step = propose → approve → code → you run tests → commit on `stage`.

Legend: 🦀 Rust · 🖥 UI · ✅ done-criteria

---

## Testing strategy

| Layer | What | Tooling | Size cost |
|---|---|---|---|
| 🦀 money | every function, edge cases (0, negative, rounding boundaries, i64 limits, huge rial) | `cargo test` + `proptest` for invariants (e.g. split sum == total) | dev-only, 0 KB in APK |
| 🦀 repo | SQL against in-memory SQLite, constraints, FK cascades, indexes used | `rusqlite` `:memory:` | — |
| 🦀 service | business rules end-to-end per use case, rollback on error | in-memory DB fixtures | — |
| 🦀 migrations | fresh DB == migrated DB; every migration runs once | `cargo test` | — |
| 🖥 UI | page renders (EN + FA/RTL), one happy-path `invoke` per page with mocked IPC | Vitest + Testing Library + `@tauri-apps/api/mocks` (`mockIPC`) | dev-only |

---

## Phase 0 — Foundation (tooling only, no features)

🦀
- Crates: `rusqlite` (bundled), migration runner, `rust_decimal`, `thiserror`, `serde`, `tauri-specta` (TS bindings).
- `error.rs` (`AppError` → serialisable `{ code, message }`), `db/` connection in app-data dir, PRAGMAs (`foreign_keys=ON`, `journal_mode=WAL`), managed state.
- `cargo clippy -D warnings`, `cargo fmt`, test harness with in-memory DB helper.

🖥
- `.gitattributes` (LF), strict tsconfig, oxlint, Vitest + `mockIPC` setup.
- Real CSP, trimmed capabilities, remove `opener` plugin if unused.

✅ `cargo test`, `pnpm test`, `pnpm tauri android dev` all run on an empty app.

---

## Phase 1 — Database schema & money core (Rust only) ← **start here**

### 1a. Money core (`money/`)
- `Amount` (i64 minor units), `Currency/Unit` (code + scale), parse/format to canonical string, explicit rounding modes, checked arithmetic (overflow → error, never wrap).
- Split/allocate (e.g. 1,000,000 ÷ 3 → remainder to last).
- Jalali ⇄ Gregorian date conversion + "add N months" for both calendars (needed by installments in Rust).

### 1b. Schema v1 (all tables in one initial migration)

| Table | Purpose | Key changes vs PWA |
|---|---|---|
| `settings` | key/value | same |
| `units` | currencies & asset units: code, kind (FIAT/METAL/COIN/CRYPTO/OTHER), **scale**, symbol | **new** — scale lives here, not hard-coded |
| `accounts` | type, unit, initial balance, color, icon, archived | **no `cached_balance`** — computed via indexed `SUM` (see decision D2) |
| `categories` | 2-level tree, system flag, soft delete | same |
| `tags` | unique name | same |
| `contacts` | person/bank/merchant | same |
| `transactions` | header: account, direction, date, contact, note | **transfer stores both sides** (`amount` + `to_amount`) → cross-currency transfers work |
| `transaction_splits` | amount, category, debt link, debt role | `CHECK`: splits sum == header total (enforced in service + test) |
| `transaction_tags` | join table | replaces `tagIds[]` array |
| `asset_lots` | buy lot: qty bought/remaining, cost, buy tx | **quantity exact** (no floats) |
| `lot_disposals` | sell tx → lot, qty taken, cost basis | **new** — lets delete/undo of a sale restore lots; PWA could not |
| `debt_contracts` | contact, type, principal, status, calendar | `remaining` computed, not stored |
| `debt_installments` | number, due date, expected amount | due date = calendar date `YYYY-MM-DD`, real months |
| `installment_payments` | installment ← split, amount | **new** — supports partial / multi-payment; PWA had one `paymentTransactionId` |
| `budgets`, `savings_goals`, `reminders` | planning | created now, used in Phase 8 |

Conventions: `INTEGER PRIMARY KEY`, FK with explicit `ON DELETE`, `created_at`/`updated_at` unix ms UTC,
**calendar dates as `TEXT 'YYYY-MM-DD'`** (no timezone shift bugs), enums as `TEXT` + `CHECK`, indexes for every list/filter query.

### 1c. Decisions needed before writing the schema
- **D1 – asset quantity storage**
  - *Option 1 (recommended)*: quantities also as **i64 scaled by unit scale** (gram scale 3, coin 0, BTC 8). One numeric model, SQL `SUM` works, fastest. Unit price is derived (`cost / qty`) with `rust_decimal` only for display.
  - *Option 2*: quantities as `rust_decimal` TEXT (current instructions §5). Arbitrary precision but no SQL `SUM`, every read parses text.
- **D2 – balances**: *computed* `SUM` (recommended; always correct, fast with index) vs *cached column* (faster reads, risk of drift — PWA's approach).
- **D3 – IDs**: `INTEGER` autoincrement (recommended; smallest, fastest) vs UUID/ULID (only needed for future multi-device sync).

✅ Migration tests, money tests, `proptest` invariants green. No UI in this phase.

---

## Phase 2 — App shell + Settings & reference data

🦀 settings (language, calendar, base unit, number format), units CRUD, categories (tree, soft delete, protect system ones), tags, contacts; seed data on first run.
🖥 **App shell** (router, MUI theme, RTL, i18n EN/FA, Jalali date display, bottom tabs, safe-area, Android back button, keyboard resize), TanStack Query provider, Settings pages, category/tag/contact managers.
✅ Switch FA ↔ EN live; data survives app restart.

## Phase 3 — Accounts
🦀 create/update/archive, list with computed balances (one query), guard deleting accounts with history.
🖥 accounts list + balance cards, create/edit form, empty state.

## Phase 4 — Ledger (transactions)
🦀 create/update/delete with splits, transfers (same & cross-unit), tags, contact; paginated ledger per account (keyset pagination, not offset), "smart categories" (most used).
🖥 ledger list (virtualised), transaction form (single/split), category picker, filters.
✅ Rust tests: split sum, transfer symmetry, delete restores balances, pagination stable.

## Phase 5 — Assets (lots)
🦀 buy lot, sell (FIFO or specific lot) writing `lot_disposals`, **error on oversell** (PWA silently clamped to 0), realized P/L, portfolio summary, undo sale.
🖥 asset account view, buy/sell dialogs, lots list, P/L summary.

## Phase 6 — Debts & installments
🦀 contracts (lent/borrowed/loan/mortgage/BNPL), schedule by **real Gregorian/Jalali months**, remainder on last installment, repayments with principal/interest split, partial payments, status & overdue computed from dates.
🖥 debts list, contract detail with schedule, record-payment dialog.

## Phase 7 — Security
🦀 PIN hash with Argon2 (or PBKDF2) stored in SQLite, attempt throttling.
🖥 lock screen, PIN setup, optional biometric (`tauri-plugin-biometric`), lock on background.

## Phase 8 — Planning
🦀 budgets (spent vs limit per period, Jalali months), savings goals, reminders.
🖥 budget & goal screens; installment/reminder notifications (`tauri-plugin-notification`).

## Phase 9 — Data portability
🦀 backup (SQLite `VACUUM INTO` file) / restore with schema-version check; **PWA JSON importer** (floats → exact, validated, one transaction).
🖥 backup/restore screen, share sheet, import wizard. Old PWA gets an "Export JSON" button (only change allowed there, if you approve).

## Phase 10 — Reports & dashboard
🦀 aggregate queries (by category/period/unit), net worth.
🖥 dashboard + lightweight charts (choose lib by size).

## Phase 11 — Release
Signing keystore, AAB + arm64 APK, size audit, disable/decide Android auto-backup, minSdk, versioning.
