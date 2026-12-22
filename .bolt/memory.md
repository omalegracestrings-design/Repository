# Project memory

## Product intent & audience

- **CRYPTO BLASTERS** — bomberman-style canvas adventure game; five rotating daytime worlds (Meadow Grove, Sunlit Ruins, Palm Cove, Highland Falls, Golden Caverns).
- Built from scratch on a blank starter; no legacy code was preserved.
- Core mechanics: bomb placement, destructible crates/stone, chain explosions, enemies that grow faster/smarter per level, level unlock on clearing all enemies, power-up drops (extra bombs, blast radius, speed, hearts).
- In-game currency: **Sparks** ($SPARKS) — earned per enemy/coin, drives upgrades and leaderboard ranking. Keep name "CRYPTO BLASTERS" and Sparks branding.
- Audience: casual/mobile-first gamers; game must feel like a premium, genuinely fun adventure — playable mechanics, not static artwork.

## Brand personality & voice

- Cheerful, sunny adventure vibe; playful and polished, premium casual-game tone.
- Avoid dark, edgy, cyberpunk, or neon-glow language and visuals entirely.

## Visual design & UX direction

- Art direction: bright daytime — blue skies, drifting clouds, sunshine, green landscapes, forests, islands, caves, ancient ruins, sandy beaches, golden caverns.
- Colorful polished 3D cartoon-style bomber heroes and enemies; golden Sparks coins; satisfying explosions with burst particles, floating score popups, screen shake.
- UI: clean white/light-cream interface, natural green + warm gold accents, soft shadows, rounded panels, modern typography.
- Mobile-first: touch D-pad + large DROP button; keyboard support on desktop.
- Explicitly banned aesthetics: neon, glowing purple, cyberpunk, dark futuristic.

## Decisions, constraints & rationale

- Vite + React (JSX, Tailwind, lucide-react icons only); `@/` path alias per `.bolt/prompt`.
- Game rendered on live canvas via custom engine (`@/` game engine module) — level generation, movement, collision, bombs, chain explosions, enemies, drawing all in engine code.
- Persistence via Supabase-backed database: Sparks balance, unlocked level, upgrades saved per-device; name + total Sparks shown on "Top Blasters" leaderboard.
- Game loop lifecycle matters: old loop must be stopped before starting a new one on level transitions; HUD refresh timers cleared between levels.
- **Leaderboard writes are hardened** (migration applied, app save path switched to RPC):
  - Direct client INSERT/UPDATE on `players` revoked; all saves go through a single `SECURITY DEFINER` function (`save_progress`).
  - Validation: name trimmed to 1–14 chars non-empty; best_level may rise by at most 1 per save (new profiles start at level ≤1, sparks ≤5000); Sparks gains capped at `3000 + 700 × (best_level + 1)` per save; rate limit of 8 s between gain-saving calls; Sparks may drop freely (shop spending).
  - This blocks casual tampering via the public anon key but is **not** full anti-cheat — the client still reports its own score; cheat-proof rankings would require server-side run verification.
- If a sync is rejected (e.g. rate-limited), the game keeps progress locally and skips that sync; local progress unaffected.

## Open questions & assumptions

- No original version existed to preserve; assumption that building fresh was acceptable — confirm no features were expected from a prior version.
- Upgrade system scope (what upgrades cost/do beyond power-up drops) not yet fully specified by user.
- Full server-side anti-cheat (verifying runs server-side) is acknowledged as out of scope; any future auth/keyed access must use secure storage — never store tokens/keys in code or memory.
- World count (five) and difficulty curve are current defaults; may need tuning after playtesting.