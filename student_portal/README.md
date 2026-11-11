# Chuka University Student Portal

This is the student-facing Next.js frontend, separated from the staff frontend in
`../frontend`. Both applications use the same Express API and Business Central AL
backend; Business Central credentials remain on the API server.
The existing student workspace components are shared from `../frontend` at build
time so the separate app retains the current student screens and behavior.

## Run locally

1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_BASE_URL` to the API
   server's base URL.
2. Install dependencies with `npm install`.
3. Start the portal with `npm run dev` (port 3002).

Use the staff frontend in `../frontend` for staff accounts. The student portal
accepts student accounts only. Public student application registration is available
at `/register` and posts to the same API.
