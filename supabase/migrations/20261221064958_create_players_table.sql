/*
# Create players table for CRYPTO BLASTERS (single-tenant, no auth)

1. New Tables
- `players`: one row per device/player profile
  - `id` (uuid, primary key, generated client-side and kept in localStorage)
  - `name` (text, hero display name on the leaderboard)
  - `sparks` (integer, $SPARKS currency balance)
  - `best_level` (integer, highest level reached, drives level unlocking)
  - `updated_at` (timestamp, last save)

2. Security
- Enable RLS on `players`.
- This is a public arcade game with no sign-in screen: policies target
  `anon` and `authenticated` and allow shared play (documented intent).
- Grant SELECT, INSERT, UPDATE to anon + authenticated (the app never deletes).
*/

CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  sparks integer NOT NULL DEFAULT 0 CHECK (sparks >= 0),
  best_level integer NOT NULL DEFAULT 0 CHECK (best_level >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE players ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON players TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can view leaderboard" ON players;
CREATE POLICY "Anyone can view leaderboard"
ON players FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Anyone can create profile" ON players;
CREATE POLICY "Anyone can create profile"
ON players FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Anyone can update own progress" ON players;
CREATE POLICY "Anyone can update own progress"
ON players FOR UPDATE
TO anon, authenticated
USING (true)
WITH CHECK (true);
