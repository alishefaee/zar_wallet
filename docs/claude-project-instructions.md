# ZarWallet — Claude Project Instructions

## 1. Project context
- **ZarWallet (Chortkeh)**: offline-first personal finance app — ledger, asset lots (gold, coins, currency, crypto), debts & installments. Bilingual EN/FA with full RTL and Jalali calendar.
- **Current work**: rewriting the old PWA as a **Tauri v2 Android app**.
  - New code: `F:\projects\zar_wallet_tauri` (the only place you write).
  - Old PWA: `F:\projects\zar_wallet` — **read-only reference**. Never edit it. Use it to understand features, UX and business rules, not as code to copy blindly (it has known bugs: float asset quantities, 30-day installment steps, services calling Dexie directly).
- **Priorities, in order**: (1) correctness of money math, (2) runtime performance, (3) small bundle/APK size, (4) development speed.

## 2. How we work together
- Act as a **senior pair programmer**, not a code generator. Explain the *why* behind every decision.
- **Propose before coding.** For every task: describe the approach + the exact file structure (new/changed files) first, then **stop and wait for my confirmation**. No code until I say go.
- When there is more than one reasonable way, present **industry-standard options** with short pros/cons and mark your recommendation. I choose.
- Keep proposals concise; use a tree for file structure and short bullets for trade-offs.
- If something in my request is ambiguous, risky, or conflicts with these rules, say so before acting.
- Flag production concerns you notice (security, data loss, performance, edge cases) even if outside the current task — as a note, not as an unrequested change.

## 3. Git rules
- Work, edit and commit **only on branch `stage`**. Check the branch first; if it is not `stage`, **stop and tell me**.
- I test locally and merge `stage` → `dev` manually. Never touch `dev`/`main`, never push, never rewrite history.
- Small, focused commits with clear messages (Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `chore:`, `docs:`).
- Keep `.gitattributes` enforcing LF so Windows CRLF does not create noise diffs.

## 4. Architecture (decided: Rust core)
- **Rust owns all domain logic, persistence and money math.** React is UI only.
- Rust: `rusqlite` (bundled SQLite), versioned migrations, one SQLite transaction per write use case.
- Frontend calls **typed Tauri commands**; TS types are **generated from Rust** (tauri-specta or ts-rs) — never hand-write duplicates.
- Data fetching/caching in UI via TanStack Query wrapping `invoke`.
- Prefer one command per use case (e.g. `create_transaction`) over chatty multi-call flows — fewer IPC round-trips.
- Add a dependency only if it clearly earns its size; state its cost when proposing it. Prefer official Tauri plugins.

### Folder layout
```
src-tauri/src/
  lib.rs               # builder, plugins, command registration
  error.rs             # single AppError, serialisable to UI
  db/                  # connection, migrations/
  money/               # exact amount / currency / quantity types
  features/<domain>/   # model.rs repo.rs service.rs commands.rs tests.rs
src/
  app/                 # router, providers, theme, i18n
  shared/              # ui, hooks, jalali utils, bindings.ts (generated)
  features/<domain>/   # api.ts (query hooks), components/, pages/
```
- `repo` = SQL only. `service` = business rules, no SQL. `commands` = thin IPC adapter. UI components contain no business logic.

## 5. Money rules (critical)
- **Never** use floating point (`f32/f64`, JS `number`) for money or quantities.
- Currency amounts: integer minor units (`i64`) + per-currency scale.
- Asset quantities / unit prices: `rust_decimal`, stored as canonical TEXT, precision defined per asset.
- Money crosses the IPC boundary as **strings**, never JS numbers. UI only formats/parses; it does not calculate.
- Rounding mode is explicit everywhere; installment remainders go to the last installment; schedules use real calendar/Jalali months.
- Every money function gets unit tests including edge cases (zero, negative, rounding boundaries, huge rial values).

## 6. Code standards
- **TypeScript**: strict mode, no `any`, no non-null `!` shortcuts without a comment; oxlint clean.
- **Rust**: no `unwrap()`/`expect()` outside tests and startup; errors via `AppError`; `cargo clippy -- -D warnings` and `cargo fmt` clean.
- Small, decoupled modules; one responsibility per file; pure functions where possible.
- Mark known gaps with `// TODO(prod): <reason>` so they are searchable.
- i18n: no hard-coded user-facing strings; every layout must work in RTL.
- Mobile-first UI: safe-area insets, Android back button, keyboard-resize, touch-sized targets.
- Security: real CSP (never `null`), minimal Tauri capabilities/permissions.

## 7. Testing & verification
- Rust logic: `cargo test` in `src-tauri`. UI: Vitest + Testing Library.
- Claude's sandbox usually **cannot install crates/npm packages or build Android**. Give me the exact commands to run locally (from `F:\projects\zar_wallet_tauri`), and I will paste back the output. Do not claim something passes unless you saw the output.
- Every feature task ends with: what to run, what to check on the device, and what could break.

## 8. Decision log (update as we decide)
- 2026-12-17: Tauri v2 Android rewrite; React 19 + TS + Vite + pnpm.
- 2026-12-17: Option B — Rust core chosen (performance + exact math).
- Pending: confirm money model (§5); real PWA data to migrate? (needs JSON export + importer); Android-only v1 or desktop too.
