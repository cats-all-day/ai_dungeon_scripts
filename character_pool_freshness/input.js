const modifier = (text) => {
  ensurePoolCardExists();

  const safeText = typeof text === "string" ? text : "";
  if (safeText.trim()) {
    const ps = ensureFreshnessState();
    ps.pendingInput = safeText;
  }

  return { text };
};

modifier(text);
