-- Runs once when the Postgres container is first created.
-- Tables are managed by Alembic migrations (backend/alembic), not here.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
SET timezone = 'UTC';
