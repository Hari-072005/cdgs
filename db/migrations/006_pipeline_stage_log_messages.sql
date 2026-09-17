-- =============================================================
-- CDGS — Migration 006: Streamed log lines on pipeline_stage_logs
-- Run AFTER 005 (005_notifications.sql) in Supabase SQL Editor.
--
-- Adds free-form `message` and `level` columns so the worker can persist
-- human-readable log lines (replayed by the Live Job Logs viewer) next to
-- the existing stage transition rows.
-- =============================================================

BEGIN;

ALTER TABLE pipeline_stage_logs
  ADD COLUMN IF NOT EXISTS message TEXT,
  ADD COLUMN IF NOT EXISTS level   TEXT NOT NULL DEFAULT 'info'
    CHECK (level IN ('info', 'warn', 'error', 'success'));

COMMENT ON COLUMN pipeline_stage_logs.message IS 'Streamed worker log line. NULL for plain stage transition rows.';
COMMENT ON COLUMN pipeline_stage_logs.level   IS 'Severity of the log line: info | warn | error | success';

CREATE INDEX IF NOT EXISTS idx_stage_logs_run_created ON pipeline_stage_logs(run_id, created_at);

COMMIT;
