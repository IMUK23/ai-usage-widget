const { execFile } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

class AntigravityConnector {
  constructor() {
    this.id = "antigravity";
    this.name = "Google Antigravity";
  }

  async readUsage() {
    return new Promise((resolve) => {
      const candidates = process.platform === "win32"
        ? [path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "agy", "bin", "agy.exe"), path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "agy", "bin", "agy.cmd"), "agy.exe", "agy.cmd"]
        : [path.join(os.homedir(), ".local", "bin", "agy"), "agy"];
      const command = candidates.find((candidate) => path.isAbsolute(candidate) && fs.existsSync(candidate)) || candidates[candidates.length - 1];
      execFile(command, ["usage", "--json"], {
        windowsHide: true,
        timeout: 12000,
        maxBuffer: 2 * 1024 * 1024,
        shell: process.platform === "win32" && /\.cmd$/i.test(command)
      }, (error, stdout, stderr) => {
        if (error) {
          const missing = error.code === "ENOENT" || /not found|not recognized/i.test(String(stderr));
          resolve(this.snapshot(missing ? "unsupported" : "error", [], missing
            ? "Antigravity CLI (agy) was not found. Install/sign in to the CLI to connect its quota."
            : `Antigravity usage check failed: ${String(stderr || error.message).trim()}`));
          return;
        }

        try {
          const data = JSON.parse(String(stdout).trim());
          const windows = this.extractWindows(data);
          resolve(windows.length
            ? this.snapshot("connected", windows, "Read from the official agy usage command.")
            : this.snapshot("error", [], "Antigravity returned usage data in an unknown format."));
        } catch {
          resolve(this.snapshot("error", [], "Antigravity did not return valid JSON usage data."));
        }
      });
    });
  }

  extractWindows(data) {
    const found = [];
    const visited = new Set();
    const visit = (value, inheritedLabel = "") => {
      if (!value || typeof value !== "object" || visited.has(value)) return;
      visited.add(value);
      if (Array.isArray(value)) {
        value.forEach((item) => visit(item, inheritedLabel));
        return;
      }

      const normalizedKeys = Object.fromEntries(Object.entries(value).map(([key, entry]) => [key.toLowerCase().replace(/[^a-z0-9]/g, ""), entry]));
      const label = this.firstString(normalizedKeys, ["modelgroup", "group", "name", "label", "model"]) || inheritedLabel;
      const remaining = this.firstNumber(normalizedKeys, ["remainingpercent", "remainingpercentage", "percentremaining", "usagepercentremaining"]);
      const remainingFraction = this.firstNumber(normalizedKeys, ["remainingfraction", "fractionremaining"]);
      const used = this.firstNumber(normalizedKeys, ["usedpercent", "usedpercentage", "percentused", "usagepercent"]);
      const limit = this.firstNumber(normalizedKeys, ["limit", "total", "maximum", "max"]);
      const amount = this.firstNumber(normalizedKeys, ["remaining", "remainingamount", "left"]);
      let percent = remaining;
      if (percent === undefined && remainingFraction !== undefined) percent = remainingFraction <= 1 ? remainingFraction * 100 : remainingFraction;
      if (percent === undefined && used !== undefined) percent = 100 - used;
      if (percent === undefined && amount !== undefined && limit > 0) percent = amount / limit * 100;
      if (percent !== undefined && Number.isFinite(percent)) {
        const reset = this.firstString(normalizedKeys, ["resetcountdown", "resetsin", "resetat", "resetsat", "resettime"]);
        found.push({
          id: `antigravity-${label || found.length + 1}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          label: label || `Model quota ${found.length + 1}`,
          remainingPercent: Math.max(0, Math.min(100, percent)),
          resetCountdown: this.formatReset(reset)
        });
      }

      Object.entries(value).forEach(([key, entry]) => visit(entry, /group|model|quota|limit/i.test(key) ? key : label));
    };

    visit(data);
    return found;
  }

  firstString(object, keys) {
    for (const key of keys) if (typeof object[key] === "string" && object[key].trim()) return object[key].trim();
    return undefined;
  }

  firstNumber(object, keys) {
    for (const key of keys) {
      const value = object[key];
      if (typeof value === "number" && Number.isFinite(value)) return value;
      if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
    }
    return undefined;
  }

  formatReset(value) {
    if (!value) return undefined;
    const text = String(value).trim();
    if (/\b(?:in|h|m|d|hour|minute|day)\b/i.test(text) && !/^\d{4}-/.test(text)) return text.replace(/^in\s+/i, "");
    const date = Date.parse(text);
    if (!Number.isFinite(date)) return text;
    const minutes = Math.max(0, Math.round((date - Date.now()) / 60000));
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return hours >= 24 ? `${Math.floor(hours / 24)}d ${hours % 24}h` : `${hours}h ${rest}m`;
  }

  snapshot(status, windows, message) {
    return {
      providerId: this.id,
      accountLabel: this.name,
      windows,
      updatedAt: new Date().toISOString(),
      source: "agy-cli",
      status,
      message
    };
  }
}

module.exports = { AntigravityConnector };
