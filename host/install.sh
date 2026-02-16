#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PLIST_NAME="com.user.claude-chrome-bridge.plist"
PLIST_SRC="$SCRIPT_DIR/$PLIST_NAME"
PLIST_DST="$HOME/Library/LaunchAgents/$PLIST_NAME"

echo "Installing Claude Chrome Bridge..."

# Check if node is available
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is not installed. Please install it first."
    exit 1
fi

# Check if native host exists
if [ ! -f "/Applications/Claude.app/Contents/Helpers/chrome-native-host" ]; then
    echo "Error: Claude.app native host not found."
    echo "Please ensure Claude.app is installed in /Applications."
    exit 1
fi

# Create LaunchAgents directory if it doesn't exist
mkdir -p "$HOME/Library/LaunchAgents"

# Unload existing service if running
if launchctl list | grep -q "com.user.claude-chrome-bridge"; then
    echo "Stopping existing service..."
    launchctl unload "$PLIST_DST" 2>/dev/null || true
fi

# Copy plist
echo "Installing launchd service..."
cp "$PLIST_SRC" "$PLIST_DST"

# Load the service
echo "Starting service..."
launchctl load "$PLIST_DST"

# Verify it's running
sleep 1
if launchctl list | grep -q "com.user.claude-chrome-bridge"; then
    echo "Service installed and running!"
    echo ""
    echo "To check status: launchctl list | grep claude-chrome"
    echo "To view logs: tail -f /tmp/claude-chrome-bridge.log"
    echo "Socket path: /tmp/claude-chrome-bridge.sock"
else
    echo "Warning: Service may not have started correctly."
    echo "Check logs at /tmp/claude-chrome-bridge.log"
fi
