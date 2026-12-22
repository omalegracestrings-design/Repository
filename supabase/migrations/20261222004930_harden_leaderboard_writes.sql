/*
# Harden leaderboard writes

1. Plain-English summary
Direct INSERT/UPDATE on `players` from the public client is removed. Progress is saved only
through `save_progress`, which validates every call:
- name is trimmed to 1-14 characters
- best_level may rise by at most 1 per save (and a new profile must start at 0-1)
- Sparks may rise by at most a per-level cap, and gains are rate limited (8 s between saves)
- Sparks may fall freely (spending in the shop)
This stops casual tampering with the public anon key. It is NOT full anti-cheat: the client still
reports its own score. Truly cheat-proof rankings need the server to simulate or verify runs.

2. Tables & functions changed
- `players`: no schema change. Direct INSERT/UPDATE policies dropped.
- New function `save_progress(p_id uuid, p_name text, p_sparks integer, p_best integer) RETURNS void`,
  SECURITY DEFINER with a pinned search_path, used by the game client to create/update its profile.

3. Security changes
- Drop policies "Anyone can create profile" and "Anyone can update own progress".
- REVOKE INSERT, UPDATE on `players` from anon + authenticated (SELECT and its policy remain).
- REVOKE EXECUTE on `save_progress` from public, GRANT EXECUTE to anon + authenticated.
*/

DROP POLICY IF EXISTS "Anyone can create profile" ON players;
DROP POLICY IF EXISTS "Anyone can update own progress" ON players;

REVOKE INSERT, UPDATE ON players FROM anon, authenticated;

CREATE OR REPLACE FUNCTION save_progress(p_id uuid, p_name text, p_sparks integer, p_best integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cur players%ROWTYPE;
  name_clean text := left(btrim(coalesce(p_name, '')), 14);
  gain_cap integer;
BEGIN
  IF p_id IS NULL OR name_clean = '' OR p_sparks < 0 OR p_best < 0 THEN
    RAISE EXCEPTION 'invalid progress';
  END IF;

  SELECT * INTO cur FROM players WHERE id = p_id;

  IF NOT FOUND THEN
    IF p_best > 1 OR p_sparks > 5000 THEN
      RAISE EXCEPTION 'invalid starting progress';
    END IF;
    INSERT INTO players (id, name, sparks, best_level) VALUES (p_id, name_clean, p_sparks, p_best);
    RETURN;
  END IF;

  gain_cap := 3000 + 700 * (cur.best_level + 1);

  IF p_best > cur.best_level + 1 THEN
    RAISE EXCEPTION 'level jump too large';
  END IF;

  IF p_sparks > cur.sparks THEN
    IF p_sparks - cur.sparks > gain_cap THEN
      RAISE EXCEPTION 'sparks gain too large';
    END IF;
    IF now() - cur.updated_at < interval '8 seconds' THEN
      RAISE EXCEPTION 'saving too fast';
    END IF;
  END IF;

  UPDATE players
     SET name = name_clean,
         sparks = p_sparks,
         best_level = greatest(cur.best_level, p_best),
         updated_at = now()
   WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION save_progress(uuid, text, integer, integer) FROM public;
GRANT EXECUTE ON FUNCTION save_progress(uuid, text, integer, integer) TO anon, authenticated;
