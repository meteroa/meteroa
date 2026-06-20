# FamilyHub

FamilyHub is a full-stack family collaboration platform with shared accounting, asset management, vehicle tracking, todos, timeline, and data export.

## Architecture

```text
familyhub/
├── backend-node/          # Express + TypeScript + Prisma + SQLite
│   ├── src/
│   │   ├── index.ts       # Entry point
│   │   ├── app.ts         # Express app config
│   │   ├── config/        # Environment config
│   │   ├── middleware/     # Auth & error handling
│   │   ├── routes/        # API route modules (20 routes)
│   │   ├── services/       # Business logic
│   │   └── utils/         # Password, JWT, response utils
│   └── prisma/
│       └── schema.prisma  # Database models
├── mobile/                # Uni-app (Vue 3 + TMUI 3.x)
│   └── src/
│       ├── pages/          # 20+ pages (login, home, accounting,
│       │                     vehicle, family, statistics, etc.)
│       ├── components/     # Reusable components
│       ├── utils/api.js   # Unified API client
│       └── config/        # App config
└── web/                   # Vite + Vue 3 + Pinia + TailwindCSS v4 + ECharts
    └── src/
        ├── api/           # Axios client + typed API modules
        ├── stores/         # Pinia (auth, family)
        ├── router/         # Vue Router with auth guards
        ├── layouts/        # MainLayout with sidebar + responsive
        ├── views/          # 12 views (login, register, dashboard,
        │                     accounting, statistics, family, assets,
        │                     vehicles, todos, timeline, data, 404)
        └── composables/    # Toast notification system
```

## Implemented Features

### Backend API (20 route modules)
- User auth: registration, login (JWT), profile
- Family: create, join, switch, invite refresh, member listing
- Accounting: categories, records CRUD, monthly/yearly statistics
- Vehicles: CRUD + fuel records + expenses + logs + lifecycle + cost reports
- Family assets: CRUD + automatic change tracking on value/type/location
- Family logs: CRUD with type filtering
- Family relations: persons + relation graph
- Todos: CRUD + calendar view + reminders
- Notifications: list + read
- **Events timeline**: UNION-based aggregation of consumption, tasks, logs, asset changes
- **Data export**: JSON (full/all scopes) + CSV (accounting, vehicle)
- Entity management
- Budget: CRUD + analysis

### Mobile App (Uni-app + TMUI 3.x)
- Login/register with token management
- Home dashboard with stats, quick entries, recent records, **timeline events**
- Full accounting with categories, records, statistics
- Vehicle management with fuel, expenses, logs
- Family hub: members, assets (with charts), logs, relations, todos
- All 24 Vue files migrated to `<script setup lang="ts">` + TMUI 3.2.17

### Web SPA (Vue 3 + TailwindCSS v4 + ECharts 6)
- Auth: Login, Register with centralized store (loading/error states)
- Dashboard: monthly stats, asset overview, recent events, quick links
- Accounting: CRUD with date grouping, edit modal, pagination
- Statistics: monthly/yearly views with lazy-loaded ECharts (pie + bar)
- Family: create/join family, invite code refresh, family switcher
- Assets: CRUD + edit modal + change history modal
- Vehicles: list + detail tabs (info/fuel/expenses), create form
- Todos: create/status toggle/delete, filter tabs, priority badges
- Timeline: type filter tabs, load-more, loading states
- Data export: JSON + CSV with scope selector
- 404 page
- Toast notification system for user feedback
- Responsive layout (mobile sidebar, desktop collapsible)
- Vendor chunk splitting (echarts/vue/utils)

## Tech Stack

- **Backend**: Node.js + Express + TypeScript + Prisma + SQLite
- **Mobile**: Uni-app (Vue 3) + TMUI 3.2.17
- **Web**: Vite 5 + Vue 3.5 + Pinia 2 + Vue Router 4 + TailwindCSS v4 + ECharts 6 + dayjs + axios
- **Auth**: JWT (HS256)
- **Password**: PBKDF2-HMAC-SHA256 (120,000 iterations)

## Quick Start

### Backend

```bash
cd backend-node
pnpm install
pnpm dev
```

Server runs at http://localhost:8000 (configurable via PORT env var)

### Mobile App

```bash
cd mobile
pnpm install
pnpm dev:h5    # H5 development
pnpm dev:mp-weixin  # WeChat mini program
```

### Web App

```bash
cd web
npm install
npm run dev     # Development server at http://localhost:5173
npm run build   # Production build
```

The dev server proxies `/api` requests to `http://localhost:8000`.

## Design Tokens

- Primary: `#1fbe6b`
- Text: `#000` / `#5f6368` / `#8f9499`
- Background: `#f6f7f8` (page) / `#ffffff` (card)
- Danger: `#ea5b5b`
- Warning: `#f5b942`
- Info: `#4c8df6`