-- Enable Timescale + helpful extensions on the local jazzu database.
-- Runs once on first container start (when postgres_data volume is empty).
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
