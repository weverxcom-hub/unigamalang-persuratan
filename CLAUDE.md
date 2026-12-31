# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistem Manajemen Persuratan Universitas Gajayana Malang (official short name **UNIGAMALANG**; unit code prefix `UNIGA`). Next.js 15 App Router + Prisma 6 (Postgres on Neon) + Tailwind/shadcn, deployed on Vercel. UI text, docs, logs and user-facing errors are in **Indonesian**; code identifiers and code comments are in English.

## Commands

```bash
npm run dev                 # local dev server (needs DATABASE_URL, DIRECT_URL, AUTH_SECRET in .env.local)
npm test                    # vitest run (all of __tests__/)
npx vitest run __tests__/format.test.ts        # one file
npx vitest run -t "renders the 2027"           # one test by name
npx tsc --noEmit -p .                          # type check
npx eslint --no-eslintrc -c .eslintrc.json src __tests__   # lint (see note)
npm run build               # prisma migrate deploy + generate + next build (touches the DB in DATABASE_URL!)
npm run db:seed             # LOCAL ONLY: units, letter types, demo accounts (prints a generated password once)
DEMO_SEED_CONFIRM=demo npm run db:seed-demo     # demo database only; refuses a DB with >50 non-demo letters
```

- To build without touching a database: `DATABASE_URL=postgresql://u:p@localhost:5432/db DIRECT_URL=$DATABASE_URL npx next build`.
- `npm run lint` (`next lint`) can pick up a parent folder's `.eslintrc.json` when the repo sits inside another project or a worktree; use the `eslint --no-eslintrc` form above.
- On the BAU Windows machine the checkout lives under `D:\#BAU CLAUDE\…`. **Vite/Vitest cannot resolve modules under a path containing `#`** ("Cannot find module '/__tests__/…'"); junctions and `subst` drives don't help because Vite resolves the real path. Run tests from a copy in a `#`-free folder with its own `npm ci` (tsc, eslint and next build work in place).
- `__tests__/numbering-concurrency.test.ts` is the one DB integration test (50 parallel number allocations, two waves); it is skipped unless `TEST_DATABASE_URL` points at a disposable Postgres with migrations applied (e.g. `embedded-postgres` with `--encoding=UTF8`). Never point it at production or demo.
- Tests are otherwise pure unit tests (no DB): Prisma-touching logic is tested by extracting pure helpers (e.g. `src/lib/draft-number.ts`, `src/lib/numbering-2027/plan.ts`, `src/lib/registration.ts`) or by mocking `@/lib/prisma`.

## Architecture

**Auth.** Custom JWT (jose, HS256) in the `unigamalang_session` cookie, 7-day expiry. `getSession()` (`src/lib/auth.ts`, React `cache()`d) also checks the DB: deactivated users (`deletedAt`) and stale `sessionVersion` (bumped on role/unit/password change) are rejected. `src/middleware.ts` only gates `/dashboard` and does Origin checks on mutating `/api` calls — every route handler must still call `getSession()` and scope by role. Roles: `SUPER_ADMIN` (all units), `ADMIN_UNIT` (own unit), `USER` (own unit, submits drafts only). Login: email+password, Google OAuth (`src/lib/google-auth.ts`, production domain only) and an external SSO gateway (`src/lib/sso-client.ts`). `REGISTRATION_DISABLED=true` closes self-sign-up (`src/lib/registration.ts`, used by the API and the landing/login/register pages). Password reset only serves `@unigamalang.ac.id` addresses.

**Numbering (the core).** `allocateNextNumber()` in `src/lib/numbering.ts` upserts+increments `NumberingSequence` keyed by **(unitId, letterTypeId, year)** inside a transaction — the README's "per (unit, year)" is outdated. The string is rendered from the unit's `formatTemplate` by `renderFormat()` (`src/lib/format.ts`; tokens `[SEQ]` unpadded, `[NO]` 3-digit, `[UNIT_CODE]`, `[TYPE_CODE]`, `[ROMAN_MONTH]`, `[MONTH]`, `[YEAR]`). Year/month always come from `getJakartaParts()` (`src/lib/timezone.ts`) — never `new Date().getMonth()` server-side (Vercel runs UTC; `TZ` is a reserved env var there). `Archive.number` is globally `@unique`, including VOID and soft-deleted rows, so a number is never reused.
- USER submissions get a placeholder `DRAF-XXXXXXXXXXXX` (`draftPlaceholderNumber()`) and status `PENDING`; the real number is allocated only on approval (`PATCH /api/archives/[id]`), so drafts never leave gaps. Show placeholders through `displayArchiveNumber()` ("Menunggu nomor").
- Manual numbers: INCOMING letters (sender's number) and OUTGOING *sisipan* (`isInsert` + mandatory `insertReason`, `sequenceNumber` 0, counter untouched).
- Statuses: `PENDING` → `PENDING_PROOF` → `ISSUED` once a proof file is uploaded; cron `/api/cron/mark-overdue` flips `PENDING_PROOF` older than 14 days to `OVERDUE`; `VOID` keeps the row and its reason.

**2027 numbering rule** (`src/lib/numbering-2027/`, page `/dashboard/numbering-rule`, API `/api/numbering/policy`). `catalog.ts` holds the codes agreed with BAU on 9 Dec 2026: 39 units (`UNIGA` Rektor, `YAS`, numeric `101`/`111`/`201`…, faculties `FEB`/`FTI`/`FISB`/`PPS`, prodi `011`…), 15 letter types (SK SE ST SKU SKT SP SPG EKS INT BA MOU-TD MOU-KK PKS-TD PKS-KK PKS-MT; SPG Surat Peringatan added 11 Dec) with aliases from older codes (first-generation `UNIGA.WR1`→`101`, `SP` Pengantar→`EKS`, EDAR→SE, FE→FEB), retired-code lists, and `TEMPLATE_2027` (`[SEQ]/[TYPE_CODE]/[UNIT_CODE]/[ROMAN_MONTH]/[YEAR]`, the Rektor's). `unitTemplate()` derives each unit's template from it by layout (`…/101/UNIGA/…`, prodi `11/011/SK/FEB/UNIGA/…`). `plan.ts` is a pure dry-run; `apply.ts` applies it in one transaction and stores the template in `NumberingPolicy`. Nothing changes until a Super Admin presses *Terapkan*; once applied, the saved policy template wins over a later `TEMPLATE_2027` default (re-apply via "Kembalikan ke bawaan"). Code that looks up letter types by code must accept both old and new codes (see `legacy-import.ts`, `/api/publik/sk`). Operational runbook: `docs/ATURAN-PENOMORAN-2027.md`. **Production status: the 2027 rule was applied on 11 Dec 2026** (`NumberingPolicy.appliedAt`; units `UNIGA` and `111` already carry the 2027 templates) — do not press *Terapkan* again; 2027 counters start at 1 automatically on 1 January (no 2027 `NumberingSequence` rows existed on 30 Dec 2026).

**Files.** Proof scans go to a shared Google Drive via a service account (`src/lib/gdrive.ts`): the browser uploads straight to Drive with a resumable session from `/api/gdrive/init`, then `/api/gdrive/finalise`; files are private and streamed back through `/api/archives/[id]/proof/file` with `canViewProof()` (`archive-access.ts`). Several photos are merged into one PDF in the browser (`proof-bundle.ts`, lazy-loading jsPDF via `images-to-pdf.ts`); stored names are rewritten to the letter number (`archive-filename.ts`). Vercel Blob and inline base64 (`fileDataUrl`) are legacy fallbacks only. Since 16 Dec 2026 the demo project writes to a separate test folder (`_UJI DEMO - bukan arsip resmi`, env `GOOGLE_DRIVE_PARENT_FOLDER_ID`), not the production archive folder.

**Visibility across units.** A unit sees its own archives, plus archives it is CC'd on once ISSUED (`ArchiveCc`, `ccReadableWhere()` in `cc.ts`) and archives disposed to it/its user (`Disposition.toUnitId/toUserId`).

**Arsip Lama** (`src/lib/arsip-lama/`, `/api/arsip-lama/*`, `/dashboard/arsip-lama`): pre-system letters, built on the `LegacyDecree` model (BP3M recap of 325 SK, imported by `legacy-import.ts`) with versioned files, SHA-256 integrity checks, edit history and confidentiality (`isPublic=false` rows never reach the public search `/publik/sk`). Re-import skips rows edited in the app.

**Side effects.** Email (Resend, `src/lib/email.ts`; no-op logging when `RESEND_API_KEY` is unset), HMAC-signed webhooks to n8n (`webhook.ts`), Drive renames and audit writes run after the response via `runAfter()` (`src/lib/after.ts`, wraps `waitUntil`) — never fire-and-forget without it. `audit()` takes an optional transaction client; mutations write an `AuditLog` row in the same transaction. Audit rows older than 2 years are pruned weekly except `LegacyDecree` history (`audit-retention.ts`).

**Monitoring and backups** (runbook: `docs/CADANGAN-DATABASE.md`). `GET /api/health` never touches the DB (the 5-minute uptime monitor would otherwise keep the Neon Free compute awake past its 100 CU-hours); `?db=1` adds `SELECT 1`. Sentry (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/app/global-error.tsx`) is off unless `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` are set, and `src/lib/sentry-options.ts` turns off Sentry 11's default collection of cookies, headers, bodies, query params, DB data and console breadcrumbs — keep it that way. Prisma uses `errorFormat: "minimal"` outside dev so error text carries no query arguments. `.github/workflows/backup-db.yml` runs a daily gpg-encrypted `pg_dump` (secrets `BACKUP_DATABASE_URL`, `BACKUP_PASSPHRASE`); the repo is public, so artifacts must stay encrypted.

**API conventions.** Route handlers validate bodies with zod, return `{ error: "<Indonesian message>" }` with proper status codes, never echo Prisma error text, translate `P2002` to a friendly 409, and soft-delete (`deletedAt`) instead of deleting. Sensitive endpoints are rate-limited (`rate-limit.ts`).

## Rollout status (keep in sync with the project notes)

- **Tahap I (from 4 Jan 2027): only BAU uses the system** — unit `UNIGA` (letters signed by the Rektor: SK, SE, MoU, PKS) and `111` (BAU, incl. `111.0/.1/.2`). The 2027 number format applies to every unit from 1 Jan; other units number manually in their agenda books with the same format and join in waves from February 2027. When a unit joins, a Super Admin continues its counters from the last manual number per letter type (*Atur No.*, `/api/numbering/sequence`).
- The hourly "Buku Nomor Cadangan" export to Google Drive is **not in this repo**: it runs on the home server (`~/services/buku-nomor`, systemd timer).
- Day-to-day project notes live outside the repo, in the synced work folder: `CATATAN.md`, `PERSIAPAN-GO-LIVE-2027.md`, `TELAAH-TEKNIS-2026-12-19.md`. Read them before planning go-live work.

## Environments and deployment

- Vercel projects: `unigamalang-persuratan` → https://surat.unigamalang.ac.id (production), `persuratan-demo` → https://persuratan-demo.vercel.app (own Neon DB, `DEMO_SEED_CONFIRM=demo`, sample data marked "Contoh demo:", no email).
- **Pushing/merging to GitHub does not deploy.** Deploy with the Vercel CLI from a clean worktree of the commit (`vercel link --project <name>` then `vercel deploy --prod`); delete the `.env.local` that `vercel link` writes before deploying. The build runs `prisma migrate deploy` against that project's database.
- Production secrets are Vercel "sensitive" env vars (not pullable). Email sender: `noreply@notifikasi.unigamalang.ac.id` (Resend, domain verified via Cloudflare DNS on `unigamalang.ac.id`).

## Working conventions

- Branch per change, PR to `main` (`weverxcom-hub/unigamalang-persuratan`), merge commits. Commit subjects follow `type(scope): summary` (`feat(numbering): …`, `fix(ui): …`, `chore(deps): …`).
- Before claiming done: vitest, `tsc --noEmit`, eslint, and `next build` for dependency or config changes.
- Sessions keep a dated log in `logs/YYYY-MM-DD*.md` (what was done, what was verified, what is still untested); larger features get a spec and plan under `docs/superpowers/`.
- Never add signature or stamp images to generated letters; numbers in documents come only from the app.
