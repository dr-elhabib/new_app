# Oriachad 2

A new app for Algerian guidance-and-orientation advisers (مستشار التوجيه), rebuilt from
scratch. It keeps the features and fixes of today's Oriachad but reuses none of its code.
See [`docs/planning`](docs/planning) for the proposal, the ordered subtasks and the Phase 0
decisions.

## Stack

TypeScript end-to-end in a pnpm + Turborepo monorepo.

| Part | Package | Tech |
| --- | --- | --- |
| Web | `apps/web` | Next.js (App Router), React, Tailwind (RTL) |
| API | `apps/api` | NestJS, Drizzle ORM, pg-boss |
| Shared | `packages/shared` | Zod schemas, error codes, Arabic messages, domain enums |
| Database | — | PostgreSQL |

The import checks and validation rules live once in `packages/shared` and run on both the
web form and the API.

## Getting started

```bash
pnpm install
cp .env.example .env            # fill in secrets
pnpm db:up                      # start PostgreSQL (Docker)
pnpm db:generate                # generate SQL from the Drizzle schema
pnpm db:migrate                 # apply migrations
pnpm db:seed                    # one admin + demo establishment
pnpm dev                        # web on :3000, api on :4000
```

## Common scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run web and API in watch mode |
| `pnpm build` | Build every package |
| `pnpm typecheck` | Type-check every package |
| `pnpm lint` | Lint every package |
| `pnpm test` | Run unit tests |
| `pnpm format` | Format with Prettier |

## Release plan

Releases follow the school calendar (see `docs/planning/Oriachad2-subtasks.md`):
Foundations → September launch → term analysis (December) → orientation (February) →
councils & post-school (May) → outputs. This repository is at **Release 1 — Foundations**.
