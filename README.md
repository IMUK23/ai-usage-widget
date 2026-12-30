# AI Usage Widget

A small always-on-top desktop app for monitoring AI subscription usage. The first connector targets ChatGPT/Codex. The app is built with Electron so one JavaScript codebase can produce Windows and macOS builds.

## How ChatGPT connects

OpenAI does not document a public API for another app to fetch personal subscription quota. The widget therefore opens the official ChatGPT Usage page in its own isolated Chromium session, asks you to sign in once, then reads the quota text rendered by that page. It checks the page every 30 seconds while connected.

The app does not read your Chrome profile, ask for your password outside the provider, or collect conversation text. Each provider session uses an isolated Electron Chromium profile. Quota snapshots are stored locally in the app's user-data folder. A provider page change can break its DOM reader, so the UI reports an error rather than guessing a balance.

Connected Usage pages run in hidden background windows during normal use. The floating widget stays visible and checks connected providers every 30 seconds. A provider window appears only when you choose to connect or open its Usage page. This is near-real-time polling; provider quota displays may update with a delay.

## Claude and Antigravity

Claude connects through its Settings > Usage page in an isolated session, like ChatGPT. Sign in there once; the app then reads the visible session and weekly quota indicators.

Google Antigravity uses its documented `agy usage --json` command. The `agy` CLI must be installed and signed in on this computer. If it is missing or returns an unrecognized response, the widget reports that state and does not invent a percentage.

## Run locally

Requires Node.js and npm. From this folder:

```powershell
npm install
npm start
```

The app checks existing provider sessions on startup without opening visible account windows. If sign-in is needed, choose **Connect account** on that provider's card. After a quota reading arrives, its account window hides and the widget remains on top.

## Build installers

```powershell
npm run dist:win
```

Build the macOS disk image on a Mac:

```sh
npm run dist:mac
```

macOS app signing and notarization are not configured yet. The installer is for development distribution.

## Provider architecture

Each connector returns the same provider-neutral snapshot shape. New providers can be added as separate adapters without changing the widget UI.

```ts
type QuotaWindow = {
  id: string;
  label: string;
  remainingPercent?: number;
  remainingAmount?: number;
  amountUnit?: string;
  resetsAt?: string;
  resetCountdown?: string;
};

type ProviderSnapshot = {
  providerId: string;
  accountLabel: string;
  windows: QuotaWindow[];
  updatedAt: string;
  source: "official-api" | "embedded-session" | "local-cli";
  status: "connected" | "stale" | "needs-auth" | "unsupported" | "error";
  message?: string;
};
```

Connectors are in `src/providers/`. Mobile viewing can be added later as a read-only client paired with this desktop app; provider authentication stays on the computer.

## Current limits

- ChatGPT's displayed quota is available only if the app's isolated provider session is signed in.
- The reader follows the visible Usage page, not a documented personal quota API.
- The floating widget was launched on Windows and observed showing separate 5-hour and weekly balances with their independent reset countdowns. Background refresh runs every 30 seconds.
- Windows and macOS packaging are configured in source; the macOS installer still needs to be built on a Mac.
- Claude page parsing and Antigravity CLI parsing depend on the providers' current interfaces. Validate each against a signed-in account before relying on its reported quota.
