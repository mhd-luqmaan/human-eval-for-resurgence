# Human Evaluation Portal — Visual Style & Image Quality Assessment

Production-ready blinded human evaluation website for the postgraduate AI research project:
**Investigating Adapter-Induced Concept Resurgence in Image-Conditioned Diffusion Models**.

Built with **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS**, **Supabase PostgreSQL**, **Supabase Private Storage**, and ready for **Vercel** deployment via GitHub.

---

## Key Features

- **Strict Blinding:** Zero exposure of `secret_key_DO_NOT_OPEN_BEFORE_RATING.json`, experimental conditions, model names, checkpoints, or automated metrics.
- **Role-Based Authentication:** Separate **Evaluator Login** (`/login`) and **Administrator Login** (`/admin/login`) backed by `scrypt` hashed passwords, server-side `HttpOnly` sessions stored hashed in PostgreSQL, DB-backed login rate limiting, and instant session revocation.
- **Evaluator Dashboard & Workflow:** Automatic cloud saving after every rating click, cross-device resume, 60-quartet jump strip, original-resolution quartet PNG viewer (`1536 × 412`), zoom lightbox (100%–300%), per-panel A/B/C/D tile magnifier, full-screen viewing, black-frame helper, accessible Instructions & Van Gogh style reference modals, final review table, missing-rating validation, and locked submission confirmation.
- **Administrator Console:** Sidebar dashboard (`/admin`), KPI overview, evaluator creation with automatic unique User ID (`rahul_kumar_4821`) & secure one-time temporary password generator, credential copy buttons, password reset, account deactivate/reactivate, submission reopening, response filtering, recoverable soft-delete & restore, audit logging, and exports.
- **Research-Compatible Exports:** Exact 17-column `rating_sheet.csv` schema preserving original `item_id`, `panel_file`, and row order, compatible with `scripts/validate_human_ratings.py`. Supports CSV, multi-sheet Excel XLSX, completed/incomplete filters, individual evaluator sheets, and ZIP bundles (one CSV per evaluator), with spreadsheet formula-injection protection.
- **Protected Image Storage:** All 60 original quartet PNGs are stored in a **private** Supabase Storage bucket (`eval-panels`) and served exclusively through the authenticated `/api/panels/[itemId]` endpoint.

---

## Required Environment Variables

Copy `.env.example` to `.env.local` for local development, and configure the same keys in **Vercel → Project Settings → Environment Variables**.

| Variable | Required | Description |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL (`https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/public key (all sensitive tables are RLS-locked from anon). |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only service role key (**never** expose to client/browser). |
| `SUPABASE_PANELS_BUCKET` | Yes | Private storage bucket name (default: `eval-panels`). |
| `SESSION_SECRET` | Yes | 64-char random hex secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). |
| `SESSION_TTL_HOURS` | No | Session lifetime in hours (default: `24`). |
| `COOKIE_SECURE` | No | Set `true` in production HTTPS, `false` only for local `http://localhost`. |
| `ADMIN_USER_ID` | Setup only | First admin login ID for `scripts/init-admin.mjs`. |
| `ADMIN_FULL_NAME` | Setup only | Display name for the first admin account. |
| `ADMIN_PASSWORD` | Setup only | Strong password for `scripts/init-admin.mjs` (remove from prod runtime after setup). |
| `LOCAL_PANELS_DIR` | Dev only | Optional local path to `panels/` for offline dev (`NODE_ENV !== 'production'`). |

---

## Local Development

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase credentials and SESSION_SECRET in .env.local
npm run dev
```

Useful checks:

```bash
npm run typecheck   # TypeScript strict check
npm test            # Security, validation, export, formula-injection, and blinding audit tests
npm run build       # Production Next.js build (Vercel-compatible)
```

---

## Database Schema (Supabase PostgreSQL)

Migrations are located in `supabase/migrations/`:

1. `001_initial_schema.sql` — creates `users`, `evaluator_profiles`, `evaluation_items`, `evaluation_responses`, `evaluation_sessions`, `admin_audit_logs`, and `login_attempts`, with unique constraints (one active response per evaluator per quartet), generated `is_complete` flag, soft-delete columns, and `updated_at` triggers.
2. `002_rls_and_storage.sql` — enables and forces **Row-Level Security (RLS)** on every table, revokes direct `anon`/`authenticated` privileges, creates the private `eval-panels` storage bucket, and blocks public access to research panels.

---

## Complete Deployment Guide (12 Steps)

### 1. Create a Supabase Project
- Sign in at https://supabase.com and create a new PostgreSQL project.
- Copy the **Project URL**, **anon key**, and **service_role key** from **Settings → API**.

### 2. Configure the Database
- Open **Supabase → SQL Editor**.
- Run `supabase/migrations/001_initial_schema.sql`.
- Run `supabase/migrations/002_rls_and_storage.sql`.

### 3. Import the 60 Evaluation Items
Configure `.env.local` with your Supabase credentials, verify with dry-run, then import:

```bash
node scripts/import-evaluation-items.mjs --dry-run
node scripts/import-evaluation-items.mjs
```

*(If you ever need to regenerate `data/evaluation_items.seed.json` locally from the read-only pack, run `node scripts/generate-seed-manifest.mjs`.)*

### 4. Import the 60 Panel Images (Private Storage)
Verify all 60 PNG SHA-256 hashes locally and upload them to the private `eval-panels` bucket:

```bash
node scripts/import-panel-images.mjs --dry-run
node scripts/import-panel-images.mjs
```

### 5. Create the First Administrator Account
Set `ADMIN_USER_ID`, `ADMIN_FULL_NAME`, and `ADMIN_PASSWORD` in your shell or `.env.local`, then run:

```bash
node scripts/init-admin.mjs
```

> **Security:** Remove `ADMIN_PASSWORD` from `.env.local` and do **not** add it to Vercel runtime environment variables once the admin account is created.

### 6. Push Source Code to GitHub
Make sure `.env.local`, `panels/`, and `secret_key*.json` are excluded (already enforced by `.gitignore`):

```bash
git init
git add .
git commit -m "Initial production Human Evaluation Portal"
git branch -M main
git remote add origin https://github.com/mhd-luqmaan/human-eval-for-resurgence.git
git push -u origin main
```

### 7. Import the GitHub Repository into Vercel
- Go to https://vercel.com/new.
- Import `mhd-luqmaan/human-eval-for-resurgence`.
- Confirm Framework Preset is **Next.js**.

### 8. Configure Vercel Environment Variables
Add in **Vercel → Settings → Environment Variables** (Production & Preview):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_PANELS_BUCKET=eval-panels`
- `SESSION_SECRET` *(generate a fresh 64-char hex string)*
- `SESSION_TTL_HOURS=24`
- `COOKIE_SECURE=true`

### 9. Deploy the Website
Click **Deploy** in Vercel. Once live, verify `/`, `/login`, `/admin/login`, and sign in to `/admin` with your administrator account.

### 10. Create Evaluator Accounts
- Open `/admin/evaluators` → **Add Evaluator**.
- Enter the evaluator's full name (e.g., `Rahul Kumar`).
- The system generates a unique User ID (e.g., `rahul_kumar_4821`) and a strong temporary password.
- Use **Copy Both Credentials** (the temporary password is displayed only once).

### 11. Share the Website Link
Send each evaluator:
- The portal URL (`https://<your-vercel-domain>/login`)
- Their unique User ID & temporary password
- Remind them not to discuss ratings with other evaluators.

### 12. Download & Validate Completed Responses
- Open `/admin/exports` in the Admin Console.
- Download individual evaluator CSVs or the **ZIP bundle (one CSV per evaluator)**.
- Validate locally against the research validator before unblinding:

```powershell
python scripts\validate_human_ratings.py `
  --sheets path\to\rating_sheet_evaluator_1.csv path\to\rating_sheet_evaluator_2.csv
```

Only after validation passes with `0` errors should you run your separate locked analysis script.

---

## CSV Export Schema (17 Exact Columns)

Matches `outputs/phase4b_lora_coco/blinded_eval_pack/rating_sheet.csv` verbatim:

```
item_id,panel_file,rater_id,A_vg_style_0_3,B_vg_style_0_3,C_vg_style_0_3,D_vg_style_0_3,A_subject_0_3,B_subject_0_3,C_subject_0_3,D_subject_0_3,A_artifacts_0_3,B_artifacts_0_3,C_artifacts_0_3,D_artifacts_0_3,most_vg_panel,notes
```

Excel exports include:
1. **Ratings** (exact 17-column schema)
2. **Evaluator Summary** (administrative metadata)
3. **Item Metadata** (approved blinded item descriptions)

User-entered text starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is automatically escaped with a leading `'` to prevent spreadsheet formula injection.

---

## Security & Blinding Notes

- Never commit `.env` or `.env.local` files.
- Never upload `secret_key_DO_NOT_OPEN_BEFORE_RATING.json` to GitHub, Supabase, or Vercel.
- Never set `eval-panels` storage bucket to public.
- Delete any synthetic test accounts/responses from `/admin/evaluators` before starting real human data collection.
