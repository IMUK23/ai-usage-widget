class ClaudeConnector {
  constructor() {
    this.id = "claude";
    this.name = "Claude";
    this.usageUrl = "https://claude.ai/settings/usage";
    this.source = "embedded-session";
  }

  parsePage({ url, text, bars = [] }) {
    if (/\/login|\/auth\//i.test(url || "")) {
      return this.snapshot("needs-auth", [], "Sign in to Claude in its account window.");
    }

    const lines = String(text || "").replace(/\u00a0/g, " ").split(/\n+/).map((line) => line.trim()).filter(Boolean);
    const rows = [];
    const percentPattern = /(\d{1,3}(?:\.\d+)?)%\s*(left|remaining|used|consumed)\b|\b(used|consumed)\s*(\d{1,3}(?:\.\d+)?)%/i;

    lines.forEach((line, index) => {
      const match = line.match(percentPattern);
      if (!match) return;
      const used = /used|consumed/i.test(match[2] || match[3] || "");
      const percent = Number(match[1] || match[4]);
      const start = rows.length ? rows[rows.length - 1].lineIndex + 1 : Math.max(0, index - 8);
      const label = lines.slice(start, index).reverse().find((candidate) => /session|weekly|limit|usage|sonnet|opus|all models/i.test(candidate)) || `Usage limit ${rows.length + 1}`;
      const resetLine = lines.slice(start, index).reverse().find((candidate) => /\bresets?\b/i.test(candidate));
      rows.push({
        lineIndex: index,
        quota: {
          id: `claude-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          label,
          remainingPercent: Math.max(0, Math.min(100, used ? 100 - percent : percent)),
          resetCountdown: this.resetText(resetLine)
        }
      });
    });

    if (!rows.length) {
      for (const bar of bars) {
        const raw = Number(bar.value);
        if (!Number.isFinite(raw)) continue;
        const used = /used|consumed/i.test(`${bar.label || ""} ${bar.valueText || ""}`);
        const label = bar.label || `Usage limit ${rows.length + 1}`;
        rows.push({ quota: {
          id: `claude-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          label,
          remainingPercent: Math.max(0, Math.min(100, used ? 100 - raw : raw)),
          resetCountdown: undefined
        } });
      }
    }

    if (!rows.length) return null;
    return this.snapshot("connected", rows.map((row) => row.quota), "Read from Claude Settings > Usage.");
  }

  resetText(line) {
    if (!line) return undefined;
    const match = line.match(/\bresets?\s+(?:in\s+)?(.+)$/i);
    return match?.[1];
  }

  snapshot(status, windows, message) {
    return {
      providerId: this.id,
      accountLabel: this.name,
      windows,
      updatedAt: new Date().toISOString(),
      source: this.source,
      status,
      message
    };
  }
}

module.exports = { ClaudeConnector };
