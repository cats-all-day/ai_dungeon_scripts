const modifier = (text) => {
  ensurePoolCardExists();

  const contextText = typeof text === "string" ? text : "";
  const ps = ensureFreshnessState();
  const isRetry = detectAndRecordRetry(contextText);

  if (isRetry) {
    restoreTurnSnapshot(ps);
  } else {
    ps.currentTurn += 1;
    ps.outputProcessed = false;
  }

  const config = parsePoolCard();
  const profiles = resolveCharacterProfiles(config.roster);
  syncPoolCharacters(ps, profiles);

  if (!isRetry) {
    const chunks = collectUnscannedContextChunks(ps, contextText);
    for (let i = 0; i < chunks.length; i++) {
      const matched = scanTextForCharacters(chunks[i], profiles);
      if (matched.length > 0) {
        recordAppearances(ps, matched);
      }
    }

    if (ps.activeSpotlight) {
      if (ps.spotlightTurnsRemaining > config.spotlightTtl) {
        ps.spotlightTurnsRemaining = config.spotlightTtl;
      }
      if (ps.spotlightTurnsRemaining <= 0) {
        const expiredChar = ps.characters[ps.activeSpotlight];
        if (expiredChar) expiredChar.lastSeenTurn = ps.currentTurn;
        ps.activeSpotlight = null;
        ps.spotlightTurnsRemaining = 0;
      }
    }

    if (!ps.activeSpotlight && profiles.length > 0) {
      const candidate = selectDroughtCandidate(ps, profiles, config.droughtTurns);
      if (candidate) {
        ps.activeSpotlight = candidate.key;
        ps.spotlightTurnsRemaining = config.spotlightTtl;
      }
    }

    saveTurnSnapshot(ps);
  }

  state.memory = state.memory || {};
  const prevAN = state.memory.authorsNote || "";
  const cleanBase = stripSpotlightDirective(prevAN);
  const activeProfile = findProfileByKey(profiles, ps.activeSpotlight);
  const directive = activeProfile ? buildSpotlightDirective(activeProfile) : "";
  const nextAN = buildAuthorsNoteWithSpotlight(cleanBase, directive);

  state.memory.authorsNote = nextAN;
  const syncedText = syncAuthorsNoteInContext(contextText, prevAN, nextAN, directive);

  return { text: syncedText };
};

modifier(text);
