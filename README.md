# Rental Tracking System

A web app for landlords to manage rental properties, tenants, leases, and rent payments. Tenants can apply using a QR code.

## Where it runs

- **App:** React + Vite. Run locally at `http://localhost:5173`.
- **Planned hosting:** Vercel. This project has not been deployed to Vercel yet.
- **API and database:** Supabase provides the API, login, and PostgreSQL database. The app reads the Supabase project URL and public anon/publishable key from environment variables.
- **API client:** [`src/lib/supabase.js`](src/lib/supabase.js). Supabase database API: `<VITE_SUPABASE_URL>/rest/v1`. The app also calls the `register_tenant_via_qr` and `record_rent_payment` database functions.

## Run the app locally

1. Install Node.js and npm.
2. In a terminal, open this project folder and run:

   ```bash
   npm install
   cp .env.example .env
   ```

3. In `.env`, enter the project URL and anon/publishable key from Supabase **Project Settings → API**:

   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:5173` in your browser.

The values that start with `VITE_` are included in the browser app. Use only the public anon/publishable key. Never use a Supabase `service_role` key or database password here.

## Set up the database

In your Supabase project, open **SQL Editor**. Run these files in order for a new database:

1. [`supabase/schema.sql`](supabase/schema.sql) — creates properties, QR registration tokens, tenants, leases, and the tenant registration function.
2. [`supabase/schema_extensions.sql`](supabase/schema_extensions.sql) — creates payments, maintenance requests, expenses, and adds lease payment fields and functions.
3. [`supabase/qr_public_access.sql`](supabase/qr_public_access.sql) — grants the signed-in app access to its tables and sets up the secure public QR lookup and submission functions. This file is safe to rerun if you need to repair permissions.
4. [`supabase/landlord_access.sql`](supabase/landlord_access.sql) — enforces the landlord email allowlist, creates the admin tools, and seeds the first admin. Its seed email must match the admin's Supabase login email.

The first two files create tables and are for a new database. Do not run them again on a database where those tables already exist. `lease_payment_migration.sql` is for an older database that already has the payments table but needs the rent due day/payment function update; it is not needed after running `schema_extensions.sql` on a new database.

### Database schema at a glance

| Table | What it stores | Main links |
| --- | --- | --- |
| `properties` | Landlord-owned rental properties: name, address, unit, rent, and status | Owned by a Supabase Auth user (`user_id`) |
| `registration_tokens` | QR registration codes, expiry, and usage count | Belongs to a property (`property_id`) |
| `tenants` | Tenant contact and application details, plus approval status | Associated with a property (`property_id`) |
| `leases` | Tenant/property agreement, dates, rent, deposit, and due day | Links a tenant and property (`tenant_id`, `property_id`) |
| `payments` | Rent payments, dates, payment method, status, fees, and receipt | Links to a lease, tenant, and property |
| `maintenance_requests` | Repair requests, priority, status, vendor, and costs | Links to a property and tenant |
| `expenses` | Property expenses, amount, date, category, and receipt | Links to a property |

Row Level Security (RLS) is enabled so landlords can access records for their own properties. Table grants let signed-in users make requests; RLS policies still limit which rows they can access. Public visitors use the QR functions and do not get direct access to the property or token tables.

## Deploy to Vercel

1. Import this project into Vercel from a Git repository, or deploy it with the Vercel CLI.
2. In Vercel **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy the project. Vercel uses `npm run build`; [`vercel.json`](vercel.json) routes app pages to the React app.
4. In Supabase **Authentication → URL Configuration**, set the deployed Vercel URL as the Site URL and add it to the allowed redirect URLs.

QR links use the current site's domain automatically. Generate QR codes from the deployed app to create links for tenants to use online.

## Main app pages

- `/login` — landlord sign in or sign up
- `/dashboard` — property overview and QR code creation
- `/properties` — property list
- `/properties/:id` — property details and edit form
- `/leases` — manage leases, tenant approvals, and tenant contact information
- `/payments` — record payments, print or reprint receipts, and open a prefilled email draft for the tenant
- `/reports` — filter rent payments by date and print or save the report as PDF
- `/landlords` — admin-only page to allow or block landlord emails
- `/register/:token` — public tenant registration opened from a QR code

Newly created accounts cannot access landlord pages until an admin allows their email. The first admin is seeded by `landlord_access.sql`; admins manage other accounts from **Landlord access** in the app.
