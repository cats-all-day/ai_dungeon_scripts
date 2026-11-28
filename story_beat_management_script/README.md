# Story Beat Management Script

Dynamic 5-chapter story arc pacing and scene-transition manager for AI Dungeon. Generates a 5-chapter progression arc from your current story context, tracks turns via **Author's Note**, and executes clean scene cuts at chapter boundaries across **Input**, **Continue**, and **Retry**.

## Installation & Compatibility

### Option A: Paste Into Scenario Scripting Tabs
1. Open your Scenario's **Scripts** editor in AI Dungeon.
2. Copy and paste each file into its matching tab:
   - **Library** tab ← [`library.js`](./library.js)
   - **Input** tab ← [`input.js`](./input.js)
   - **Context** tab ← [`context.js`](./context.js)
   - **Output** tab ← [`output.js`](./output.js)
3. Save the scripts. On your first input action, the script automatically creates two Story Cards (`Story Arc Config` and `Story Arc Tracker`) and seeds a 5-chapter arc.

### Option B: Publish & Attach as a Standalone Adventure Script
1. Create a Scenario and paste the four files above into the **Library**, **Input**, **Context**, and **Output** tabs.
2. In the Scenario editor, enable **Mark as Script** / **Publish as Script** to publish it as a standalone **Adventure Script**.
3. Attach that published script to any existing adventure from the adventure's Script settings (no manual re-pasting required per adventure).

### Platform Caveats & Troubleshooting
- **Sandbox Limits:** Each AI Dungeon hook runs under a strict **16 MB memory cap** and **2-second timeout**. Keep `Story Arc Tracker` and `Story Arc Config` entries concise (avoid storing long prose inside those cards).
- **Cache-Efficient Models:** Cache-optimized AI Dungeon models may ignore or bypass direct `text` mutations made inside `onModelContext` ([`context.js`](./context.js)):
  - **What still works:** All turn counts, chapter indices, `Story Arc Tracker` card updates, and `state.memory.authorsNote` updates persist via `state`, `storyCards`, and `state.memory` (taking effect by the next turn), and player-typed transitions run in [`input.js`](./input.js).
  - **What may lag or be bypassed:** [`context.js`](./context.js) mutates prompt `text` directly for same-turn `Author's Note` syncing (`syncAuthorsNoteInContext`) and for `[SCENE CUT: ...]` injections triggered on a **Continue** action. On cache-efficient models, `Author's Note` updates can exhibit a 1-turn lag and **Continue**-triggered scene cuts may omit the cut directive (use a normal player input at chapter boundaries to guarantee the scene cut runs in [`input.js`](./input.js)).

## Configuration

### 1. In-Game Story Cards (Runtime Config)
- **`Story Arc Config`**:
  - `TURN_COUNTER_ACTIVE: TRUE` — Set to `FALSE` to pause automatic turn increments and chapter cuts while letting a scene breathe; set back to `TRUE` to resume.
  - `CH1: 6-12` .. `CH5: 6-12` — Turn ranges (`Min-Max`) per chapter. When an arc is generated (or a chapter omits an explicit turn count), target turns are randomly selected within `[Min, Max]` (inclusive) and locked into `Story Arc Tracker`.
- **`Story Arc Tracker`**:
  - Format: `[Status] CH#: Title | Focus & Constraints | TargetTurns`
  - Edit titles, focus, target turns, or move `[>]` to any chapter (`[X]` done, `[>]` active, `[ ]` upcoming). Edits take effect on the next generation.

### 2. Code Defaults (`library.js`)
Edit the `CONFIG` object at the top of [`library.js`](./library.js) to customize card titles, `defaultPacing`, or `fallbackChapters` before pasting.

## Commands & Pacing Controls

- **`/rearc [optional focus]`** — Regenerates a new 5-chapter arc from current story context (e.g., `/rearc political intrigue in the capital`).
- **Manual Author's Note edits** — Edit `Pacing: Turn N of M` directly inside **Author's Note** at any time; the script detects manual changes to `N` or `M` and continues counting from your edited values.
