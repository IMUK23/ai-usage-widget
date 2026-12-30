class ChatGPTConnector {
  constructor() {
    this.id = "openai-chatgpt";
  }

  parsePage({ url, text }) {
    const lines = String(text || "").replace(/\u00a0/g, " ").split(/\n+/).map((line) => line.trim()).filter(Boolean);
    const loginRoute = /\/auth\/login|\/login(?:\?|$)/i.test(url || "");
    if (loginRoute) {
      return this.snapshot("needs-auth", [], "Sign in to ChatGPT in the window that opened. Usage is read after sign-in.");
    }

    const indices = lines
      .map((line, index) => /\b\d{1,3}(?:\.\d+)?%\s*(?:remaining|left)\b/i.test(line) ? index : -1)
      .filter((index) => index >= 0);
    if (!indices.length) return null;

    const windows = indices.map((index, position) => {
      const remaining = lines[index].match(/(\d{1,3}(?:\.\d+)?)%\s*(?:remaining|left)/i);
      const windowStart = position === 0 ? 0 : indices[position - 1] + 1;
      const resetLine = lines.slice(windowStart, index).reverse().find((line) => /\bresets?\s+in\b/i.test(line));
      const label = lines.slice(Math.max(0, index - 5), index)
        .reverse()
        .find((line) => /limit|allowance|quota|usage/i.test(line)) || `Usage limit ${position + 1}`;
      const resetCountdown = resetLine?.match(/\bresets?\s+in\s+(.+)$/i)?.[1];
      return {
        id: `chatgpt-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        label,
        remainingPercent: Number(remaining[1]),
        resetCountdown
      };
    });
    return this.snapshot("connected", windows, "Read from the signed-in ChatGPT Usage page.");
  }

  snapshot(status, windows, message) {
    return {
      providerId: this.id,
      accountLabel: "ChatGPT / Codex",
      windows,
      updatedAt: new Date().toISOString(),
      source: "embedded-session",
      status,
      message
    };
  }
}

module.exports = { ChatGPTConnector };
