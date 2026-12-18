# Zuvygo Development Notes

## Repository layout

- `backend/` is an Express 5 + TypeScript API using Prisma 6 with MySQL 8.4.
- `frontend/` is a Vite + React web app.
- `mobile-app/` is an Expo Router app using React Native and NativeWind.
- `compose.yml` runs MySQL 8.4 locally as the `mysql` service.

## Backend conventions

- API routes live in `backend/src/routes`, controllers in `backend/src/controllers`, and database logic in `backend/src/services`.
- Mount backend routers under `/api/v1`.
- Protected routes use `authMiddleware` from `backend/src/middleware/auth.middleware.ts`.
- File uploads use the Multer middleware under `backend/src/middleware/upload.middleware.ts`.
- Responses use `res.success(...)` and `buildResponse`/`sendResponse` helpers. Errors use `ApiError` and are converted to JSON by the final error middleware.
- Prisma access is centralized through `backend/src/lib/prisma.ts`.
- Validate input in service functions with `ApiError` for consistent HTTP errors.

## Book status

`BookStatus` is the Prisma enum with `AVAILABLE`, `RESERVED`, and `SWAPPED`. Use `BookStatus` rather than raw status strings in backend code.

## Database and migrations

- MySQL 8.4 is the compose database target. `ST_Distance_Sphere` is available on MySQL 8.4.
- Prisma schema changes must use migrations; do not edit the database manually.
- Migration commands run from `backend/`: `npm run prisma:migrate -- --name <name>` and `npm run prisma:generate`.
- Migration changes should be verified against a copy of data before deployment.

## Test and lint setup

- Backend tests use Node's built-in test runner through `tsx`: `npm test`.
- Backend build check: `npm run build`.
- Frontend build: `npm run build`; lint: `npm run lint`.
- Mobile lint: `npm run lint` (Expo/ESLint).
