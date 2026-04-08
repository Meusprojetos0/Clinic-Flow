# Consultório Odontológico

## Overview

A complete dental clinic SaaS scheduling system ("Consultório Odontológico") built with React + Vite frontend and Express API backend. The entire interface is in Brazilian Portuguese (pt-BR).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + wouter routing
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Charts**: Recharts
- **Forms**: react-hook-form + zod

## Artifacts

- **`artifacts/dental-clinic`** — React + Vite frontend (served at `/`)
- **`artifacts/api-server`** — Express REST API (served at `/api`)

## Key Features

1. **Dashboard** — KPI cards, today's appointments, revenue chart, status breakdown
2. **Agendamentos** — Calendar appointment scheduling with dynamic time slot availability
3. **Pacientes** — Patient management with search, history view, CRUD
4. **Profissionais** — Professional management with specialties, hours, buffer time
5. **Procedimentos** — Procedure catalog with duration and pricing
6. **Financeiro** — Financial control with payment status tracking
7. **Configurações** — Schedule blocks (vacation, lunch, unavailability)

## Database Schema

Tables: `professionals`, `patients`, `procedures`, `appointments`, `blocks`, `financial_records`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/dental-clinic run dev` — run frontend locally

## Color Palette

- Primary: #2C2C2C (Dark Gray)
- Secondary: #F5F5F5 (Light Gray)
- Accent: #A0A0A0 (Medium Gray)
- Background: #FFFFFF (White)
- Text: #000000 (Black)
