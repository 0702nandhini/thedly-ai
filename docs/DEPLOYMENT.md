<p align="center">
  <img src="images/deploy-route.webp" alt="From code to live in four stops: database on MongoDB Atlas, backend on FastAPI Cloud, website on Vercel, then connect them." width="100%">
</p>

# Deployment guide

Every service used here has a free plan. First [run the project locally](../README.md#run-it-yourself), then follow the four stops.

## Before you start

Collect these values for the backend:

| From | Settings |
|---|---|
| **MongoDB Atlas** | `MONGODB_URI` |
| **Google AI Studio** | `GEMINI_API_KEY` |
| **Groq** | `GROQ_API_KEY` |
| **Firebase** | `FIREBASE_PROJECT_ID` |
| **Brevo** | `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` |
| **You** | `JWT_SECRET_KEY`, a long random text |

## 1. Database

1. In MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`, because the backend's address can change.
2. Load the products by running `python -m scripts.seed` in `thedly_backend`. Skip this if you did it during local setup with the same database.

## 2. Backend

1. In FastAPI Cloud, create an app from the GitHub repo.
2. Set **Root Directory** to `thedly_backend`.
3. Add the settings from the table above and mark the keys as secrets.
4. Click **Save and Redeploy**, then copy the app's address.

✅ Opening the address shows `"status": "ok"`.

## 3. Website

1. In Vercel, import the same repo.
2. Set **Root Directory** to `thedly_frontend`.
3. Add these settings:

   | Setting | Value |
   |---|---|
   | `VITE_API_URL` | The backend address from stop 2 |
   | `VITE_FIREBASE_API_KEY`<br>`VITE_FIREBASE_AUTH_DOMAIN`<br>`VITE_FIREBASE_PROJECT_ID`<br>`VITE_FIREBASE_APP_ID` | From your web app in Firebase, under **Project settings** |

4. Click **Deploy**, then copy the site's address.

✅ The site opens. Products appear after stop 4.

## 4. Connect

| Where | What to do |
|---|---|
| **FastAPI Cloud** | Add `FRONTEND_URL` with the site's full address, then **Save and Redeploy** |
| **Firebase → Authentication** | Enable **Google** under **Sign-in method**, and add the site's domain under **Settings → Authorized domains** |
| **Brevo → Security** | Under **Authorized IPs**, turn off blocking of unknown IPs for API keys |

✅ Products load, the AI answers, Google sign-in works and the "Forgot password?" email arrives.

## If something goes wrong

| Problem | Fix |
|---|---|
| The backend doesn't start | Read its logs. Usually a setting is missing or Atlas blocks the connection |
| "Cannot reach thedly servers" | Check that `FRONTEND_URL` and `VITE_API_URL` match the real addresses exactly |
| A changed website setting has no effect | Redeploy on Vercel. These settings are built into the site |
| The first visit is slow | Normal on the free plan. The backend sleeps when nobody is using it |

## Updating prices

1. In `thedly_backend/data/catalog.json`, change the prices and each product's `price_date`. Give a price found through a web search a `seen` date, so the site marks it as approximate. Every product needs at least two stores, or the seed stops and names the ones that don't.
2. Put the new date in `PRICES_CHECKED`, in `thedly_frontend/src/lib/format.js`.
3. Set `FRONTEND_URL` in your local `.env` to the live address, then run the seed again.

> [!IMPORTANT]
> The seed emails every user whose target price has been reached. Step 3 makes the links in those emails open the live site.
