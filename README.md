# Ralesur

Franchise client & sales registry. Prevents client poaching between franchisees by tracking which franchisee owns each client based on invoicing activity.

**A client belongs to a franchisee if that franchisee has invoiced them within the last 6 months.** After 6 months without activity, the client becomes available.

## Tech Stack

- **Frontend**: React (Vite + TypeScript), TailwindCSS, shadcn/ui
- **Backend**: Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions)

## Features

- **Dashboard** — View your active clients and invoices with filters
- **Invoice Registration** — Create invoices with automatic client creation (find-or-create by RUT)
- **Client Search** — Look up any client by RUT or name to check if they're assigned to a franchisee
- **Franchisee Management** — Superadmin panel to create and manage franchisee accounts

## Setup

### Prerequisites

- Node.js 20+
- A Supabase project

### Environment Variables

Create a `.env.local` file:

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Install & Run

```bash
npm install
npm run dev
```

### Database

The Supabase database schema is managed via migrations applied through the Supabase MCP. Tables:

- `franchisees` — User profiles linked to Supabase Auth
- `clients` — Client registry with RUT
- `invoices` — Sales records from franchisee to client
- `invoice_line_items` — Line items per invoice
- `client_ownership` (view) — Computed ownership based on 6-month invoice activity

### Edge Functions

- `create-franchisee` — Creates new franchisee accounts (superadmin only)

## Deployment

This is a static SPA that can be deployed to Vercel:

```bash
npm run build
```

Build output is in `dist/`. Framework preset: **Vite**.
