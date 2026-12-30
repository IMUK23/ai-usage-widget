const providersRoot = document.querySelector("#providers");
const lastChecked = document.querySelector("#last-checked");
const pinButton = document.querySelector("#pin");
const definitions = [
  { id: "openai-chatgpt", name: "ChatGPT / Codex", mark: "C", detail: "OpenAI account usage" },
  { id: "claude", name: "Claude", mark: "A", detail: "Claude account usage" },
  { id: "antigravity", name: "Google Antigravity", mark: "G", detail: "Model quota groups" }
];
let pinned = true;
let providerState = {};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeQuota(quota) {
  const card = element("article", "quota-card");
  const top = element("div", "quota-top");
  top.append(element("div", "quota-label", quota.label || "Usage limit"));
  const percent = Number(quota.remainingPercent);
  top.append(element("strong", "quota-value", Number.isFinite(percent) ? `${Math.round(percent)}% left` : "Usage available"));
  const track = element("div", "track");
  const fill = element("div", "fill");
  fill.style.width = `${Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0))}%`;
  if (percent < 20) fill.classList.add("low");
  track.append(fill);
  card.append(top, track);
  if (quota.resetCountdown) card.append(element("div", "reset", `Resets in ${quota.resetCountdown}`));
  else card.append(element("div", "reset", "Reset time not shown"));
  return card;
}

function providerCard(definition, entry) {
  const snapshot = entry?.snapshot;
  const card = element("article", `provider-card provider-${definition.id}`);
  const header = element("div", "provider-header");
  const icon = element("div", "provider-icon", definition.mark);
  const heading = element("div", "provider-heading");
  heading.append(element("h2", "", definition.name));
  const statusText = snapshot?.status === "connected"
    ? definition.id === "antigravity" ? "Using saved agy sign-in · auto-updating" : "Connected · auto-updating"
    : snapshot?.status === "needs-auth" ? "Sign-in needed"
      : snapshot?.status === "unsupported" ? "CLI not found"
        : snapshot?.status === "error" ? "Could not read usage" : "Not connected";
  heading.append(element("div", `status ${snapshot?.status === "connected" ? "good" : ""}`, statusText));
  const actions = element("div", "provider-actions");
  const check = element("button", "icon-button check-button", "↻");
  check.title = `Refresh ${definition.name}`;
  check.setAttribute("aria-label", `Refresh ${definition.name}`);
  check.addEventListener("click", async () => {
    check.disabled = true;
    check.textContent = "…";
    await window.usageWidget.checkProvider(definition.id);
    setTimeout(() => { check.disabled = false; check.textContent = "↻"; }, 700);
  });
  actions.append(check);
  header.append(icon, heading, actions);
  card.append(header);

  if (snapshot?.windows?.length) {
    const quotas = element("div", "quota-list");
    snapshot.windows.forEach((quota) => quotas.append(makeQuota(quota)));
    card.append(quotas);
  } else {
    const body = element("div", "provider-message");
    const message = snapshot?.message || (definition.id === "antigravity"
      ? "Connect the Antigravity CLI to read its account quota."
      : `Connect ${definition.name} once to read its Usage page.`);
    body.append(element("p", "", message));
    if (snapshot?.status === "error" || snapshot?.status === "unsupported") body.classList.add("warning");
    const connect = element("button", "primary", definition.id === "antigravity"
      ? snapshot?.status === "unsupported" ? "Install Antigravity CLI" : "Check CLI"
      : snapshot?.status === "needs-auth" ? "Sign in" : "Connect account");
    connect.addEventListener("click", () => snapshot?.status === "unsupported"
      ? window.usageWidget.openProviderPage(definition.id)
      : window.usageWidget.connectProvider(definition.id));
    body.append(connect);
    card.append(body);
  }
  const open = element("button", "text-button", definition.id === "antigravity" ? "Antigravity website ↗" : "Open Usage page ↗");
  open.addEventListener("click", () => window.usageWidget.openProviderPage(definition.id));
  const footer = element("div", "provider-footer");
  footer.append(element("span", "", definition.detail), open);
  card.append(footer);
  return card;
}

function render(providers) {
  providerState = providers || {};
  providersRoot.replaceChildren();
  definitions.forEach((definition) => providersRoot.append(providerCard(definition, providerState[definition.id])));
  const times = definitions.map(({ id }) => providerState[id]?.snapshot?.updatedAt).filter(Boolean).map((date) => new Date(date).getTime()).filter(Number.isFinite);
  lastChecked.textContent = times.length ? `Last checked ${new Date(Math.max(...times)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "No usage data yet";
}

document.querySelector("#minimize").addEventListener("click", () => window.usageWidget.minimize());
document.querySelector("#close").addEventListener("click", () => window.usageWidget.close());
pinButton.addEventListener("click", () => {
  pinned = !pinned;
  pinButton.classList.toggle("active", pinned);
  window.usageWidget.setAlwaysOnTop(pinned);
});
window.usageWidget.onProvidersState(render);
window.usageWidget.getState().then((value) => render(value.providers));
