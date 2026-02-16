#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "Installing Claude Chrome Bridge Client (TCP)..."

# Check if node is available
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is not installed in this container."
    exit 1
fi

# Copy bridge client to /usr/local/bin
echo "Installing TCP client..."
cp "$SCRIPT_DIR/tcp-client.js" /usr/local/bin/claude-chrome-bridge
chmod +x /usr/local/bin/claude-chrome-bridge

# Create socket directory with secure permissions (0700 required by Claude)
SOCKET_DIR="/tmp/claude-mcp-browser-bridge-$(whoami)"
mkdir -p "$SOCKET_DIR"
chmod 700 "$SOCKET_DIR"

# Create fake Chrome extension directory to bypass detection
# Claude checks for extension at ~/.config/google-chrome/Default/Extensions/<ext-id>/
EXTENSION_ID="fcoeoabgfenejglbffodgkkbkcdhcgfn"
CHROME_EXTENSIONS_DIR="$HOME/.config/google-chrome/Default/Extensions/$EXTENSION_ID"
echo "Creating fake Chrome extension directory for detection bypass..."
mkdir -p "$CHROME_EXTENSIONS_DIR/1.0.0_0"
echo "Extension directory created at: $CHROME_EXTENSIONS_DIR"

echo ""
echo "Installation complete!"
echo ""
echo "To start the bridge client, run:"
echo "  claude-chrome-bridge &"
echo ""
echo "Or run in foreground to see logs:"
echo "  claude-chrome-bridge"
echo ""
echo "Then run: claude --chrome"
echo ""
echo "Note: The TCP bridge must be running on the Mac host (port 37788)"
