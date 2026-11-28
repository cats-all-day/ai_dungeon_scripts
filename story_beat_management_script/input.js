const modifier = (text) => {
  ensureConfigCardExists();

  const safeText = typeof text === "string" ? text : "";
  const trackerIdx = getCardIndexByTitle(CONFIG.arcTrackerTitle, CONFIG.arcTrackerKey);
  const needsInitialSeed = (trackerIdx === -1);

  const rearcMatch = /[\/|\\]rearc\b(?:[ \t]+["“]?([^\n\r"”]*))?/i.exec(safeText);

  if (rearcMatch || needsInitialSeed) {
    state.rearc = true;
    state.executedTransition = false;
    state.transitionLock = false;
    state.justTransitioned = false;
    state.continueTransitionCut = false;
    state.arcComplete = false;
    state.currentChapterIndex = 0;

    state.memory = state.memory || {};
    state.memory.authorsNote = stripNarrativePhase(state.memory.authorsNote || "");

    const playerGuidance = rearcMatch && rearcMatch[1] ? rearcMatch[1].replace(/["'”]/g, "").trim() : "";
    const focusDirective = playerGuidance.length > 0 ? ` Focus on: "${playerGuidance}".` : "";

    state.message = "[Story Beat Management: Generating 5-chapter story arc...]";

    return {
      text: `[SYSTEM META-TASK: Propose exactly 5 high-level upcoming story chapters based on current context.${focusDirective}\n` +
            `Output ONLY the 5 lines below. DO NOT write turn counts, commentary, or story prose.\n` +
            `CH1: <Short Title> | <Scope, atmosphere & focal details>\n` +
            `CH2: <Short Title> | <Scope, atmosphere & focal details>\n` +
            `CH3: <Short Title> | <Scope, atmosphere & focal details>\n` +
            `CH4: <Short Title> | <Scope, atmosphere & focal details>\n` +
            `CH5: <Short Title> | <Scope, atmosphere & focal details>]`
    };
  }

  const cards = getCardsList();
  if (trackerIdx !== -1 && cards[trackerIdx] && typeof cards[trackerIdx].entry === "string" && !state.arcComplete) {
    const config = parseConfigCard();
    if (config.isTurnCounterActive) {
      state.memory = state.memory || {};
      const parsedNote = parseCurrentNoteState(state.memory.authorsNote || "");

      if (parsedNote && parsedNote.turn >= parsedNote.target && !state.transitionLock) {
        const parsed = parseChapters(cards[trackerIdx].entry, config.pacing);
        if (parsed.allDone || parsed.chapters.length === 0) {
          return { text };
        }

        state.executedTransition = true;
        state.transitionLock = true;

        const nextIdx = parsed.activeIndex + 1;
        const nextCh = parsed.chapters[nextIdx];

        return {
          text: nextCh ? buildTransitionDirective(nextIdx, nextCh) : buildArcCompleteDirective()
        };
      }
    }
  }

  return { text };
};

modifier(text);
