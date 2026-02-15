# Ralesur — Franchise Client & Sales Registry

## Overview

Build a fullstack web application for a franchise network. The core purpose is to prevent client poaching between franchisees: each franchisee registers their clients and sales (invoices), so any franchisee can look up a client by RUT and see if another franchisee already owns them. **A client belongs to a franchisee if that franchisee has invoiced them within the last 6 months.** After 6 months without activity, the client is considered unassigned and available.

## Tech Stack

- **Frontend**: React (Vite + TypeScript), TailwindCSS, shadcn/ui
- **Backend / DB / Auth**: Supabase (PostgreSQL, Auth, Row Level Security)
- **Language**: TypeScript throughout, no semicolons in code

## Data Model

### Users / Franchisees (managed via Supabase Auth + a `franchisees` profile table)

| Field       | Type    | Notes                                      |
|-------------|---------|--------------------------------------------|
| id          | uuid    | References `auth.users.id`                 |
| email       | text    | Unique                                     |
| name        | text    | Franchisee display name                    |
| role        | text    | `franchisee` or `superadmin`               |
| created_at  | timestamptz | Default `now()`                        |

### Clients

| Field         | Type   | Notes                                    |
|---------------|--------|------------------------------------------|
| id            | uuid   | PK                                       |
| rut           | text   | Unique, Chilean tax ID (validate format) |
| razon_social  | text   | Company / business name                  |
| created_at    | timestamptz | Default `now()`                     |

### Invoices (sales records from a franchisee to a client)

| Field          | Type        | Notes                              |
|----------------|-------------|------------------------------------|
| id             | uuid        | PK                                 |
| franchisee_id  | uuid        | FK → `franchisees.id`             |
| client_id      | uuid        | FK → `clients.id`                 |
| date           | date        | Invoice date                       |
| created_at     | timestamptz | Default `now()`                   |

### Invoice Line Items

| Field       | Type    | Notes                  |
|-------------|---------|------------------------|
| id          | uuid    | PK                     |
| invoice_id  | uuid    | FK → `invoices.id`    |
| concept     | text    | Description of the item|
| price       | numeric | Amount                 |

## Client Ownership Rule

A client **belongs to** a franchisee if that franchisee has at least one invoice for that client with a `date` within the last 6 months. Create a Supabase database view or function (`client_ownership`) that exposes:
- `client_id`, `rut`, `razon_social`
- `franchisee_id`, `franchisee_name`
- `last_invoice_date`
- `is_active` (boolean: last invoice date within 6 months from today)

This view should be queryable from the frontend.

## Auth & Roles

- Use **Supabase Auth** (email + password).
- Two roles: `superadmin` and `franchisee`.
- On signup/creation, the role is stored in the `franchisees` profile table.
- Implement **Row Level Security (RLS)** policies:
  - Franchisees can only read/write their **own** invoices.
  - Franchisees can read **all** clients (needed for the lookup feature).
  - Franchisees can create new clients.
  - Superadmin has full access to everything.

## Pages & Features

### 1. Login Page
- Email + password login form.
- Redirect to dashboard on success.

### 2. Dashboard / Franchisee View (default after login)
- **Two tabs**: "Mis Clientes" (My Clients) and "Mis Facturas" (My Invoices).
- **Clients tab**: list of clients the logged-in franchisee owns (has invoiced in the last 6 months). Show RUT, razón social, and last invoice date.
- **Invoices tab**: list of the franchisee's invoices. Show client name, date, and total amount. Filters: date range picker, client selector.
- Both tabs support search/filter and pagination.

### 3. Register Invoice
- Form to create a new invoice:
  - **Client**: autocomplete search by RUT or razón social. If the client doesn't exist, allow inline creation (RUT + razón social).
  - **Date**: date picker, defaults to today.
  - **Line items**: dynamic list of `{concept, price}` rows. Add/remove rows. Show running total.
- On submit, save the invoice and its line items to Supabase.

### 4. Client Search (all franchisees can access)
- Search bar: look up a client by **RUT** or **razón social** (partial match).
- Results show: RUT, razón social, current owner franchisee name (or "Sin asignar" if no active invoices), last invoice date.
- This is the key feature to check if a client is already taken.

### 5. Franchisee Management (superadmin only)
- List all franchisees with name, email, and client count.
- **Create new franchisee**: form with name, email, and temporary password. This creates the Supabase Auth user and the profile row.
- Edit / deactivate franchisees.

## Seed Data

On initial setup, create a **superadmin** account with these credentials:
- Email: `nacholorenzo.650@gmail.com`
- Password: `superadmin1234!`
- Role: `superadmin`

Create this via a Supabase seed script or migration.

## Project Structure

```
ralesur/
├── src/
│   ├── components/       # Reusable UI components
│   ├── pages/            # Route-level page components
│   ├── lib/              # Supabase client, helpers, types
│   ├── hooks/            # Custom React hooks
│   ├── App.tsx           # Router setup
│   └── main.tsx          # Entry point
├── supabase/
│   ├── migrations/       # SQL migrations (tables, RLS, views)
│   └── seed.sql          # Seed superadmin account
├── .env.local            # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
└── package.json
```

## UX Guidelines

- Clean, modern UI using shadcn/ui components and Tailwind.
- Responsive — should work well on desktop and tablet.
- Use toast notifications for success/error feedback.
- Loading skeletons while data fetches.
- Empty states with helpful messages.
- RUT input should auto-format (XX.XXX.XXX-X) and validate.

## Implementation Notes

- Use `@supabase/supabase-js` v2 for the client.
- Use React Router for navigation.
- Keep Supabase queries in custom hooks (e.g., `useInvoices`, `useClients`, `useClientOwnership`).
- All monetary values displayed with Chilean peso formatting.
- Dates in `dd/MM/yyyy` format for display.
