# AI Usage Widget

AI Usage Widget is a small, always-on-top desktop app for keeping subscription quota balances visible while you work. It is built with Electron and has packaging targets for Windows and macOS.

The app currently includes connectors for ChatGPT / Codex, Claude, and Google Antigravity. Each connector adapts its provider data to a common quota display, so more services can be added without redesigning the widget.

## Features

- Floating, resizable window with a keep-on-top control.
- Automatic usage refresh every 30 seconds for connected providers.
- Separate quota windows and reset countdowns when the provider exposes them.
- Local provider sessions and usage snapshots; no central service or account is required.
- Windows NSIS installer and macOS DMG build targets.

Provider pages and quota formats can change. The app displays a read error when it cannot recognize the current page rather than estimating a balance.

## Provider connections

### ChatGPT / Codex

Choose **Connect account** in the ChatGPT / Codex card. The app opens ChatGPT's Usage page in an isolated Electron browser session. Sign in through that page if prompted. The connector reads quota text visible on the Usage page; it does not use an official personal-quota API.

### Claude

Choose **Connect account** in the Claude card and sign in in the provider window if prompted. The app reads quota indicators rendered on Claude's Settings > Usage page. The parser follows that page's current text and progress indicators and may need updates if Claude changes the page.

### Google Antigravity

The Antigravity connector runs `agy usage --json` locally. Install and sign in to the Antigravity CLI (`agy`) on the same computer first. The app checks the CLI automatically and reports when it is missing or returns data in an unrecognized format.

## Privacy and local data

- Web-based provider sign-ins are kept in separate Electron sessions for each provider, not imported from Chrome or another browser.
- Provider credentials and web session data stay in Electron's local user-data folder. Usage snapshots are stored in `usage-state.json` in that folder.
- The app does not collect conversation text or send usage data to a project server.
- Antigravity usage is read by invoking the local `agy` command.
- Removing the app does not necessarily remove its local session data; delete the app's Electron user-data folder if you also want to clear saved sessions and snapshots.

## Run from source

Requirements: Node.js 22.12 or later and npm.

```sh
npm install
npm start
```

On first use, connect each web provider from its card and sign in in the provider window. Connected providers refresh in the background every 30 seconds while the widget remains visible.

## Build installers

Build the Windows installer on Windows:

```sh
npm run dist:win
```

Build the macOS disk image on macOS:

```sh
npm run dist:mac
```

Build output is written to `dist/`, which is excluded from Git. The macOS app is not currently signed or notarized, so macOS may show an approval prompt when opening a locally built copy. Build artifacts are not committed; use the GitHub Releases page to distribute versioned installers when available.

## Add another provider

Add a connector in `src/providers/` and register it in `main.cjs`. A connector should provide a snapshot with a provider ID, account label, update time, status, and one or more quota windows. A quota window can include a remaining percentage, amount, unit, and reset time. Web connectors can read a provider page in an isolated session; command-line connectors can invoke a local provider CLI.

## Project status

This is an early personal project. The ChatGPT reader has been exercised against its Usage page. Claude and Antigravity support are implemented but should be verified with an eligible signed-in account and the current provider interfaces before relying on the figures. No mobile companion or remote connection is included yet.

## License

No license has been specified. Public visibility does not grant permission to reuse, modify, or distribute this code. Add a license if you want to grant those rights.
