# Rental Tracking System

React frontend + Supabase backend. **Vercel is the configured deployment target; this repository has not yet been deployed to a Vercel project.**

## Features

- Landlord authentication (Supabase Auth)
- Property management (add units, rent, address)
- Whole-house lease tracking (tenant, term dates, monthly rent, security deposit, and monthly due day)
- Lease renewal reminders for leases ending in the next 60 days
- Rent payment history with payment method, late fee, and receipt link
- **Tenant self-registration via QR code** — landlord generates a QR, tenant scans it with their phone camera and creates their own profile
- New tenant registrations start as `pending`; activating a lease approves the tenant

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS (CDN)
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, RLS)
- **Hosting:** Vercel

## Where the application, API, and database live

- **Web application:** Runs locally at `http://localhost:5173`. The production host is Vercel after you import this project and deploy it. The Vercel SPA rewrite is configured in [`vercel.json`](vercel.json).
- **Backend API:** Supabase, configured by `VITE_SUPABASE_URL`. The app uses Supabase Auth and the auto-generated PostgREST API (`<VITE_SUPABASE_URL>/rest/v1`) through `@supabase/supabase-js`. Database functions are called through Supabase RPC, including `register_tenant_via_qr` and `record_rent_payment`.
- **Database:** PostgreSQL hosted by the same Supabase project. Find it in the Supabase dashboard under **Database**; run setup SQL in **SQL Editor**. The browser app connects using the project URL and anon/publishable key. Never put the Supabase `service_role` key in this frontend.
- **Project documentation:** This README is the setup and deployment guide. Database definitions and functions are in [`supabase/schema.sql`](supabase/schema.sql), [`supabase/schema_extensions.sql`](supabase/schema_extensions.sql), and (for an existing installation that needs the rent due day/payment function update) [`supabase/lease_payment_migration.sql`](supabase/lease_payment_migration.sql).

## Folder Structure

```
rental tracking system/
├── supabase/schema.sql          # Run this in Supabase SQL Editor
├── src/
│   ├── lib/supabase.js          # Supabase client
│   ├── main.jsx                 # Entry point
│   ├── App.jsx                  # Routes
│   ├── components/
│   │   ├── LoginForm.jsx        # Landlord sign-in / sign-up
│   │   ├── Dashboard.jsx        # Properties, QR generation, tenant approvals
│   │   ├── QRGenerator.jsx      # QR code image for tenant registration
│   │   └── TenantRegister.jsx   # Public self-registration form (scanned via QR)
├── .env.example                 # Copy to .env and fill in values
├── vercel.json                  # Vercel SPA routing
├── index.html
├── vite.config.js
└── package.json
```

## Quick Start

### 1. Install dependencies and configure the app

```bash
cd "rental tracking system"
npm install
cp .env.example .env
```

Edit `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's **Settings > API** page. These `VITE_` values are included in the browser build, so use only the anon/publishable key, never a service role or database password. QR registration links use the current site's domain automatically.

### 2. Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** in your Supabase dashboard
3. Paste and run the entire contents of `supabase/schema.sql`
4. Run `supabase/schema_extensions.sql` to add payment, lease deposit, rent due day, and maintenance tables and functions. Run both SQL files in order; each refreshes PostgREST's schema cache when it completes.
5. Run `supabase/qr_public_access.sql` to let unauthenticated QR visitors validate active registration links. It only grants access to the property fields shown on the registration form.
6. Go to **Settings > API** and copy your:
   - Project URL → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`

### 3. Run locally

```bash
npm run dev
```

Open `http://localhost:5173`

The API client is initialized in [`src/lib/supabase.js`](src/lib/supabase.js). If requests return `permission denied`, ensure the relevant table grants exist for the signed-in `authenticated` role and keep Row Level Security enabled; the RLS policies determine which rows that user can access. For public QR registration, the public token lookup also needs the intended anon read grant/policy.

## Deploy to Vercel

Vercel is the planned production host; no live deployment URL is configured in this repository yet. Deployment requires a Vercel account and either a connected Git repository or the Vercel CLI.

### Option A: Vercel CLI

```bash
npm i -g vercel
vercel
```

Follow the prompts. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project dashboard under **Settings > Environment Variables**.

### Option B: GitHub Integration

1. Push this folder to a GitHub repository
2. Connect the repo to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy

### Configure Supabase Auth for the deployed site

After your first deploy, add the Vercel URL (e.g. `https://rental-tracking.vercel.app`) to the Supabase project's **Authentication > URL Configuration** as the Site URL and an allowed redirect URL. QR links use the active domain automatically, so links generated on the deployed site point to Vercel.

## How the QR Tenant Registration Works

1. **Landlord** logs in and adds a property on the Dashboard.
2. Landlord clicks **Generate QR Code** for a property. A one-time token is created in Supabase, valid for 7 days.
3. The QR code image encodes a URL like:
   `https://your-app.vercel.app/register/<token>`
4. Landlord prints/shows the QR code at the property.
5. **Tenant** scans it with their phone camera → the registration page opens.
6. Tenant fills in their profile (name, email, phone, emergency contact, address) and submits.
7. Supabase validates the token atomically (via `register_tenant_via_qr` function), creates the tenant as `pending`, and creates a pending lease.
8. **Landlord** sees the application in the Dashboard under **Pending Tenant Applications** and clicks **Approve** to activate the tenant.

## Security

- Row Level Security (RLS) ensures landlords only see their own properties and tenants.
- The QR registration function (`register_tenant_via_qr`) runs with `SECURITY DEFINER` so it can validate tokens and insert tenants atomically.
- Tenant profiles start as `pending` and must be manually approved by the landlord.
- Tokens expire after 7 days and are single-use by default.
