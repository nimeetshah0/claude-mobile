#!/bin/bash
# Install Claude Mobile as a macOS LaunchAgent
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SERVER_DIR="$(dirname "$SCRIPT_DIR")"
PLIST_NAME="com.claude-mobile.server"
PLIST_SRC="$SERVER_DIR/launchd/$PLIST_NAME.plist"
PLIST_DST="$HOME/Library/LaunchAgents/$PLIST_NAME.plist"

# Unload existing if present
if launchctl list | grep -q "$PLIST_NAME" 2>/dev/null; then
  echo "Unloading existing LaunchAgent..."
  launchctl unload "$PLIST_DST" 2>/dev/null || true
fi

# Generate plist with correct paths
NODE_PATH=$(which node)
WORKING_DIR="$SERVER_DIR"

cat > "$PLIST_DST" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$PLIST_NAME</string>
    <key>ProgramArguments</key>
    <array>
        <string>$NODE_PATH</string>
        <string>--env-file=$WORKING_DIR/.env</string>
        <string>$WORKING_DIR/dist/index.js</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$WORKING_DIR</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <dict>
        <key>SuccessfulExit</key>
        <false/>
    </dict>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$HOME/.asdf/shims:$HOME/.nvm/versions/node/$(node -v)/bin</string>
        <key>HOME</key>
        <string>$HOME</string>
    </dict>
    <key>StandardOutPath</key>
    <string>$WORKING_DIR/data/launchd-stdout.log</string>
    <key>StandardErrorPath</key>
    <string>$WORKING_DIR/data/launchd-stderr.log</string>
</dict>
</plist>
EOF

echo "Installing LaunchAgent..."
launchctl load "$PLIST_DST"

echo "Done! Claude Mobile server will start on login."
echo "Check status: launchctl list | grep claude-mobile"
echo "View logs: tail -f $WORKING_DIR/data/server.log"
