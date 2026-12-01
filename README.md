# Central Hub

A custom, lightweight macOS Command Center for **Google Workspace** — combining a custom-built **Gmail** and **Google Calendar** interface with an embedded **Google Chat** pane in a resizable, customizable multi-column layout.

## Features

- **Customizable Multi-Column Command Center:** View Gmail, Google Calendar, and Google Chat side-by-side, drag column dividers to resize, reorder columns in Settings, toggle individual panes, or focus any single pane (`⌘1` Mail, `⌘2` Calendar, `⌘3` Chat, `⌘0` All 3).
- **Custom Gmail UI:** Fast filter chips (Inbox, Unread, Starred, Sent), live search, hover actions (Archive, Star, Mark Read/Unread, Trash), sanitized full thread reader, inline quick reply (`⌘↵`), and compose modal (`C`).
- **Custom Google Calendar UI:** Day timeline with live red current-time indicator & overlap layout, 3-Day view, 7-Day Agenda, calendar layer toggles, one-click **Join Google Meet**, RSVP buttons, and quick-add event modal.
- **Hybrid Google Chat Pane:** Embedded live Google Chat (`https://chat.google.com`) with persistent sign-in session (`persist:google-chat`), plus a Demo preview toggle.
- **Command Palette (`⌘K`):** Search across emails, events, and quick actions.
- **Demo Mode + Live Google OAuth 2.0:** Try the full interface immediately with realistic sample data, then connect your live Google Workspace account in **Settings → Google Workspace** (tokens encrypted via macOS Keychain).

## Quick Start (macOS)

```bash
npm install
# If npm blocks postinstall scripts (npm 12+ allowScripts policy), run:
node node_modules/electron/install.js && node node_modules/esbuild/install.js

npm start
```

### Build a standalone macOS `.app` / `.dmg`

```bash
npm run package:mac
```

The packaged app will be created in `release/`.

## Connecting Live Google Workspace (Gmail & Calendar)

1. Open [Google Cloud Console](https://console.cloud.google.com/apis/credentials) and enable **Gmail API** and **Google Calendar API**.
2. Configure the **OAuth consent screen** (choose **Internal** for your Workspace org, or add yourself as a Test User).
3. Create an **OAuth client ID** of type **Desktop app** and download the JSON file.
4. In Central Hub, open **Settings (`⌘,`) → Google Workspace**, click **Import JSON**, and click **Sign in with Google**.

*(Google Chat works immediately in the Live Chat pane via your normal Google login — no API setup required.)*
