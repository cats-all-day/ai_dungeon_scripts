const modifier = (text) => {
  ensureConfigCardExists();

  if (state.rearc === true) {
    state.rearc = false;
    state.executedTransition = false;
    state.transitionLock = false;
    state.justTransitioned = true;
    state.continueTransitionCut = false;
    state.arcComplete = false;
    state.wasPaused = false;
    state.pausedTurn = null;
    state.currentChapterIndex = 0;
    state.lastActionCount = null;
    state.waitingForRetry = false;

    const config = parseConfigCard();
    const parsed = parseChapters(text, config.pacing);
    let chaptersToSave = parsed.chapters;

    if (!chaptersToSave || chaptersToSave.length < 3) {
      chaptersToSave = getFallbackChapters(config.pacing);
      state.message = "[Story Beat Management: Used fallback 5-chapter arc]";
    } else {
      state.message = `[Story Beat Management: Generated ${chaptersToSave.length} chapters. Active: ${chaptersToSave[0].title}]`;
    }

    const cardContent = buildArcCardEntry(chaptersToSave, 0);
    const existingTracker = getCardIndexByTitle(CONFIG.arcTrackerTitle, CONFIG.arcTrackerKey);

    if (existingTracker !== -1) {
      safeUpdateCard(existingTracker, CONFIG.arcTrackerKey, cardContent, CONFIG.arcTrackerTitle);
    } else {
      safeAddCard(CONFIG.arcTrackerKey, cardContent, CONFIG.arcTrackerTitle);
    }

    if (chaptersToSave[0]) {
      state.memory = state.memory || {};
      const cleanBase = stripNarrativePhase(state.memory.authorsNote || "");

      state.lastWrittenTurn = 1;
      state.lastWrittenTarget = chaptersToSave[0].targetTurns;
      state.memory.authorsNote = buildAuthorsNoteText(
        cleanBase,
        chaptersToSave[0],
        0,
        chaptersToSave.length,
        1,
        chaptersToSave[0].targetTurns,
        config.isTurnCounterActive,
        false
      );
    }

    if (typeof history !== "undefined" && Array.isArray(history) && history.length > 0) {
      const lastAction = history[history.length - 1];
      if (
        lastAction &&
        typeof lastAction.text === "string" &&
        (lastAction.text.includes("[SYSTEM META-TASK:") || lastAction.text.includes("/rearc"))
      ) {
        lastAction.text = "> [Story Arc Recalibrated]";
      }
    }

    const confirmationMessage =
      `\n\n[Story Beat Management: Arc Ready]\n` +
      `Active: CH1: ${chaptersToSave[0].title} (${chaptersToSave[0].targetTurns} turns)\n` +
      `Next: CH2: ${chaptersToSave[1].title} (${chaptersToSave[1].targetTurns} turns)\n` +
      `Edit 'Story Arc Tracker' or 'Story Arc Config' anytime, or run /rearc <focus> to regenerate.\n`;

    return { text: confirmationMessage };
  }

  return { text };
};

modifier(text);
