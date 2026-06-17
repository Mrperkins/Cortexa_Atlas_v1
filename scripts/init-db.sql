-- Ensure pgvector is available before the Atlas server runs its migrations.
CREATE EXTENSION IF NOT EXISTS vector;
