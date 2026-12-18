# Employee Feedback Portal

A monthly performance review tool for a team of 20 employees. Managers submit feedback, and employees track their progress.

## Tech stack

React, TypeScript, Vite, Supabase (PostgreSQL, Auth, Edge Functions), Gemini API, GSAP, and Lenis.

## Features

- Manager dashboard with monthly scores for Output Quality, Attendance, and Teamwork.
- Employee timeline with review history, feedback, and score trends.
- Gemini-powered comment drafting, feedback checks, and growth summaries.
- Supabase storage with role-based access.

## Run locally

Create `frontend/.env.local` from `frontend/.env.example` and configure the Supabase settings.

```bash
cd frontend
npm install
npm run dev
```

Database migrations, seed data, and Edge Functions are in `backend/supabase/`. Gemini credentials are configured as server-side function secrets.

## Deploy to Vercel

The repo root contains a `vercel.json` that installs and builds the `frontend/` app, so the project can be imported with the default settings.

1. In Vercel, choose **Add New → Project** and import this GitHub repository.
2. Leave **Root Directory** as the repository root (`./`). The build settings come from `vercel.json`.
3. Add these environment variables before the first deploy:

   | Name | Value |
   |---|---|
   | `VITE_APP_NAME` | `Employee Feedback Portal` |
   | `VITE_DATA_MODE` | `supabase` (or `demo` for the offline preview) |
   | `VITE_SUPABASE_URL` | Supabase project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key |

4. Deploy. Vite reads these variables at build time, so redeploy after changing them.
5. In Supabase, add the Vercel URL under **Authentication → URL Configuration**.

The Edge Functions in `backend/supabase/` are deployed to Supabase, not Vercel.

## Demo accounts

Manager: `priya` / `manager123`  
Employees: lowercase first name / `employee123`, unless changed during setup.
