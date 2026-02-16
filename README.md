# Docker-to-Host Chrome Bridge for Claude Code

This bridge enables Claude Code running inside Docker to communicate with Chrome on the Mac host via Chrome's Native Messaging API.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│ Mac Host                                                            │
│  ┌──────────────┐    Native     ┌──────────────┐    ┌────────────┐ │
│  │ Bridge       │◄──Messaging──►│ Chrome       │◄──►│ Chrome     │ │
│  │ Server       │    Host       │ Extension    │    │ Browser    │ │
│  │ (Node.js)    │               │              │    │            │ │
│  └──────┬───────┘               └──────────────┘    └────────────┘ │
│         │ Unix Socket                                               │
│         │ /tmp/claude-chrome-bridge.sock                            │
└─────────┼───────────────────────────────────────────────────────────┘
          │ (mounted into Docker)
┌─────────┼───────────────────────────────────────────────────────────┐
│ Docker  │                                                           │
│  ┌──────▼───────┐               ┌──────────────┐                   │
│  │ Bridge       │◄─────────────►│ Claude Code  │                   │
│  │ Client       │  stdin/stdout │ CLI          │                   │
│  └──────────────┘               └──────────────┘                   │
└─────────────────────────────────────────────────────────────────────┘
```

## Prerequisites

- **Mac Host**: Node.js installed, Claude.app installed in /Applications
- **Docker**: Node.js available in the container

## Installation

### Step 1: Install Host Bridge (on Mac)

```bash
cd ~/chrome-bridge/host
chmod +x install.sh
./install.sh
```

This installs a launchd daemon that:
- Runs automatically on login
- Listens on `/tmp/claude-chrome-bridge.sock`
- Spawns the native Chrome host when clients connect

### Step 2: Verify Host Bridge

```bash
# Check service is running
launchctl list | grep claude-chrome

# Check socket exists
ls -la /tmp/claude-chrome-bridge.sock

# View logs
tail -f /tmp/claude-chrome-bridge.log
```

### Step 3: Install Docker Client (inside Docker)

```bash
cd /path/to/chrome-bridge/docker
chmod +x install.sh
./install.sh
```

## Running Docker with Chrome Bridge

Mount the socket when starting Docker:

```bash
docker run -it \
  -v /tmp/claude-chrome-bridge.sock:/tmp/claude-chrome-bridge.sock \
  your-claude-image \
  claude --chrome
```

## Testing

1. Start Claude Code in Docker with the socket mounted
2. Run the `/chrome` command - should show "connected"
3. Ask Claude to "open google.com and tell me the page title"

## Troubleshooting

### Socket not found
- Verify the host bridge is running: `launchctl list | grep claude-chrome`
- Check logs: `tail /tmp/claude-chrome-bridge.log`
- Restart the service: `launchctl unload ~/Library/LaunchAgents/com.user.claude-chrome-bridge.plist && launchctl load ~/Library/LaunchAgents/com.user.claude-chrome-bridge.plist`

### Permission denied on socket
- The socket is created with 0777 permissions
- Ensure Docker has access to /tmp

### Native host not spawning
- Verify Claude.app is installed: `ls /Applications/Claude.app/Contents/Helpers/chrome-native-host`
- Check logs for spawn errors

## Uninstalling

### Mac Host
```bash
launchctl unload ~/Library/LaunchAgents/com.user.claude-chrome-bridge.plist
rm ~/Library/LaunchAgents/com.user.claude-chrome-bridge.plist
rm /tmp/claude-chrome-bridge.sock
```

### Docker
```bash
rm /usr/local/bin/claude-chrome-bridge
rm ~/.config/google-chrome/NativeMessagingHosts/com.anthropic.claude_browser_extension.json
rm ~/.config/chromium/NativeMessagingHosts/com.anthropic.claude_browser_extension.json
```
