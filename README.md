# ScholarTrack HQ — Vercel + Supabase deployment guide

Same stack pattern as your budget tracker: React + Vite + Tailwind on the
front end, Supabase for storage/realtime, deployed via GitHub → Vercel.
No CLI required — everything below can be done in the browser.

---

## 1. Create the Supabase project

1. Go to https://supabase.com/dashboard and click **New project**.
2. Pick an org, name it (e.g. `scholartrack-hq`), set a database password
   (save it somewhere), choose a region close to you, and create it.
3. Once it's provisioned, open **SQL Editor** in the left sidebar.
4. Click **New query**, paste in the contents of
   `supabase/migrations/0001_init.sql` (included in this project), and
   click **Run**. This creates the `scholartrack` table, its update
   trigger, row-level security policies, and turns on realtime for it.
5. Go to **Project Settings → API**. You'll need two values from here in
   a moment:
   - **Project URL** (e.g. `https://xxxxxxxx.supabase.co`)
   - **anon public** key (a long string under "Project API keys")

That's the whole database side — one table, no auth setup needed, same
"sync code" identity model as the budget tracker.

---

## 2. Put the project on GitHub (browser-based, no git CLI)

1. Go to https://github.com/new and create a new **empty** repository
   (e.g. `scholartrack-hq`). Don't initialize it with a README.
2. On the empty repo page, click **uploading an existing file**.
3. Drag in every file/folder from this project **except** `node_modules`
   (there isn't one yet) — so: `package.json`, `vite.config.js`,
   `tailwind.config.js`, `postcss.config.js`, `index.html`, `.gitignore`,
   `.env.example`, `README.md`, the `src/` folder, and the `supabase/`
   folder.
4. Commit directly to `main`.

If you'd rather use GitHub Desktop instead of the drag-and-drop uploader,
that works too — same result.

---

## 3. Import into Vercel

1. Go to https://vercel.com/new and choose **Import Git Repository**.
2. Select the `scholartrack-hq` repo you just created (connect your
   GitHub account if this is the first time).
3. Vercel will auto-detect it as a **Vite** project — framework preset
   "Vite", build command `vite build`, output directory `dist`. Leave
   those as-is.
4. Before clicking Deploy, open **Environment Variables** and add:

   | Name                      | Value                                   |
   |----------------------------|------------------------------------------|
   | `VITE_SUPABASE_URL`        | your Project URL from step 1              |
   | `VITE_SUPABASE_ANON_KEY`   | your anon public key from step 1          |

5. Click **Deploy**. After the build finishes you'll get a live URL like
   `scholartrack-hq.vercel.app`.

---

## 4. Try it

1. Open the deployed URL. You'll land on a **Start a new tracker /
   I already have a sync code** screen.
2. Click **Start a new tracker** — it creates a row in Supabase and gives
   you a sync code like `AB12-CD34`.
3. Add an application or two, refresh the page — it reloads straight
   from Supabase, no local-only data.
4. On another device (or browser), open the same URL, choose **I already
   have a sync code**, enter that code, and you'll see the same data —
   edits sync live between the two via Supabase realtime.

The sync code is shown (with a copy button) at the bottom of the sidebar
at any time, along with a button to switch to a different tracker.

---

## 5. Local development (optional)

If you want to run it locally before/instead of deploying:

```
npm install
cp .env.example .env    # then fill in your Supabase URL + anon key
npm run dev
```

---

## Updating the app later

Same flow as the budget tracker: edit files, re-upload changed ones
through GitHub's web uploader (or GitHub Desktop) to the same repo, and
Vercel redeploys automatically on every push to `main` — no extra config
needed.

## A note on security

Row-level security is enabled but wide open (any anon key can read/write
any row) — the sync code itself, not RLS, is what keeps your data
private, the same trade-off the budget tracker makes. Don't share your
code publicly, and treat it like a password. If you'd rather have real
per-user accounts later, that would mean adding Supabase Auth and
tightening the RLS policies to check `auth.uid()` — a bigger change,
happy to help with that when you're ready.
