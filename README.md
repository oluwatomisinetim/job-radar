# Job Radar

A personal job search dashboard: pulls live remote/freelance listings (RemoteOK, Arbeitnow),
filters by category, and uses Claude to score fit + draft a tailored cover note per job.

## Run locally (optional)

```bash
npm install
npm run dev
```

Opens at http://localhost:5173 — the AI button won't work locally unless you also run
`vercel dev` (see below), since `/api/cover-note` is a serverless function.

## Deploy to Vercel (free)

1. Push this folder to a GitHub repo (or drag all files into a new repo via the GitHub web UI).
2. Go to https://vercel.com → sign in with GitHub → **Add New Project** → pick this repo.
3. Vercel auto-detects Vite. Leave the defaults and click **Deploy**.
4. Once deployed, go to **Project Settings → Environment Variables** and add:
   - Key: `ANTHROPIC_API_KEY`
   - Value: your key from https://console.anthropic.com/settings/keys
5. Redeploy (Settings → Deployments → ⋯ → Redeploy) so the function picks up the new variable.

Your live URL (e.g. `job-radar-yourname.vercel.app`) now works end-to-end, including the
AI match score and cover note — your API key stays server-side in `/api/cover-note.js` and
is never exposed to the browser.

## Notes

- Job sources are public, free APIs (RemoteOK, Arbeitnow) — no key needed for search itself.
- The app never auto-submits applications anywhere; it only drafts a note for you to copy
  and use on the original job posting.
- Your resume text is only kept in the browser tab's memory for that session — it's not
  stored anywhere.
