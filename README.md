# Prep HQ — AI/ML · SDE · FDE Tracker

Minimal Notion-style interview prep OS built with Next.js, Tailwind CSS, Supabase, Google Calendar Service Account sync, SM-2 Spaced Repetition, and live public job-feed aggregation.

## 1. Local Development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## 2. Connect Supabase (Phone + Laptop Sync)

1. Create a free project on [Supabase](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Copy your **Project URL** and **anon public key** into `.env.local` (and Vercel Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 3. Connect Google Calendar (Option B — Service Account, Free)

1. In [Google Cloud Console](https://console.cloud.google.com), create a project and enable **Google Calendar API**.
2. Go to **IAM & Admin → Service Accounts → Create Service Account**, then create & download a **JSON key**.
3. Open your personal Google Calendar → **Settings & sharing → Share with specific people or groups** → add the service account email (`...@...iam.gserviceaccount.com`) with **Make changes to events**.
4. Set these env vars in `.env.local` / Vercel:
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` (`client_email` from JSON)
   - `GOOGLE_PRIVATE_KEY` (`private_key` from JSON)
   - `GOOGLE_CALENDAR_ID` (your primary Gmail address, e.g., `kunalmw7960@gmail.com`)
   - `GOOGLE_READ_CALENDAR_IDS` (optional comma-separated Calendar IDs for your extra calendars like Holidays, Regular Tasks, College Exams—just share each one with the service account email with *See all event details*)

## 4. Deploy to Vercel (3 minutes)

1. Create a blank GitHub repo and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial Prep HQ"
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. Import the repo on [Vercel](https://vercel.com), add the env vars above, and click **Deploy**.
