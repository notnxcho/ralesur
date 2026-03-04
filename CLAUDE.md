# Ralesur — Claude Code Guide

## Instrucciones de Código

- **Sin punto y coma** en todo el código TypeScript/TSX
- TypeScript en todo el proyecto, sin `any` explícito
- Queries de Supabase siempre en custom hooks (`src/hooks/`)
- Componentes de UI reutilizables en `src/components/ui/` (shadcn)
- Páginas de nivel de ruta en `src/pages/`

## Tech Stack

| Capa | Tecnología |
|------|------------|
| Frontend | React 19, Vite, TypeScript |
| Estilos | TailwindCSS v4, shadcn/ui |
| Backend / DB / Auth | Supabase (PostgreSQL, Auth, RLS, Storage) |
| Routing | React Router v7 |
| Fechas | date-fns |
| Toasts | sonner |

---

## Modelo de Negocio

**Ralesur** es una red de franquicias. El **Master Franquicia** es la organización superadmin que administra a las empresas franquicia. El propósito central es evitar el poaching de clientes: cada franquicia registra sus ventas y puede verificar si un cliente pertenece a otra franquicia.

---

## Modelo de Datos

### `organizations` — Empresas (franquicias + master)

| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid | PK |
| name | text | Nombre de la empresa |
| rut | text | RUT de la empresa, único |
| address | text | Dirección |
| phone | text | Teléfono |
| created_at | timestamptz | Default now() |

### `users` — Perfil sobre Supabase Auth

| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid | FK → auth.users.id |
| org_id | uuid | FK → organizations.id |
| first_name | text | |
| last_name | text | |
| email | text | Identificador único (sincronizado con auth) |
| phone | text | |
| role | text | `'superadmin'` o `'admin'` (heredado de la org) |
| is_owner | boolean | Permiso local dentro de la org, exclusivo (un solo owner por org) |
| created_at | timestamptz | Default now() |

**Regla del Owner:**
- Solo un usuario por org puede ser `is_owner = true`
- El owner puede crear, editar y borrar usuarios de su org
- El ownership es transferible (acción explícita)
- Si el owner borra su propio usuario → el ownership pasa automáticamente al usuario con más antigüedad (`created_at` más viejo) en la org
- Siempre debe existir un owner en cada org

### `clients` — Clientes de la red

| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid | PK |
| rut | text | Único en toda la red |
| nombre_fantasia | text | Solo editable por superadmin |
| created_at | timestamptz | Default now() |

**Reglas de clientes:**
- El RUT `1` está reservado para **"Venta mostrador"** (ventas a consumidores finales)
- `nombre_fantasia` se toma del primer registro de ese RUT como source of truth
- Si el cliente ya existe (RUT ya está), el nombre_fantasia que se envíe en una nueva venta se **ignora**
- Solo el superadmin puede editar `nombre_fantasia`
- Un cliente es **activo** para una franquicia si tiene al menos una venta en los últimos 6 meses

### `sales` — Registros de ventas

| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid | PK |
| org_id | uuid | FK → organizations.id |
| client_id | uuid | FK → clients.id |
| billing_date | date | Fecha de facturación |
| amount | numeric | Monto |
| currency | text | Enum: `'$'` (pesos uruguayos) o `'USD'` |
| created_at | timestamptz | Default now() |

### `month_status` — Estado mensual por franquicia

| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid | PK |
| org_id | uuid | FK → organizations.id |
| year | integer | Año del mes |
| month | integer | Mes (1–12) |
| status | text | Enum: `'pendiente'` \| `'procesando'` \| `'pago'` |
| note | text | Nota opcional, gestionada por la franquicia |
| created_at | timestamptz | Default now() |

**Los totales, cantidad de clientes y royalties se calculan en runtime** desde la tabla `sales`. Las royalties son el **10% del total facturado** del mes por la franquicia.

### Views / Functions útiles

- `client_ownership` — por cliente: qué franquicia lo tiene activo (última venta < 6 meses)
- `org_month_summary` — por org y mes: total_billed, client_count, royalties (calculadas)

---

## Roles y Permisos

### `superadmin` (Master Franquicia)
- Acceso total a todo
- Único que puede editar `nombre_fantasia` de clientes
- Ve montos de todas las franquicias
- Gestiona organizaciones y usuarios
- Ve el status de pago de todas las franquicias (informativo)

### `admin` (usuarios de una org franquicia)
- Solo opera dentro de su organización
- Puede registrar ventas (individual o CSV)
- Ve su propio dashboard mensual con totales, royalties y status
- Puede buscar clientes por RUT (ve a qué franquicia pertenecen)
- Puede buscar otras franquicias y ver su lista de clientes activos (RUT, nombre, última fecha de factura) **pero NO los montos**
- Puede editar ventas línea por línea
- Gestiona el status mensual y notas de sus propios meses

### `is_owner` (permiso local adicional)
- Puede crear, editar y borrar usuarios de su org
- Transferible (el owner actual puede cederlo a otro usuario)
- Solo uno por org en todo momento

---

## Páginas y Features

### Auth
- `/login` — Login con email + contraseña
- Recuperación de contraseña (forgot password con email de reset)
- Cambio de contraseña desde configuración de usuario (user settings)

### Dashboard (`/`) — Vista franquicia
- Listado de meses con: mes/año, total facturado, cantidad de clientes facturados, royalties (10%), status + nota opcional
- Al hacer click en un mes → tabla de clientes y montos del mes, editable línea por línea
- Filtros básicos

### Carga de ventas
- **Individual** (`/sales/new`): Form con campos: RUT, nombre_fantasia (autocompletado si el cliente ya existe), fecha, monto, moneda
- **Bulk CSV** (`/sales/upload`): Modal con descarga del template CSV e input de archivo
  - Template CSV: columnas `rut,nombre_fantasia,fecha,monto,moneda`
  - El nombre_fantasia del CSV se ignora si el cliente ya existe en la BD

### Búsqueda de clientes (`/search`)
- Buscar por RUT → muestra a qué franquicia pertenece y fecha de última venta
- Accesible por todos los usuarios autenticados

### Búsqueda de franquicias (`/franchises`)
- Buscar otra franquicia → ver lista de sus clientes activos (RUT, nombre, última fecha)
- Sin montos (solo superadmin ve montos)

### Gestión de organización (`/org/users`) — solo owner/superadmin
- Listado de usuarios de la org
- Owner puede: crear, editar, borrar usuarios, transferir ownership

### Panel superadmin (`/admin`)
- Gestión de organizaciones (crear, editar)
- Gestión de usuarios globales
- Ver todas las franquicias con sus datos completos (montos incluidos)
- Editar `nombre_fantasia` de clientes

---

## Estructura de Carpetas

```
src/
├── components/
│   ├── ui/               # shadcn components
│   └── Layout.tsx
├── hooks/
│   ├── useAuth.tsx
│   ├── useOrganizations.ts
│   ├── useUsers.ts
│   ├── useClients.ts
│   ├── useSales.ts
│   └── useMonthStatus.ts
├── pages/
│   ├── Login.tsx
│   ├── Dashboard.tsx
│   ├── SaleNew.tsx
│   ├── SaleUpload.tsx
│   ├── ClientSearch.tsx
│   ├── FranchiseSearch.tsx
│   ├── OrgUsers.tsx
│   └── Admin.tsx
├── lib/
│   ├── supabase.ts
│   ├── database.types.ts
│   ├── rut.ts            # Formato y validación de RUT uruguayo
│   ├── format.ts         # Formato de fechas, moneda
│   └── utils.ts
└── App.tsx
```

---

## Formato de Datos

- **RUT**: validar y formatear. RUT uruguayo (no necesariamente checkdigit como Chile, pero formatear consistentemente)
- **Fechas**: `dd/MM/yyyy` para display
- **Moneda**: mostrar con símbolo (`$` o `USD`) y separador de miles
- **Royalties**: `amount * 0.10`

---

## UX / Mobile

- La app debe ser **mobile-first / mobile friendly**
- shadcn/ui components + TailwindCSS
- Toast notifications con `sonner` para feedback
- Skeleton loaders durante carga
- Empty states con mensajes útiles
- Confirmaciones antes de acciones destructivas (borrar usuario, etc.)
