-- =============================================================================
-- Migration 009: SUPERSEDED
-- Transformer-1 and Transformer-2 are entered directly in Consumption Summary
-- (daily_consumption_summary.transformer1_consumption / transformer2_consumption)
-- They do NOT belong in power_meter_master.
-- This migration is intentionally a no-op.
-- =============================================================================
select 'migration 009 - no-op, transformers handled in consumption summary' as note;
