# FamilyHub

FamilyHub is a lightweight family collaboration backend focused on shared accounting. This repository contains a full-stack MVP with Node.js + Express backend and Uni-app mobile frontend.

## Implemented Features

- User registration and login with JWT
- Current user profile API
- Family creation, join, switch, invite refresh, and member listing
- Accounting category listing and custom category creation
- Accounting record creation, update, delete, monthly list, and statistics
- Vehicle and fuel record management with consumption statistics
- SQLite-first local development setup

## Project Layout

```text
backend-node/
  src/
    index.ts              # Entry point
    app.ts                # Express app config
    config/               # Environment config
    middleware/           # Auth & error handling
    utils/                # Password, JWT, response utils
    routes/               # API route modules
    scripts/              # Seed data
  prisma/
    schema.prisma         # Database models
mobile/
  src/
    pages/                # Uni-app pages
    components/           # Vue components
    utils/                # API client
    config/               # App config
```

## Quick Start

### Backend

```bash
cd backend-node
pnpm install
pnpm dev
```

Server runs at http://localhost:3000

### Frontend

```bash
cd mobile
pnpm install
pnpm dev:h5
```

## Tech Stack

- **Backend**: Node.js + Express + TypeScript + Prisma + SQLite
- **Frontend**: Uni-app (Vue 3)
- **Auth**: JWT (HS256)
- **Password**: PBKDF2-HMAC-SHA256 (120000 iterations)
