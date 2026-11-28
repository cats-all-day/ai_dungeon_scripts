const modifier = (text) => {
  if (state.rearc) {
    return { text };
  }

  ensureConfigCardExists();

  const trackerIdx = getCardIndexByTitle(CONFIG.arcTrackerTitle, CONFIG.arcTrackerKey);
  const cards = getCardsList();
  let contextText = typeof text === "string" ? text : "";

  if (trackerIdx !== -1 && cards[trackerIdx] && typeof cards[trackerIdx].entry === "string") {
    const config = parseConfigCard();
    const parsed = parseChapters(cards[trackerIdx].entry, config.pacing);
    const chapters = parsed.chapters;

    if (chapters.length > 0) {
      state.memory = state.memory || {};
      const currentAN = state.memory.authorsNote || "";
      const cleanBase = stripNarrativePhase(currentAN);
      const isRetry = detectAndRecordRetry(contextText);

      // Sync with card's [>] marker so manual card edits take effect immediately
      let activeIdx = parsed.activeIndex;
      const manualChapterSwitch =
        typeof state.currentChapterIndex === "number" &&
        activeIdx !== state.currentChapterIndex &&
        !state.executedTransition;

      if (manualChapterSwitch) {
        state.currentChapterIndex = activeIdx;
        state.justTransitioned = false;
        state.transitionLock = false;
        state.continueTransitionCut = false;
        state.arcComplete = parsed.allDone;
      } else if (typeof state.currentChapterIndex !== "number") {
        state.currentChapterIndex = activeIdx;
      }

      if (parsed.allDone) {
        state.arcComplete = true;
      }

      const safeIdx = Math.min(activeIdx, chapters.length - 1);
      const parsedNote = parseCurrentNoteState(currentAN);
      const cardTarget = chapters[safeIdx].targetTurns;

      let targetTurns = cardTarget;
      if (parsedNote && typeof state.lastWrittenTarget === "number" && parsedNote.target !== state.lastWrittenTarget) {
        targetTurns = Math.max(1, parsedNote.target);
      }

      const noteTurn = parsedNote ? parsedNote.turn : 0;
      let currentTurn = noteTurn;
      let cardUpdated = false;

      if (!isRetry) {
        state.continueTransitionCut = false;

        if (!config.isTurnCounterActive) {
          if (!state.wasPaused && noteTurn > 0) {
            state.pausedTurn = noteTurn;
          }
          state.wasPaused = true;
        } else {
          if (state.wasPaused) {
            currentTurn = (typeof state.pausedTurn === "number" && state.pausedTurn > 0) ? state.pausedTurn : 1;
            state.wasPaused = false;
            state.pausedTurn = null;
          } else if (state.executedTransition) {
            state.executedTransition = false;
            state.transitionLock = false;

            if (activeIdx < chapters.length - 1) {
              activeIdx++;
              state.currentChapterIndex = activeIdx;
              state.justTransitioned = true;
              state.arcComplete = false;
              currentTurn = 0;
              targetTurns = chapters[activeIdx].targetTurns;

              safeUpdateCard(trackerIdx, CONFIG.arcTrackerKey, buildArcCardEntry(chapters, activeIdx), CONFIG.arcTrackerTitle);
              cardUpdated = true;
              state.message = `[Story Beat Management: Advanced to Chapter ${activeIdx + 1}: ${chapters[activeIdx].title}]`;
            } else {
              state.justTransitioned = false;
              state.arcComplete = true;
              activeIdx = chapters.length;
              state.currentChapterIndex = activeIdx;
              safeUpdateCard(trackerIdx, CONFIG.arcTrackerKey, buildArcCardEntry(chapters, activeIdx), CONFIG.arcTrackerTitle);
              cardUpdated = true;
              state.message = `[Story Beat Management: Arc complete (${chapters.length}/${chapters.length} chapters). Run /rearc for next arc.]`;
            }
          } else if (state.justTransitioned) {
            state.justTransitioned = false;
            state.transitionLock = false;
            if (typeof state.lastWrittenTurn === "number" && parsedNote && noteTurn !== state.lastWrittenTurn) {
              currentTurn = noteTurn;
            } else {
              currentTurn = 1;
            }
            targetTurns = cardTarget;
          } else if (manualChapterSwitch) {
            currentTurn = 1;
            targetTurns = cardTarget;
          } else if (!state.arcComplete) {
            if (typeof state.lastWrittenTurn === "number" && parsedNote && noteTurn !== state.lastWrittenTurn) {
              currentTurn = noteTurn;
            } else if (noteTurn >= targetTurns && !state.transitionLock) {
              // Handle Continue-action bypass when input.js was skipped at chapter boundary
              state.continueTransitionCut = true;
              if (activeIdx < chapters.length - 1) {
                activeIdx++;
                state.currentChapterIndex = activeIdx;
                state.justTransitioned = true;
                state.transitionLock = false;
                currentTurn = 0;
                targetTurns = chapters[activeIdx].targetTurns;

                safeUpdateCard(trackerIdx, CONFIG.arcTrackerKey, buildArcCardEntry(chapters, activeIdx), CONFIG.arcTrackerTitle);
                cardUpdated = true;
                state.message = `[Story Beat Management: Advanced to Chapter ${activeIdx + 1}: ${chapters[activeIdx].title}]`;
                contextText += buildTransitionDirective(activeIdx, chapters[activeIdx]);
              } else {
                state.justTransitioned = false;
                state.arcComplete = true;
                state.transitionLock = true;
                activeIdx = chapters.length;
                state.currentChapterIndex = activeIdx;
                safeUpdateCard(trackerIdx, CONFIG.arcTrackerKey, buildArcCardEntry(chapters, activeIdx), CONFIG.arcTrackerTitle);
                cardUpdated = true;
                state.message = `[Story Beat Management: Arc complete (${chapters.length}/${chapters.length} chapters). Run /rearc for next arc.]`;
                contextText += buildArcCompleteDirective();
              }
            } else {
              currentTurn = noteTurn + 1;
              if (currentTurn < targetTurns) {
                state.transitionLock = false;
              }
            }
          }
        }

        // Persist any newly rolled random turn counts so they stay fixed across turns and retries
        if (parsed.hasMissingTurnCount && !cardUpdated) {
          safeUpdateCard(trackerIdx, CONFIG.arcTrackerKey, buildArcCardEntry(chapters, activeIdx), CONFIG.arcTrackerTitle);
        }
      } else if (state.continueTransitionCut) {
        contextText += state.arcComplete
          ? buildArcCompleteDirective()
          : buildTransitionDirective(Math.min(activeIdx, chapters.length - 1), chapters[Math.min(activeIdx, chapters.length - 1)]);
      }

      if (config.isTurnCounterActive) {
        state.lastWrittenTurn = currentTurn;
        state.lastWrittenTarget = targetTurns;
      }

      const displayIdx = Math.min(activeIdx, chapters.length - 1);
      const targetCh = chapters[displayIdx];
      const nextDirective = buildNarrativeDirective(
        targetCh,
        displayIdx,
        chapters.length,
        currentTurn,
        targetTurns,
        config.isTurnCounterActive,
        Boolean(state.arcComplete)
      );
      const nextAN = buildAuthorsNoteText(
        cleanBase,
        targetCh,
        displayIdx,
        chapters.length,
        currentTurn,
        targetTurns,
        config.isTurnCounterActive,
        Boolean(state.arcComplete)
      );

      state.memory.authorsNote = nextAN;
      contextText = syncAuthorsNoteInContext(contextText, currentAN, nextAN, nextDirective);
    }
  }

  return { text: contextText };
};

modifier(text);
