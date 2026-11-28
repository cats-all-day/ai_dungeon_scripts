# AGENTS.md

## Repository Purpose & Layout
This is a monorepo of standalone, copy-pasteable AI Dungeon scripts organized as one folder per script (`<script_name>/library.js`, `input.js`, `context.js`, `output.js`, plus a script-level `README.md`).

## AI Dungeon Runtime Invariants
1. **Lifecycle & Execution Order:**
   - `library.js` is prepended to and executed inside *each* active hook (`input`, `context`, `output`)—up to 3 times per turn.
   - Keep top-level code in `library.js` pure and idempotent (constants, config schemas, helper functions only). Never mutate `state`, `storyCards`, or turn counters at top level.
2. **Continue-Action Bypass:**
   - Pressing **Continue** skips `onInput` (`input.js`) completely and runs `onModelContext` (`context.js`) -> `onOutput` (`output.js`).
   - Turn progression, pacing, and transition logic that must run on every generation belong in `context.js` or `output.js`, never exclusively in `input.js`.
3. **Retry Idempotency:**
   - Pressing **Retry** re-runs `onModelContext` and `onOutput` with the same turn state (`info.actionCount` unchanged).
   - Guard every state transition and turn counter increment against double-firing on retries.
4. **Persistence & Sandbox Boundaries:**
   - Only `state` and `storyCards` (plus `history`/`state.memory`) persist across hooks and turns; module-level variables reset on every hook invocation.
   - No Node.js or browser APIs (`require`, `import`, `export`, `window`, `document`, `fetch`, `localStorage`).
   - Every hook file (`input.js`, `context.js`, `output.js`) must end with:
     ```js
     const modifier = (text) => {
       // ...
       return { text };
     };
     modifier(text);
     ```
   - Never return `{ stop: true }` from `context.js` or `output.js`, and never return an empty string from `output.js`.
5. **Context Hygiene:**
   - Never bloat `state.memory.context` or `state.memory.authorsNote` with verbose debug logs, redundant instructions, or unnecessary prose.
   - When modifying `state.memory.authorsNote` in `context.js`, also update the matching directive inside `text` so standard models see the change on the current turn without 1-turn lag.
6. **Sandbox Resource Limits:**
   - Each hook execution has a strict 16 MB memory cap and 2-second execution timeout. Keep per-turn parsing, regex matching, and state serialization lightweight.
7. **Cache-Efficient Model Compatibility:**
   - Cache-optimized AI Dungeon models may ignore or bypass direct `text` mutations made inside `onModelContext` (`context.js`). Any script logic critical to story progression or state consistency must operate via `state.memory.context` / `state.memory.authorsNote` or inside `input.js` / `output.js`, and script READMEs should note any cache-efficient model caveats.

## Coding & Documentation Conventions
- **Self-Contained Scripts:** Zero cross-folder imports or shared dependencies; each `<script_name>/` folder must work when pasted directly into AI Dungeon's four script tabs (`Library`, `Input`, `Context`, `Output`).
- **Configuration & Helpers:** Place user-tunable config constants and shared helpers in `library.js` as the single source of truth.
- **Minimal Comments:** Keep comments concise and focused on non-obvious invariants; avoid verbose comment bloat.
- **Script READMEs:** Document tab-by-tab paste instructions, in-game commands, and configuration options in `<script_name>/README.md`.
