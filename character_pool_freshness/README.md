# Character Pool Freshness Script

Deterministic, zero-slash-command cast rotation manager for AI Dungeon. Tracks when characters from an author/player-curated **Character Pool** Story Card last appeared and gently cues the AI via **Author's Note** when a pooled character has been dormant for too long—preventing the model from fixating indefinitely on one or two characters.

## Installation & Compatibility

### Option A: Paste Into Scenario Scripting Tabs
1. Open your Scenario's **Scripts** editor in AI Dungeon.
2. Copy and paste each file into its matching tab:
   - **Library** tab ← [`library.js`](./library.js)
   - **Input** tab ← [`input.js`](./input.js)
   - **Context** tab ← [`context.js`](./context.js)
   - **Output** tab ← [`output.js`](./output.js)
3. Save the scripts. On your first turn, the script automatically creates a meta Story Card titled **`Character Pool`** (with non-colliding trigger `$$character_pool$$`) if one does not already exist.

### Option B: Publish & Attach as a Standalone Adventure Script
1. Create a Scenario and paste the four files above into the **Library**, **Input**, **Context**, and **Output** tabs.
2. In the Scenario editor, enable **Mark as Script** / **Publish as Script** to publish it as a standalone **Adventure Script**.
3. Attach that published script to any existing adventure from the adventure's Script settings (no manual re-pasting required per adventure).

### Platform Caveats & Troubleshooting
- **Sandbox Limits:** Each AI Dungeon hook runs under a strict **16 MB memory cap** and **2-second timeout**. The script only scans newly added narrative turns and AI outputs against pooled character names/triggers and keeps `state.characterPool` compact.
- **Cache-Efficient Models:** Cache-optimized AI Dungeon models may ignore or bypass direct `text` mutations made inside `onModelContext` ([`context.js`](./context.js)):
  - **What still works:** All presence tracking (`lastSeenTurn`, `appearances`), drought selection, `SPOTLIGHT_TTL` countdowns, and `state.memory.authorsNote` updates persist normally via `state`, `storyCards`, and `state.memory`.
  - **What may lag by 1 turn:** [`context.js`](./context.js) patches the assembled prompt `text` via `syncAuthorsNoteInContext` so standard models see `[Cast Spotlight: ...]` on the exact turn a drought triggers or clears. On cache-efficient models, the `Author's Note` cue takes effect on the following turn via `state.memory.authorsNote`.
- **Continue & Retry Safety:** Turn tracking, presence scanning, and `SPOTLIGHT_TTL` decrements run in [`context.js`](./context.js) and [`output.js`](./output.js) so **Continue** actions (which skip [`input.js`](./input.js)) behave identically, and **Retry** actions restore the pre-output turn snapshot so appearances and TTLs are never double-counted.

## Configuration

### 1. In-Game Story Card (`Character Pool`)
Edit the **`Character Pool`** Story Card directly in the Story Cards UI at any time (no slash commands required):

```text
DROUGHT_TURNS: 15
SPOTLIGHT_TTL: 3

# Active Character Pool (edit directly in Story Cards at any time)
- Character One
- Character Two | Optional inline 1-sentence hook override
```

- **`DROUGHT_TURNS`** — Minimum turns a pooled character must be absent before becoming eligible for a spotlight cue (default `15`).
- **`SPOTLIGHT_TTL`** — Maximum turns a `[Cast Spotlight: ...]` cue stays active if the character still has not appeared before backing off gracefully (default `3`).
- **Roster lines (`- Name` or `- Name | Optional hook`)** — Add, remove, or reorder characters anytime mid-adventure:
  - The script matches each name (case-insensitively) against existing Story Cards' `title` or comma-separated `keys` to collect trigger keywords and a single-sentence summary hook.
  - Provide `| <hook>` to override the Story Card summary with a custom 1-sentence entrance hook.

### 2. Code Defaults (`library.js`)
Edit `CONFIG` at the top of [`library.js`](./library.js) to customize `poolCardTitle`, `poolCardKey`, `defaultDroughtTurns`, `defaultSpotlightTtl`, `maxSummaryChars`, or `initialHistoryScanLimit` before pasting.

## How It Works

1. **Presence Tracking:** On every turn, [`context.js`](./context.js) and [`output.js`](./output.js) scan new narrative text for each pooled character's name and Story Card trigger keys. Seeing a character updates their `lastSeenTurn`, increments `appearances`, and immediately clears `activeSpotlight` if they were spotlighted.
2. **Drought Selection:** When no spotlight is active and one or more pooled characters have been absent for `>= DROUGHT_TURNS`, the script selects the character with the oldest `lastSeenTurn` (tie-breaking by lowest `appearances`, then pool order).
3. **Soft Spotlight & Auto-Expiry:** Injects a single-line `[Cast Spotlight: <Name> (<brief summary>) has not appeared recently—look for a natural opening to bring them into the scene.]` cue into **Author's Note**. If the character still does not appear within `SPOTLIGHT_TTL` turns, the cue clears and their effective `lastSeenTurn` advances to the current turn so the AI is not nagged during focused scenes.
