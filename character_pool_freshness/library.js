// === CONFIGURATION ===
const CONFIG = {
  poolCardTitle: "Character Pool",
  poolCardKey: "$$character_pool$$",
  defaultDroughtTurns: 15,
  defaultSpotlightTtl: 3,
  maxSummaryChars: 160,
  initialHistoryScanLimit: 6
};

// === STORY CARD HELPERS ===
function getCardsList() {
  if (typeof worldInfo !== "undefined" && Array.isArray(worldInfo)) return worldInfo;
  if (typeof storyCards !== "undefined" && Array.isArray(storyCards)) return storyCards;
  return [];
}

function getCardIndexByTitle(title, expectedKey) {
  const cards = getCardsList();
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    if (!c) continue;
    if (c.type === title || c.title === title || c.name === title) return i;
    if (expectedKey && c.keys === expectedKey) return i;
  }
  return -1;
}

function safeAddCard(keys, entry, title) {
  try {
    if (typeof addStoryCard === "function") {
      addStoryCard(keys, entry, title);
    } else if (typeof addWorldEntry === "function") {
      addWorldEntry(keys, entry, false);
    } else if (typeof storyCards !== "undefined" && Array.isArray(storyCards)) {
      storyCards.push({ keys, entry, title, type: title });
    } else if (typeof worldInfo !== "undefined" && Array.isArray(worldInfo)) {
      worldInfo.push({ keys, entry, title, type: title });
    }
  } catch (e) {}
}

function buildDefaultPoolEntry() {
  return [
    `DROUGHT_TURNS: ${CONFIG.defaultDroughtTurns}`,
    `SPOTLIGHT_TTL: ${CONFIG.defaultSpotlightTtl}`,
    "",
    "# Active Character Pool (edit directly in Story Cards at any time)",
    "- Character One",
    "- Character Two | Optional inline 1-sentence hook override"
  ].join("\n");
}

function ensurePoolCardExists() {
  if (getCardIndexByTitle(CONFIG.poolCardTitle, CONFIG.poolCardKey) === -1) {
    safeAddCard(CONFIG.poolCardKey, buildDefaultPoolEntry(), CONFIG.poolCardTitle);
  }
}

// === POOL PARSING & CARD RESOLUTION ===
function cleanField(value) {
  return typeof value === "string" ? value.replace(/^[*_`]+|[*_`]+$/g, "").trim() : "";
}

function parsePoolCard() {
  const cards = getCardsList();
  const idx = getCardIndexByTitle(CONFIG.poolCardTitle, CONFIG.poolCardKey);
  const defaults = {
    droughtTurns: CONFIG.defaultDroughtTurns,
    spotlightTtl: CONFIG.defaultSpotlightTtl,
    roster: []
  };

  if (idx === -1 || !cards[idx] || typeof cards[idx].entry !== "string") {
    return defaults;
  }

  const entry = cards[idx].entry.replace(/\\n/g, "\n");
  const droughtMatch = entry.match(/^\s*DROUGHT_TURNS\s*:\s*(\d+)/im);
  const ttlMatch = entry.match(/^\s*SPOTLIGHT_TTL\s*:\s*(\d+)/im);

  const droughtTurns = droughtMatch
    ? Math.max(1, parseInt(droughtMatch[1], 10))
    : CONFIG.defaultDroughtTurns;
  const spotlightTtl = ttlMatch
    ? Math.max(1, parseInt(ttlMatch[1], 10))
    : CONFIG.defaultSpotlightTtl;

  const lines = entry.split(/\r?\n/);
  const seenKeys = {};
  const roster = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;
    if (raw.startsWith("#") || raw.startsWith("===")) continue;
    if (/^(?:DROUGHT_TURNS|SPOTLIGHT_TTL)\s*:/i.test(raw)) continue;

    const stripped = raw.replace(/^[-*•]+\s*/, "").trim();
    if (!stripped) continue;

    const pipeIdx = stripped.indexOf("|");
    const name = cleanField(pipeIdx === -1 ? stripped : stripped.slice(0, pipeIdx));
    const hookOverride = pipeIdx === -1 ? "" : cleanField(stripped.slice(pipeIdx + 1));

    if (!name) continue;
    const key = name.toLowerCase();
    if (seenKeys[key]) continue;
    seenKeys[key] = true;

    roster.push({ name, key, hookOverride });
  }

  return { droughtTurns, spotlightTtl, roster };
}

function truncateCleanly(text, maxChars) {
  const normalized = typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  if (!normalized) return "";
  if (normalized.length <= maxChars) return normalized;

  const sliced = normalized.slice(0, Math.max(1, maxChars - 3));
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(maxChars * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[,\s;:\-]+$/, "") + "...";
}

function extractSummaryHook(entryText, maxChars) {
  if (typeof entryText !== "string") return "";
  const normalized = entryText.replace(/\s+/g, " ").trim();
  if (!normalized) return "";

  const sentenceMatch = normalized.match(/^(.+?[.!?])(?:\s|$)/);
  if (sentenceMatch && sentenceMatch[1].length <= maxChars) {
    return sentenceMatch[1].trim();
  }
  return truncateCleanly(normalized, maxChars);
}

function splitCardKeys(keysStr) {
  if (typeof keysStr !== "string") return [];
  const parts = keysStr.split(",");
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const k = parts[i].trim();
    if (!k || k.indexOf("$$") !== -1) continue;
    out.push(k);
  }
  return out;
}

function resolveCharacterProfiles(roster) {
  const cards = getCardsList();
  const byTitle = {};
  const byKey = {};

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    if (!c) continue;
    if (c.title === CONFIG.poolCardTitle || c.type === CONFIG.poolCardTitle || c.keys === CONFIG.poolCardKey) {
      continue;
    }
    if (typeof c.keys === "string" && c.keys.indexOf("$$") !== -1) continue;

    const cardTitle = typeof c.title === "string" ? c.title.trim() : (typeof c.name === "string" ? c.name.trim() : "");
    if (cardTitle) {
      const tKey = cardTitle.toLowerCase();
      if (!byTitle[tKey]) byTitle[tKey] = c;
    }

    const keys = splitCardKeys(c.keys);
    for (let j = 0; j < keys.length; j++) {
      const kLower = keys[j].toLowerCase();
      if (!byKey[kLower]) byKey[kLower] = c;
    }
  }

  const profiles = [];
  for (let i = 0; i < roster.length; i++) {
    const item = roster[i];
    const card = byTitle[item.key] || byKey[item.key] || null;

    const triggerSeen = {};
    const triggers = [];
    const candidates = [item.name].concat(card ? splitCardKeys(card.keys) : []);
    for (let j = 0; j < candidates.length; j++) {
      const trig = candidates[j].trim();
      if (!trig) continue;
      const trigKey = trig.toLowerCase();
      if (triggerSeen[trigKey]) continue;
      triggerSeen[trigKey] = true;
      triggers.push(trig);
    }

    let summary = "";
    if (item.hookOverride) {
      summary = truncateCleanly(item.hookOverride, CONFIG.maxSummaryChars);
    } else if (card && typeof card.entry === "string") {
      summary = extractSummaryHook(card.entry, CONFIG.maxSummaryChars);
    }

    profiles.push({
      name: item.name,
      key: item.key,
      triggers,
      summary
    });
  }

  return profiles;
}

// === STATE, SNAPSHOT & RETRY HELPERS ===
function ensureFreshnessState() {
  if (!state.characterPool || typeof state.characterPool !== "object") {
    state.characterPool = {
      currentTurn: 0,
      characters: {},
      activeSpotlight: null,
      spotlightTurnsRemaining: 0,
      lastSeenPool: [],
      lastScannedHistoryLength: null,
      lastOutputSig: null,
      pendingInput: null,
      outputProcessed: false,
      turnSnapshot: null
    };
  }
  const ps = state.characterPool;
  if (typeof ps.currentTurn !== "number") ps.currentTurn = 0;
  if (!ps.characters || typeof ps.characters !== "object") ps.characters = {};
  if (!Array.isArray(ps.lastSeenPool)) ps.lastSeenPool = [];
  if (typeof ps.spotlightTurnsRemaining !== "number") ps.spotlightTurnsRemaining = 0;
  return ps;
}

function cloneCharactersMap(chars) {
  const copy = {};
  const keys = Object.keys(chars || {});
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const c = chars[k];
    if (!c) continue;
    copy[k] = {
      name: c.name,
      lastSeenTurn: c.lastSeenTurn,
      appearances: c.appearances,
      lastCountedTurn: typeof c.lastCountedTurn === "number" ? c.lastCountedTurn : null
    };
  }
  return copy;
}

function saveTurnSnapshot(ps) {
  ps.turnSnapshot = {
    currentTurn: ps.currentTurn,
    characters: cloneCharactersMap(ps.characters),
    activeSpotlight: ps.activeSpotlight,
    spotlightTurnsRemaining: ps.spotlightTurnsRemaining,
    lastSeenPool: ps.lastSeenPool.slice(),
    lastScannedHistoryLength: ps.lastScannedHistoryLength,
    lastOutputSig: ps.lastOutputSig
      ? { len: ps.lastOutputSig.len, head: ps.lastOutputSig.head, tail: ps.lastOutputSig.tail }
      : null
  };
}

function restoreTurnSnapshot(ps) {
  const snap = ps.turnSnapshot;
  if (!snap) return false;
  ps.currentTurn = snap.currentTurn;
  ps.characters = cloneCharactersMap(snap.characters);
  ps.activeSpotlight = snap.activeSpotlight;
  ps.spotlightTurnsRemaining = snap.spotlightTurnsRemaining;
  ps.lastSeenPool = Array.isArray(snap.lastSeenPool) ? snap.lastSeenPool.slice() : [];
  ps.lastScannedHistoryLength = snap.lastScannedHistoryLength;
  ps.lastOutputSig = snap.lastOutputSig
    ? { len: snap.lastOutputSig.len, head: snap.lastOutputSig.head, tail: snap.lastOutputSig.tail }
    : null;
  ps.outputProcessed = false;
  return true;
}

function syncPoolCharacters(ps, profiles) {
  const activeKeys = {};
  const nextPoolNames = [];

  for (let i = 0; i < profiles.length; i++) {
    const p = profiles[i];
    activeKeys[p.key] = true;
    nextPoolNames.push(p.name);

    if (!ps.characters[p.key]) {
      ps.characters[p.key] = {
        name: p.name,
        lastSeenTurn: ps.currentTurn,
        appearances: 0,
        lastCountedTurn: null
      };
    } else {
      ps.characters[p.key].name = p.name;
    }
  }

  const existingKeys = Object.keys(ps.characters);
  for (let i = 0; i < existingKeys.length; i++) {
    if (!activeKeys[existingKeys[i]]) {
      delete ps.characters[existingKeys[i]];
    }
  }

  if (ps.activeSpotlight && !activeKeys[ps.activeSpotlight]) {
    ps.activeSpotlight = null;
    ps.spotlightTurnsRemaining = 0;
  }

  ps.lastSeenPool = nextPoolNames;
}

function detectAndRecordRetry(contextText) {
  const sig = typeof contextText === "string" ? contextText.slice(-40) : "";

  if (typeof info !== "undefined" && typeof info.actionCount === "number") {
    const isRetry = state.lastActionCount === info.actionCount;
    state.lastActionCount = info.actionCount;
    state.lastTurnSig = sig;
    state.waitingForRetry = true;
    return isRetry;
  }

  const histLen = typeof history !== "undefined" && Array.isArray(history) ? history.length : null;
  let isRetry = false;
  if (histLen !== null && typeof state.lastHistoryLength === "number") {
    isRetry = state.waitingForRetry === true && state.lastHistoryLength === histLen && state.lastTurnSig === sig;
  } else {
    isRetry = Boolean(state.waitingForRetry && state.lastTurnSig === sig);
  }

  state.lastHistoryLength = histLen;
  state.lastTurnSig = sig;
  state.waitingForRetry = true;
  return isRetry;
}

// === PRESENCE SCANNING ===
function makeTextSignature(text) {
  const trimmed = typeof text === "string" ? text.trim() : "";
  if (!trimmed) return null;
  return {
    len: trimmed.length,
    head: trimmed.slice(0, 80),
    tail: trimmed.slice(-80)
  };
}

function matchesTextSignature(text, sig) {
  if (!sig || typeof text !== "string") return false;
  const trimmed = text.trim();
  return (
    trimmed.length === sig.len &&
    trimmed.slice(0, 80) === sig.head &&
    trimmed.slice(-80) === sig.tail
  );
}

function stripScriptMarkers(text) {
  if (typeof text !== "string") return "";
  return text
    .replace(/\[Cast Spotlight:[^\]]*\]/gi, " ")
    .replace(/\[Author's note:[^\]]*\]/gi, " ");
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTriggerRegex(trigger) {
  const escaped = escapeRegExp(trigger);
  const startBoundary = /^[a-z0-9_]/i.test(trigger) ? "(?:^|[^a-z0-9_])" : "";
  const endBoundary = /[a-z0-9_]$/i.test(trigger) ? "(?:$|[^a-z0-9_])" : "";
  return new RegExp(`${startBoundary}${escaped}${endBoundary}`, "i");
}

function scanTextForCharacters(text, profiles) {
  const cleaned = stripScriptMarkers(text);
  if (!cleaned.trim() || !profiles.length) return [];

  const matched = [];
  for (let i = 0; i < profiles.length; i++) {
    const p = profiles[i];
    for (let j = 0; j < p.triggers.length; j++) {
      if (buildTriggerRegex(p.triggers[j]).test(cleaned)) {
        matched.push(p.key);
        break;
      }
    }
  }
  return matched;
}

function recordAppearances(ps, matchedKeys) {
  let clearedSpotlight = false;
  for (let i = 0; i < matchedKeys.length; i++) {
    const key = matchedKeys[i];
    const entry = ps.characters[key];
    if (!entry) continue;

    entry.lastSeenTurn = ps.currentTurn;
    if (entry.lastCountedTurn !== ps.currentTurn) {
      entry.appearances += 1;
      entry.lastCountedTurn = ps.currentTurn;
    }

    if (ps.activeSpotlight === key) {
      ps.activeSpotlight = null;
      ps.spotlightTurnsRemaining = 0;
      clearedSpotlight = true;
    }
  }
  return clearedSpotlight;
}

function collectUnscannedContextChunks(ps, contextText) {
  const chunks = [];
  const pending = ps.pendingInput;
  ps.pendingInput = null;

  if (typeof history !== "undefined" && Array.isArray(history) && history.length > 0) {
    let startIdx;
    if (typeof ps.lastScannedHistoryLength !== "number") {
      startIdx = Math.max(0, history.length - CONFIG.initialHistoryScanLimit);
    } else if (history.length < ps.lastScannedHistoryLength) {
      startIdx = Math.max(0, history.length - 1);
    } else {
      startIdx = ps.lastScannedHistoryLength;
    }

    let pendingMatchedInHistory = false;
    for (let i = startIdx; i < history.length; i++) {
      const h = history[i];
      const hText = h && typeof h.text === "string" ? h.text : "";
      if (!hText.trim()) continue;

      if (ps.lastOutputSig && matchesTextSignature(hText, ps.lastOutputSig)) {
        ps.lastOutputSig = null;
        continue;
      }
      if (pending && hText.trim() === pending.trim()) {
        pendingMatchedInHistory = true;
      }
      chunks.push(hText);
    }

    ps.lastScannedHistoryLength = history.length;
    if (pending && !pendingMatchedInHistory && pending.trim()) {
      chunks.push(pending);
    }
    return chunks;
  }

  if (pending && pending.trim()) {
    chunks.push(pending);
    return chunks;
  }

  // Fallback when neither history nor input hook data is present
  if (typeof contextText === "string" && contextText.trim()) {
    const lines = stripScriptMarkers(contextText).trim().split(/\r?\n/);
    const tail = lines.slice(-3).join("\n");
    if (tail && (!ps.lastOutputSig || !matchesTextSignature(tail, ps.lastOutputSig))) {
      chunks.push(tail);
    }
  }
  return chunks;
}

// === DROUGHT SELECTION & AUTHOR'S NOTE SYNC ===
function selectDroughtCandidate(ps, profiles, droughtTurns) {
  let bestProfile = null;
  let bestChar = null;

  for (let i = 0; i < profiles.length; i++) {
    const p = profiles[i];
    const c = ps.characters[p.key];
    if (!c) continue;
    if (ps.currentTurn - c.lastSeenTurn < droughtTurns) continue;

    if (
      !bestChar ||
      c.lastSeenTurn < bestChar.lastSeenTurn ||
      (c.lastSeenTurn === bestChar.lastSeenTurn && c.appearances < bestChar.appearances)
    ) {
      bestProfile = p;
      bestChar = c;
    }
  }

  return bestProfile;
}

function findProfileByKey(profiles, key) {
  if (!key) return null;
  for (let i = 0; i < profiles.length; i++) {
    if (profiles[i].key === key) return profiles[i];
  }
  return null;
}

function buildSpotlightDirective(profile) {
  if (!profile) return "";
  if (profile.summary) {
    return `[Cast Spotlight: ${profile.name} (${profile.summary}) has not appeared recently—look for a natural opening to bring them into the scene.]`;
  }
  return `[Cast Spotlight: ${profile.name} has not appeared recently—look for a natural opening to bring them into the scene.]`;
}

function stripSpotlightDirective(authorsNote) {
  if (typeof authorsNote !== "string") return "";
  return authorsNote.replace(/\s*\[Cast Spotlight:[^\]]*\]/gi, "").trim();
}

function buildAuthorsNoteWithSpotlight(cleanBase, directive) {
  if (!directive) return cleanBase;
  return cleanBase ? `${cleanBase}\n${directive}` : directive;
}

function syncAuthorsNoteInContext(contextText, prevAN, nextAN, nextDirective) {
  if (typeof contextText !== "string") return contextText;

  if (prevAN && contextText.includes(prevAN)) {
    let updated = contextText.replace(prevAN, nextAN);
    if (!nextAN) {
      updated = updated.replace(/\n?\[Author's note:\s*\]\n?/gi, "\n");
    }
    return updated;
  }

  if (nextDirective) {
    if (/\[Cast Spotlight:[^\]]*\]/i.test(contextText)) {
      return contextText.replace(/\[Cast Spotlight:[^\]]*\]/i, nextDirective);
    }
    if (/\[Author's note:[\s\S]*?\]/i.test(contextText)) {
      return contextText.replace(/(\[Author's note:\s*)([\s\S]*?)(\])/i, (_, open, body, close) => {
        const cleanBody = stripSpotlightDirective(body);
        return `${open}${buildAuthorsNoteWithSpotlight(cleanBody, nextDirective)}${close}`;
      });
    }
    const trimmed = contextText.replace(/\s+$/, "");
    const suffix = contextText.slice(trimmed.length);
    return `${trimmed}\n[Author's note: ${nextDirective}]${suffix || "\n"}`;
  }

  return contextText
    .replace(/\s*\[Cast Spotlight:[^\]]*\]/gi, "")
    .replace(/\n?\[Author's note:\s*\]\n?/gi, "\n");
}
