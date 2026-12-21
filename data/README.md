# Evaluation Data Folder

This folder contains **only** the verified, strictly blinded seed manifest (`evaluation_items.seed.json`) mapping the 60 randomized item IDs, panel filenames, SHA-256 checksums, and approved blinded prompt text.

## Blinding & Privacy Guarantee
- Does **NOT** contain `secret_key_DO_NOT_OPEN_BEFORE_RATING.json`.
- Does **NOT** contain experimental conditions, model names, checkpoints, or automated metrics.
- Does **NOT** contain the 60 panel PNG images (those belong in the **private** Supabase Storage bucket `eval-panels`, uploaded via `npm run import:images`).
- Does **NOT** contain real evaluator ratings.

To regenerate `evaluation_items.seed.json` locally from the read-only evaluation pack:

```bash
node scripts/generate-seed-manifest.mjs
```
