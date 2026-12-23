# Books with You

Digital library: discover, read and review books.

## Status: Stage 2 (database and authentication), build not yet verified
Done: database schema, RLS and storage buckets (supabase/migrations), Google sign-in, consent gate,
blocked-account notice, profile editing, draft privacy policy and terms (EN/RU).
Not started: library data, PDF reader and signed-URL Edge Function, user features, admin, deployment.

## Supabase setup (dashboard)
- Authentication > URL Configuration: set Site URL to the deployed address; add
  `http://localhost:5173/account` and `https://<your-site>/account` to Redirect URLs.
- Copy `.env.example` to `.env.local`. Set the same two variables in Netlify.
- After your first Google sign-in, run once in the SQL editor:
  `select private.provision_initial_admin();`

## Local setup
    npm install
    npm run dev
    npm run build


## Brand assets
`python3 scripts/brand.py` (needs Pillow) regenerates logos, favicons and app icons from
`src/assets/logo-master.png`. Fonts: Lora, SIL Open Font License (add OFL.txt before release).

See `docs/ARCHITECTURE.md` for the design. Setup, deployment and backup instructions
are added in the stage that implements them.
