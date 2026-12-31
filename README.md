# THEDLY — Search Smart. Shop Better.

AI-powered product comparison across Amazon, Flipkart and Myntra.

**Catalog data:** `thedly_backend/data/catalog.json` holds 73 real products with store prices checked on 23 Dec 2026 (not live, since there is no free store API). Each listing title matches the exact model and variant. The official product images are hosted on Cloudinary. The 90-day price history is simulated and ends at the real price. To refresh prices, edit `catalog.json`, re-run the seed, and update `PRICES_CHECKED` in `thedly_frontend/src/lib/format.js`.

```
thedly_backend/   FastAPI · MongoDB Atlas · Gemini (+ Groq fallback) · Atlas Vector Search
thedly_frontend/  React · Vite · Tailwind CSS · Motion · Recharts · Firebase (Google sign-in)
```

## Run locally

**Backend** (Python venv inside `thedly_backend/`)
```bash
cd thedly_backend
venv\Scripts\activate                # Windows
pip install -e .                     # first time only
python -m scripts.seed               # loads data/catalog.json + embeddings (re-run after editing it)
uvicorn app.main:app --reload        # http://localhost:8000  (API docs: /docs)
```

**Frontend**
```bash
cd thedly_frontend
npm install                          # first time only
npm run dev                          # http://localhost:5173
```

Settings live in `thedly_backend/.env` and `thedly_frontend/.env` (templates: `.env.example`).

## Chatbot

- Answers stream from Gemini; if it fails or stalls before writing, Groq takes over.
- Voice questions are recorded in the browser and turned into text by Whisper on Groq (`/ai/transcribe`). The audio is not stored.
  Browsers only allow the microphone on `https://` or `localhost`.
- Each user (or address, for guests) gets 40 messages, 20 voice questions and 20 verdicts or finder results per 5 minutes. Change this in `app/routers/ai.py`.
- Conversations are saved in the visitor's browser only, separately for each account.

## Emails

Sent through Brevo from `app/services/mailer.py`. Each email is one file in `app/emails/` on top of the shared `base.html`.

| Email | Sent when |
|---|---|
| `reset` | Someone uses "Forgot password?" (the link lasts 30 minutes and works once) |
| `welcome` | A new account is created, with a password or Google |
| `security` | The password is changed or added, sign-in is locked, or other devices are signed out |
| `goodbye` | An account is deleted |
| `price_drop` | A target price is reached: checked when an alert is saved and each time the seed runs |
| `wishlist` | The user taps "Email me this list" in their wishlist |

Links in emails open `FRONTEND_URL`. The seed emails real users, so once the site is live, set `FRONTEND_URL` in your
local `.env` to the live address before you run it. The banners are on Cloudinary in `thedly/email`.

## Deploy

Both hosts have a free plan. The backend sleeps when nobody uses it, so the first visit after a quiet time is slower.

**1. MongoDB Atlas**
- Network Access → allow `0.0.0.0/0` (cloud hosts use changing IPs). Without this the backend can't start.
- Run the seed once (see above) so the database has products.

**2. Backend → FastAPI Cloud**
```bash
cd thedly_backend
venv\Scripts\activate
fastapi login
fastapi deploy
```
In the dashboard, add the variables from `thedly_backend/.env` (mark the keys as secrets), then redeploy:
`MONGODB_URI`, `MONGODB_DB_NAME`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `JWT_SECRET_KEY`, `FIREBASE_PROJECT_ID`,
`BREVO_API_KEY`, `BREVO_SENDER_EMAIL`. The first deploy fails until they are set; that is expected.

**3. Frontend → Vercel**
- Import the repo and set **Root Directory** to `thedly_frontend` (framework: Vite).
- Environment variables: `VITE_API_URL` = your FastAPI Cloud URL, plus the four `VITE_FIREBASE_*` values.
  They are built into the site, so redeploy after changing one.

**4. Connect them**
- FastAPI Cloud: set `FRONTEND_URL` to your Vercel URL (e.g. `https://thedly.vercel.app`) and redeploy.
- Firebase console → Authentication → Sign-in method → enable **Google**;
  Settings → Authorized domains → add your Vercel domain.
- Brevo → Security → Authorized IPs: turn off blocking of unknown IPs for API keys, or emails from the cloud are refused.

**5. Check the live site**
- `<backend URL>/` answers `{"status": "ok"}` and the home page shows products.
- Sign up, sign in with Google, ask the AI a question and use "Forgot password?".

| If you see | Check |
|---|---|
| "Cannot reach thedly servers" | `FRONTEND_URL` matches the site's address exactly, and `VITE_API_URL` is the backend's |
| Backend deploy fails verification | Its logs: usually a missing variable or Atlas Network Access |
| Google sign-in doesn't work | The Vercel domain is in Firebase's authorized domains |
