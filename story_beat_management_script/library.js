// === CONFIGURATION ===
const CONFIG = {
  arcTrackerTitle: "Story Arc Tracker",
  arcTrackerKey: "story_arc_tracker_internal",
  arcConfigTitle: "Story Arc Config",
  arcConfigKey: "story_arc_config_internal",
  defaultPacing: [
    { min: 6, max: 12 },
    { min: 8, max: 16 },
    { min: 10, max: 20 },
    { min: 8, max: 16 },
    { min: 6, max: 12 }
  ],
  fallbackChapters: [
    { title: "Arrival & Orientation", focus: "Grounding details, immediate tensions, spatial barriers" },
    { title: "Rising Complications", focus: "Escalating resistance, interactions, stakes expanding" },
    { title: "Pivotal Friction", focus: "Direct engagement with the central challenge or obstacle" },
    { title: "Peak Momentum", focus: "Consequences unfolding, navigating high stakes" },
    { title: "New Threshold", focus: "Settling the immediate sequence, setting up what lies ahead" }
  ]
};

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

function safeUpdateCard(index, keys, entry, title) {
  if (typeof updateCard === "function") {
    updateCard(index, keys, entry, title);
    return;
  }
  const cards = getCardsList();
  if (cards && cards[index]) {
    cards[index].keys = keys;
    cards[index].entry = entry;
    if (title) cards[index].title = title;
  }
}

function buildDefaultConfigEntry() {
  const lines = [
    "=== STORY ARC CONFIGURATION ===",
    "TURN_COUNTER_ACTIVE: TRUE",
    "(Set to FALSE to pause turn tracking and let scenes breathe.",
    "Edit 'Pacing: Turn N of M' in Author's Note anytime to adjust.)",
    "",
    "Format: CH#: MinTurns-MaxTurns"
  ];
  for (let i = 0; i < CONFIG.defaultPacing.length; i++) {
    const p = CONFIG.defaultPacing[i];
    lines.push(`CH${i + 1}: ${p.min}-${p.max}`);
  }
  return lines.join("\n");
}

function ensureConfigCardExists() {
  if (getCardIndexByTitle(CONFIG.arcConfigTitle, CONFIG.arcConfigKey) === -1) {
    safeAddCard(CONFIG.arcConfigKey, buildDefaultConfigEntry(), CONFIG.arcConfigTitle);
  }
}

function parseConfigCard() {
  const cards = getCardsList();
  const idx = getCardIndexByTitle(CONFIG.arcConfigTitle, CONFIG.arcConfigKey);
  if (idx === -1 || !cards[idx] || typeof cards[idx].entry !== "string") {
    return { pacing: CONFIG.defaultPacing.slice(), isTurnCounterActive: true };
  }

  const entry = cards[idx].entry;
  const isTurnCounterActive = !/TURN_COUNTER_ACTIVE:\s*FALSE/i.test(entry);
  const lines = entry.split(/\r?\n/);
  const parsed = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const match = line.match(/^CH\s*(\d+)[:.]?\s*(\d+)(?:\s*(?:[-–]|to)\s*(\d+))?/i);
    if (match) {
      const chIdx = parseInt(match[1], 10) - 1;
      if (chIdx < 0) continue;
      const minT = parseInt(match[2], 10);
      const maxT = match[3] ? parseInt(match[3], 10) : minT;
      parsed[chIdx] = { min: minT, max: Math.max(minT, maxT) };
    }
  }

  for (let i = 0; i < CONFIG.defaultPacing.length; i++) {
    if (!parsed[i]) parsed[i] = CONFIG.defaultPacing[i];
  }

  return { pacing: parsed, isTurnCounterActive };
}

function buildArcCardEntry(chapters, activeIdx) {
  const lines = [
    "=== STORY ARC PROGRESSION ===",
    "Edit freely. Mark [>] for active, [X] for done, [ ] for upcoming.",
    "Format: [Status] CH#: Title | Focus & Constraints | TargetTurns",
    ""
  ];

  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    let tag = "[ ]";
    if (i < activeIdx) tag = "[X]";
    else if (i === activeIdx) tag = "[>]";
    lines.push(`${tag} CH${i + 1}: ${ch.title} | ${ch.focus} | ${ch.targetTurns} turns`);
  }

  return lines.join("\n");
}

function cleanMarkdownField(value) {
  return value.replace(/^[*_`]+|[*_`]+$/g, "").trim();
}

function pickRandomTargetTurns(min, max) {
  const lo = Math.max(1, Math.min(min, max));
  const hi = Math.max(lo, max);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

function parseChapters(cardEntry, pacingConfig) {
  if (typeof cardEntry !== "string") return { chapters: [], activeIndex: 0, allDone: false, hasMissingTurnCount: false };

  const cleanEntry = cardEntry
    .replace(/\\n/g, "\n")
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<");

  const lines = cleanEntry.split(/\r?\n/);
  const chapters = [];
  let activeIndex = 0;
  let hasActiveMarker = false;
  let doneCount = 0;
  let hasMissingTurnCount = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("===") || line.startsWith("Edit freely") || line.startsWith("Format:")) continue;

    const chMatch = line.match(/^(?:[>*_#\-\s]*)(?:\[([^\]]+)\]\s*)?(?:CH|Chapter)\s*(\d+)[\s.:\-–—]*(.*)$/i);
    if (!chMatch) continue;

    const rawStatus = (chMatch[1] || "").trim();
    const chNum = parseInt(chMatch[2], 10);
    const rest = chMatch[3].trim();

    const parts = rest.split("|").map(p => cleanMarkdownField(p)).filter(Boolean);
    const title = parts[0] || `Chapter ${chNum}`;
    const focus = parts[1] || title;

    const pacing = (pacingConfig && pacingConfig[chNum - 1]) ? pacingConfig[chNum - 1] : { min: 8, max: 12 };
    let targetTurns = null;

    if (parts[2]) {
      const turnMatch = parts[2].match(/(\d+)/);
      if (turnMatch) targetTurns = Math.max(1, parseInt(turnMatch[1], 10));
    }

    if (targetTurns === null) {
      targetTurns = pickRandomTargetTurns(pacing.min, pacing.max);
      hasMissingTurnCount = true;
    }

    if (rawStatus.includes(">")) {
      activeIndex = chapters.length;
      hasActiveMarker = true;
    } else if (/^x$/i.test(rawStatus)) {
      doneCount++;
    }

    chapters.push({ title, focus, targetTurns });
  }

  const allDone = !hasActiveMarker && chapters.length > 0 && doneCount === chapters.length;
  if (allDone) activeIndex = chapters.length;

  return { chapters, activeIndex, allDone, hasMissingTurnCount };
}

function getFallbackChapters(configPacing) {
  const p = configPacing || CONFIG.defaultPacing;
  return CONFIG.fallbackChapters.map((ch, i) => {
    const range = p[i] || { min: 8, max: 12 };
    return {
      title: ch.title,
      focus: ch.focus,
      targetTurns: pickRandomTargetTurns(range.min, range.max)
    };
  });
}

function parseCurrentNoteState(currentAN) {
  if (typeof currentAN !== "string") return null;
  const match = currentAN.match(/Pacing:\s*Turn\s*(\d+)\s*of\s*(\d+)/i);
  if (!match) return null;
  return {
    turn: parseInt(match[1], 10),
    target: parseInt(match[2], 10)
  };
}

function stripNarrativePhase(currentAN) {
  if (typeof currentAN !== "string") return "";
  return currentAN.replace(/\s*\[Narrative Phase \(\d+\/\d+\):[\s\S]*?\]/gi, "").trim();
}

function buildNarrativeDirective(activeChapter, activeIndex, totalChapters, currentTurn, targetTurns, isTurnCounterActive, arcComplete) {
  if (arcComplete) {
    return `[Narrative Phase (${totalChapters}/${totalChapters}): Arc Complete. All chapters finished; run /rearc for next arc.]`;
  }
  if (!isTurnCounterActive) {
    return `[Narrative Phase (${activeIndex + 1}/${totalChapters}): ${activeChapter.title}. Scope: ${activeChapter.focus}.]`;
  }
  return `[Narrative Phase (${activeIndex + 1}/${totalChapters}): ${activeChapter.title}. Scope: ${activeChapter.focus}. Pacing: Turn ${currentTurn} of ${targetTurns}.]`;
}

function buildAuthorsNoteText(cleanBase, activeChapter, activeIndex, totalChapters, currentTurn, targetTurns, isTurnCounterActive, arcComplete) {
  const directive = buildNarrativeDirective(
    activeChapter,
    activeIndex,
    totalChapters,
    currentTurn,
    targetTurns,
    isTurnCounterActive,
    arcComplete
  );
  return cleanBase ? `${cleanBase}\n${directive}` : directive;
}

function syncAuthorsNoteInContext(contextText, prevAN, nextAN, nextDirective) {
  if (typeof contextText !== "string" || !nextAN) return contextText;
  if (prevAN && contextText.includes(prevAN)) {
    return contextText.replace(prevAN, nextAN);
  }
  if (nextDirective && /\[Narrative Phase \(\d+\/\d+\):[\s\S]*?\]/i.test(contextText)) {
    return contextText.replace(/\[Narrative Phase \(\d+\/\d+\):[\s\S]*?\]/i, nextDirective);
  }
  return contextText;
}

function buildTransitionDirective(nextIdx, nextCh) {
  return (
    `\n\n***\n\n` +
    `[SCENE CUT: Prior sequence ended; time and distance have elapsed. ` +
    `Start a fresh scene—do not resolve prior dialogue or actions.]\n\n` +
    `### Chapter ${nextIdx + 1}: ${nextCh.title}\n` +
    `*Focus: ${nextCh.focus}*\n\n`
  );
}

function buildArcCompleteDirective() {
  return `\n\n***\n\n[STORY ARC COMPLETE: All chapters finished. Run /rearc to begin the next arc.]\n`;
}

function detectAndRecordRetry(contextText) {
  const sig = typeof contextText === "string" ? contextText.slice(-40) : "";

  if (typeof info !== "undefined" && typeof info.actionCount === "number") {
    const isRetry = (state.lastActionCount === info.actionCount);
    state.lastActionCount = info.actionCount;
    state.lastTurnSig = sig;
    state.waitingForRetry = true;
    return isRetry;
  }

  const histLen = (typeof history !== "undefined" && Array.isArray(history)) ? history.length : null;
  let isRetry = false;
  if (histLen !== null && typeof state.lastHistoryLength === "number") {
    isRetry = (state.waitingForRetry === true && state.lastHistoryLength === histLen && state.lastTurnSig === sig);
  } else {
    isRetry = Boolean(state.waitingForRetry && state.lastTurnSig === sig);
  }

  state.lastHistoryLength = histLen;
  state.lastTurnSig = sig;
  state.waitingForRetry = true;
  return isRetry;
}
