/*
# Add achievements and lifetime counters to players

1. Plain-English summary
Each player profile can now store achievement badges (a list of achievement ids) plus two
lifetime counters: total enemies defeated and total blocks broken. These come from a new
guarded save function, so the public anon key still cannot write rows directly.

2. Tables & columns changed
- `players` (no table recreation):
  - `achievements` (jsonb, default '[]'): list of unlocked achievement id strings.
  - `enemies_defeated` (integer, default 0): lifetime enemies killed.
  - `blocks_broken` (integer, default 0): lifetime destructible blocks broken.

3. New function
- `save_stats(p_id uuid, p_achievements jsonb, p_enemies integer, p_blocks integer) RETURNS void`,
  SECURITY DEFINER with pinned search_path. It only accepts rows whose id already exists
  (the profile is created by `save_progress`), merges achievement ids against a fixed
  allowlist (never removes), and only lets the two counters rise (greatest of old/new).

4. Security changes
- Direct INSERT/UPDATE remain revoked; `save_stats` is the only path for these columns.
- REVOKE EXECUTE from public, GRANT EXECUTE to anon + authenticated.
*/

ALTER TABLE players ADD COLUMN IF NOT EXISTS achievements jsonb NOT NULL DEFAULT '[]';
ALTER TABLE players ADD COLUMN IF NOT EXISTS enemies_defeated integer NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN IF NOT EXISTS blocks_broken integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION save_stats(p_id uuid, p_achievements jsonb, p_enemies integer, p_blocks integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  valid text[] := ARRAY[
    'first-blast','pest-controller','exterminator','legend-grove',
    'spark-seeker','spark-collector','spark-tycoon',
    'wrecker','demolition','chain-3','chain-5',
    'flawless','pathfinder','ruin-runner','grandmaster'
  ];
  clean jsonb;
BEGIN
  IF p_id IS NULL OR p_achievements IS NULL OR p_enemies < 0 OR p_blocks < 0 THEN
    RAISE EXCEPTION 'invalid stats';
  END IF;

  SELECT COALESCE(jsonb_agg(DISTINCT v), '[]'::jsonb) INTO clean
  FROM jsonb_array_elements_text(p_achievements) AS v
  WHERE v IN (SELECT unnest(valid));

  UPDATE players
     SET achievements = (
           SELECT COALESCE(jsonb_agg(DISTINCT v), '[]'::jsonb)
           FROM jsonb_array_elements_text(achievements || clean) AS v
           WHERE v IN (SELECT unnest(valid))
         ),
         enemies_defeated = greatest(enemies_defeated, p_enemies),
         blocks_broken = greatest(blocks_broken, p_blocks)
   WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION save_stats(uuid, jsonb, integer, integer) FROM public;
GRANT EXECUTE ON FUNCTION save_stats(uuid, jsonb, integer, integer) TO anon, authenticated;
