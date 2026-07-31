# D&J Inventory Management System

This is a standalone, deployable version of your inventory app — a real Vite + React
project that can be hosted anywhere, with shared, real-time data across every device
via **Firebase (Firestore)**.

## What changed from the artifact version

- The Claude-only `window.storage` calls were replaced with a real database
  (Firebase Firestore, Google's free-tier hosted NoSQL database).
- Added real-time sync: when one device saves a change, every other open device
  picks it up automatically within a second or two — with a guard in place so the
  app never re-saves its own updates back to itself in a loop.
- The layout fills the full browser window instead of the fixed artifact preview box.

Everything else — accounts/roles, warehouses, suppliers, products, purchase
orders, receiving, transfers, counting, shrinkage, sales, barcode scanning,
end-of-day — works exactly the same.

## 1. Create your Firebase project

1. Go to https://console.firebase.google.com, sign in with a Google account.
2. Click **Add project**, give it a name (e.g. "dj-inventory"), and follow the
   prompts (you can disable Google Analytics for this project — not needed).
3. Once created, click the **</> (Web)** icon on the project overview page to
   register a web app. Give it a nickname, click **Register app**.
4. Firebase will show you a `firebaseConfig` object with values like `apiKey`,
   `authDomain`, `projectId`, etc. Keep this page open — you'll need these values
   in step 3 below.

## 2. Turn on Firestore (the database)

1. In the left sidebar, click **Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Start in production mode** (we'll set our own rules next), pick a
   location close to you, click **Enable**.
4. Once it's created, click the **Rules** tab at the top.
5. Open `firestore.rules` from this project, copy its contents, paste them in
   (replacing what's there), and click **Publish**.

## 3. Configure the app

1. In this project folder, copy `.env.example` to `.env`:
   ```
   cp .env.example .env
   ```
2. Open `.env` and fill in the values from your Firebase `firebaseConfig` object
   (step 1.4 above) — match each one to the matching variable name.

## 4. Run it locally to test

```
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173). Set up your first
Manager account, add a product, refresh the page — it should still be there.
Open the same URL in a second browser tab and make a change in one; it should
appear in the other within a second or two.

## 5. Deploy it for real

The easiest path is **Netlify** (Cloudflare Pages works almost identically):

1. Push this project to a GitHub repository (if you haven't already).
2. Go to https://netlify.com → **Add new site → Import an existing project**.
3. Choose GitHub, pick your repo. Netlify should auto-detect the build command
   (`npm run build`) and publish directory (`dist`).
4. Before deploying, add your six environment variables under **Site settings →
   Environment variables** (same names/values as your `.env` file).
5. Deploy. You'll get a live URL anyone on any device can open.

## Important security note

This app's "login" (name + PIN) is **application-level only** — it controls
what the interface shows you, but it is not real authentication. The Firestore
rule in `firestore.rules` (`allow read, write: if true`) allows anyone with your
Firebase config values to read and write the data directly, bypassing the PIN
check entirely (e.g. via browser dev tools or the Firebase SDK directly).

This is fine for an internal tool where the app's URL isn't shared publicly and
you trust the people who have access to it. If you need this to be genuinely
secure — protecting real financial data from a determined outsider — you'd want
real user authentication (Firebase Auth supports this directly) and rules that
check `request.auth.uid` instead of allowing everyone. That's a meaningful next
step, not a small tweak — worth treating as a follow-up project once you've
confirmed the hosted version works the way you want day to day.

## Notes on the data model

All app data currently lives in a single Firestore document
(`appState/main`) as one JSON object. This was the fastest way to get you
from the artifact to a real host without changing any of the app's logic.
For a growing business this works fine at first, but a fully normalized
database (separate collections for products, suppliers, sales, etc.) would
scale better and allow more advanced queries and reporting later. Worth
revisiting once you're confident this is the right direction.

## Firebase free tier, in short

Unlike Supabase, Firebase's free "Spark" plan doesn't limit you to a small
number of projects, and projects don't get automatically paused from
inactivity. The free tier includes 1 GiB of stored data and 50,000
reads / 20,000 writes per day, which is generous for a single shop's daily
use. If you ever outgrow it, Firebase's pay-as-you-go "Blaze" plan only
charges for usage beyond the free allowances.
