# Deploying and maintaining thedly

The backend runs on FastAPI Cloud and the website on Vercel. Both have a free plan. The backend sleeps when nobody
uses it, so the first visit after a quiet time is slower.

## Deploy

**1. MongoDB Atlas**
- Network Access → allow `0.0.0.0/0` (cloud hosts use changing IPs). Without this the backend can't start.
- Run the seed once (`python -m scripts.seed`) so the database has products.

**2. Backend → FastAPI Cloud**
- Create an app from the GitHub repo and set **Root Directory** to `thedly_backend`.
- Add the variables from `thedly_backend/.env` and mark the keys as secrets: `MONGODB_URI`, `MONGODB_DB_NAME`,
  `GEMINI_API_KEY`, `GROQ_API_KEY`, `JWT_SECRET_KEY`, `FIREBASE_PROJECT_ID`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`.
- Click **Save and Redeploy**. A deploy made before they are set fails; that is expected.

**3. Website → Vercel**
- Import the repo and set **Root Directory** to `thedly_frontend` (framework: Vite).
- Environment variables: `VITE_API_URL` = your FastAPI Cloud address, plus the four `VITE_FIREBASE_*` values.
  They are built into the site, so redeploy after changing one.

**4. Connect them**
- FastAPI Cloud: set `FRONTEND_URL` to your Vercel address (e.g. `https://thedly-ai.vercel.app`) and redeploy.
- Firebase console → Authentication → Sign-in method → enable **Google**;
  Settings → Authorized domains → add your Vercel domain.
- Brevo → Security → Authorized IPs: turn off blocking of unknown IPs for API keys, or emails from the cloud are refused.

**5. Check the live site**
- `<backend address>/` answers `{"status": "ok"}` and the home page shows products.
- Sign up, sign in with Google, ask the AI a question and use "Forgot password?".

| If you see | Check |
|---|---|
| "Cannot reach thedly servers" | `FRONTEND_URL` matches the site's address exactly, and `VITE_API_URL` is the backend's |
| Backend deploy fails verification | Its logs: usually a missing variable or Atlas Network Access |
| Google sign-in doesn't work | The Vercel domain is in Firebase's authorized domains |

## Update the catalog

1. Edit `thedly_backend/data/catalog.json`. Each listing title must match the exact model and variant.
2. Update `PRICES_CHECKED` in `thedly_frontend/src/lib/format.js`.
3. Run `python -m scripts.seed`. It also emails real users whose target price is reached, so first set `FRONTEND_URL`
   in your local `.env` to the live address.

## Usage limits

Each user (or address, for guests) gets 40 chat messages, 20 voice questions and 20 verdicts or finder results per
5 minutes. Change this in `thedly_backend/app/routers/ai.py`.

## Emails

Sent through Brevo from `thedly_backend/app/services/mailer.py`. Each email is one file in `app/emails/` on top of the
shared `base.html`. The banners are on Cloudinary in `thedly/email`.

| Email | Sent when |
|---|---|
| `reset` | Someone uses "Forgot password?" (the link lasts 30 minutes and works once) |
| `welcome` | A new account is created, with a password or Google |
| `security` | The password is changed, added or removed, sign-in is locked, or other devices are signed out |
| `goodbye` | An account is deleted |
| `price_drop` | A target price is reached: checked when an alert is saved and each time the seed runs |
| `wishlist` | The user taps "Email me this list" in their wishlist |
