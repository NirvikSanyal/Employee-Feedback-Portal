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

## Demo accounts

Manager: `priya` / `manager123`  
Employees: lowercase first name / `employee123`, unless changed during setup.
