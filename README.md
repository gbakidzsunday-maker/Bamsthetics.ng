# Bamsthetics.ng — Frontend

React + Vite + TypeScript storefront and admin dashboard. This project contains
**only the frontend**. All data, accounts, orders, payments and email are handled
by a separate backend API (FastAPI), which is not included here.

## Requirements
- Node.js 20 or newer
- A running backend API (see "Backend contract" below)

## Run locally
1. Install dependencies:
   `npm install`
2. Create your environment file:
   `cp .env.example .env.local`
   then set `VITE_API_BASE_URL` to the backend address (default `http://localhost:8000`).
3. Start the dev server:
   `npm run dev`   (open http://localhost:5173)
4. Production build:
   `npm run build` (output in `dist/`, serve it with any static host)

## Configuration
| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Address of the FastAPI backend. Every request goes to this base URL. |
| `VITE_FLUTTERWAVE_PUBLIC_KEY` | Flutterwave public key for the checkout popup. Optional. |
| `VITE_GA_MEASUREMENT_ID`, `VITE_META_PIXEL_ID` | Analytics IDs, loaded only after cookie consent. Optional. |

## Backend contract
The frontend calls paths relative to `VITE_API_BASE_URL`, for example
`GET /products`, `POST /auth/login`, `GET /me/orders`, `GET /admin/orders`.
Responses are JSON objects such as `{ "products": [...] }` or `{ "user": {...} }`.
Errors should return JSON `{ "error": "message" }` with a non-2xx status.

Because the app sends cookies (`credentials: "include"`), the backend must:
- allow CORS from the frontend origin with `allow_credentials=True` (no `*` origin);
- set the session cookie as `HttpOnly`, `Secure` and `SameSite` as appropriate;
- verify Flutterwave payments on the server (webhook and/or verify call) before marking orders paid.

## Notes
- Admin area: `/#/admin/login` (hash routing; the app uses `#/` routes).
- Routing uses the URL hash, so no server rewrite rules are required for the SPA.
