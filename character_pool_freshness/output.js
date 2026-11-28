const modifier = (text) => {
  ensurePoolCardExists();

  const safeText = typeof text === "string" ? text : "";
  const ps = ensureFreshnessState();
  if (ps.currentTurn === 0) {
    ps.currentTurn = 1;
  }

  const config = parsePoolCard();
  const profiles = resolveCharacterProfiles(config.roster);
  syncPoolCharacters(ps, profiles);

  if (!ps.outputProcessed) {
    ps.outputProcessed = true;

    const prevSpotlight = ps.activeSpotlight;
    const matched = scanTextForCharacters(safeText, profiles);
    if (matched.length > 0) {
      recordAppearances(ps, matched);
    }

    if (ps.activeSpotlight && ps.activeSpotlight === prevSpotlight) {
      ps.spotlightTurnsRemaining -= 1;
      if (ps.spotlightTurnsRemaining <= 0) {
        const expiredChar = ps.characters[ps.activeSpotlight];
        if (expiredChar) {
          expiredChar.lastSeenTurn = ps.currentTurn;
        }
        ps.activeSpotlight = null;
        ps.spotlightTurnsRemaining = 0;
      }
    }

    ps.lastOutputSig = makeTextSignature(safeText);

    state.memory = state.memory || {};
    const prevAN = state.memory.authorsNote || "";
    const cleanBase = stripSpotlightDirective(prevAN);
    const activeProfile = findProfileByKey(profiles, ps.activeSpotlight);
    const directive = activeProfile ? buildSpotlightDirective(activeProfile) : "";
    state.memory.authorsNote = buildAuthorsNoteWithSpotlight(cleanBase, directive);
  }

  return { text };
};

modifier(text);
