# Aryan Singh — Portfolio

Source for [ary4n73.com](https://ary4n73.com), a Next.js 16 portfolio with motion, WebGL and sound.

## Local development

Requires Node.js 24.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Visitor counter

During local development, the footer counter is stored in a local SQLite file under `.portfolio/`.

Vercel functions have a read-only, short-lived filesystem, so `/api/visitors` returns `204` (no count) there and the footer hides the counter instead of showing an invented number. A persistent counter needs an external store, such as Vercel KV/Redis or a small Postgres table, and is not configured in this repository.

## Deployment

This repository is linked to Vercel. Pushes to `main` deploy to production at [ary4n73.com](https://ary4n73.com).
