# Claude Mobile

An iOS app for running [Claude Code](https://docs.anthropic.com/en/docs/claude-code) sessions remotely from your phone. Connects to a self-hosted Node.js server over [Tailscale](https://tailscale.com) and gives you a full terminal interface backed by tmux.

There's also a built-in PWA so you can access your sessions from any browser on the same network.

## How it works

```
iOS App ──WebSocket──▶ Node.js Server ──PTY──▶ tmux ──▶ Claude CLI
                           │
Browser (PWA) ─────────────┘
```

The server manages tmux sessions and bridges terminal I/O over WebSocket. The app renders the terminal using xterm.js in a webview, with a native special-keys toolbar for mobile input (Esc, Tab, Ctrl, arrows, Page Up/Down).

When Claude is waiting for your input and the app is backgrounded, you get a push notification.

## Prerequisites

- **macOS** (server)
- **Node.js** 20.6+
- **tmux**
- **[Claude CLI](https://docs.anthropic.com/en/docs/claude-code)**
- **[Tailscale](https://tailscale.com)** on both your Mac and iPhone (or use localhost for local dev)
- **Xcode** (for iOS builds)

## Setup

```bash
git clone <repo-url>
cd claude-mobile
```

### Server

```bash
cd server
cp .env.example .env        # edit with your values
npm install
npm run build
npm start
```

The server auto-detects your Tailscale IP and Claude CLI path. See [server configuration](#server-configuration) for details.

To run as a background service on macOS:

```bash
./scripts/install-launchd.sh
```

### App

```bash
cd app
cp .env.example .env        # edit with your values
npm install
```

**Development (Expo Go or simulator):**

```bash
npm start
# Press 'i' for iOS simulator
```

**Device build (via EAS):**

```bash
npx eas build --platform ios --profile preview
```

On first launch, enter your server URL (e.g. `http://100.x.x.x:3100`) in settings and tap **Test Connection**.

## Configuration

### App (`app/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `EXPO_PUBLIC_DEFAULT_SERVER_URL` | Pre-filled server URL in settings | `http://localhost:3100` |
| `EAS_PROJECT_ID` | Your EAS project ID (for cloud builds) | - |
| `IOS_BUNDLE_IDENTIFIER` | iOS bundle identifier | `com.yourname.claude-mobile` |
| `EXPO_OWNER` | Expo account username | - |

### Server (`server/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `HOST` | Bind address. `auto` detects Tailscale IP. | `auto` |
| `PORT` | Server port | `3100` |
| `CLAUDE_PATH` | Path to Claude CLI. `auto` to detect. | `auto` |
| `TMUX_SOCKET_NAME` | tmux socket name for session isolation | `claude-mobile` |
| `MAX_SESSIONS` | Maximum concurrent sessions | `10` |
| `IDLE_TIMEOUT_MINUTES` | Session idle timeout | `480` |

The server also reads `config.json` if present. Env vars take priority over `config.json`, which takes priority over built-in defaults.

## Features

- **Full terminal** &mdash; xterm.js with scrollback, resize handling, and touch scroll
- **Multiple sessions** &mdash; each backed by a persistent tmux session that survives restarts
- **Directory picker** &mdash; browse your filesystem and start sessions in any directory
- **Special keys toolbar** &mdash; Esc, Tab, Ctrl modifier, arrow keys, Page Up/Down with haptic feedback
- **Idle detection** &mdash; notifies you when Claude is waiting for input (detects `>` prompt, `(y/n)`, etc.)
- **Auto-reconnect** &mdash; exponential backoff with heartbeat, reconnects when app returns to foreground
- **Keep awake** &mdash; screen stays on while the terminal is active
- **PWA** &mdash; access sessions from any browser at `http://<server>:3100`

## Project structure

```
claude-mobile/
├── app/                          # Expo / React Native iOS app
│   ├── app/                      # Screens (Expo Router file-based routing)
│   │   ├── settings.tsx          # Server URL configuration
│   │   └── (main)/
│   │       ├── sessions.tsx      # Session list
│   │       ├── new-session.tsx   # Directory picker → create session
│   │       └── terminal/[id].tsx # Terminal screen
│   ├── components/
│   │   ├── dom/terminal-view.tsx # xterm.js in webview (DOM component)
│   │   └── special-keys-bar.tsx  # Mobile keyboard toolbar
│   ├── hooks/                    # useServerUrl, useHealthCheck, etc.
│   ├── contexts/                 # Notifications provider
│   └── lib/api.ts                # HTTP/WS API client
│
├── server/                       # Node.js backend
│   ├── src/
│   │   ├── server.ts             # Express + WebSocket setup
│   │   ├── config.ts             # Config loading (defaults → file → env)
│   │   ├── routes/               # /api/health, /api/sessions, /api/directories
│   │   └── services/
│   │       ├── tmux-manager.ts   # tmux CLI wrapper
│   │       ├── session-store.ts  # Session metadata + persistence
│   │       ├── pty-bridge.ts     # WebSocket ↔ PTY bridging
│   │       └── idle-detector.ts  # Prompt pattern detection
│   ├── web/                      # PWA (xterm.js + vanilla JS)
│   ├── scripts/
│   │   ├── install-launchd.sh    # macOS LaunchAgent installer
│   │   └── vendor-xterm.js       # Vendor xterm.js for PWA
│   └── config.json               # Optional config file
│
└── .github/workflows/
    └── eas-build.yml             # CI: EAS cloud builds on push to main
```

## API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Server status, tmux/claude availability |
| `/api/sessions` | GET | List all sessions |
| `/api/sessions` | POST | Create session (body: `{ workingDirectory }`) |
| `/api/sessions/:id` | GET | Get session details |
| `/api/sessions/:id` | DELETE | Kill session |
| `/api/directories` | GET | List directories (`?path=...`) |
| `/api/directories` | POST | Create directory (body: `{ parent, name }`) |
| `/api/sessions/:id/terminal` | WS | Bidirectional terminal I/O |

## License

MIT
