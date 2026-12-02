# TapReview Manager

A full-stack Next.js (App Router) + Supabase console for NFC & Dynamic QR Review Card resellers. Manage client cards, dynamically update Google Review redirect URLs without reprinting hardware, track tap/scan counts, upload business logos to cloud storage, and export print-ready `1000×1200px` QR PNGs.

---

## 1. Set Up Supabase (Free Tier)

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. In your Supabase Dashboard, open **SQL Editor → New Query**.
3. Copy and paste the entire contents of [`supabase-setup.sql`](./supabase-setup.sql) and click **Run**.
   This creates:
   - The `public.cards` table with `updated_at` trigger and indexes.
   - Row-Level Security (RLS) policies allowing public reads on `/[slug]` and owner-only `INSERT`/`UPDATE`/`DELETE`.
   - The `public.increment_card_scan(card_slug)` RPC for atomic public scan counting.
   - The public `business-logos` Storage bucket and authenticated upload policies.
4. *(Optional — Billing & Invoices Module)*: To persist brand billing profiles and invoices in Supabase (separate from `cards`), paste [`supabase-billing-setup.sql`](./supabase-billing-setup.sql) into **SQL Editor → New Query** and click **Run**. Until then, the Billing section automatically falls back to browser local storage.
5. *(Optional for instant sign-up without email verification)*: In **Authentication → Providers → Email**, disable **Confirm email** if you want to create your reseller account and sign in immediately without waiting for a confirmation link.

---

## 2. Configure Environment Variables

In your Supabase project, go to **Project Settings → API** and copy your **Project URL** and **anon / public key**.

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Run locally:

```bash
npm install
npm run dev
```

Open `http://localhost:3000/login` and click **Create Reseller Account** to register your admin login.

---

## 3. One-Click Deploy to Vercel & Custom Domain

1. Push this repository to GitHub, GitLab, or Bitbucket (or import via Vercel CLI).
2. In [vercel.com/new](https://vercel.com/new), import the repository.
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(Optional)* `NEXT_PUBLIC_SITE_URL` — set to your canonical production domain (e.g., `https://tap.youragency.com`) so QR codes never encode a preview deployment URL.
4. Click **Deploy**.
5. **Disable Vercel Authentication (Required for Public QR/NFC Scans):**
   - In your Vercel project, go to **Settings → Deployment Protection**.
   - Make sure **Vercel Authentication** is disabled for Production (or set to **None**), otherwise scanning a QR code on a phone will redirect visitors to *"Log in to Vercel"* instead of your `/[slug]` review redirect.
6. **Connect a Custom Domain** (e.g., `tap.youragency.com`):
   - In your Vercel project, go to **Settings → Domains** and add your domain.
   - Add the `CNAME` or `A` DNS record provided by Vercel at your domain registrar.
   - Once SSL is active, every new card link (`https://tap.youragency.com/card-101`) automatically encodes your custom domain into the QR code and NFC URL.
