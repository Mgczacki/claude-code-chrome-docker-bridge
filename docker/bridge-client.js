#!/usr/bin/env node

const net = require('net');

const SOCKET_PATH = '/tmp/claude-chrome-bridge.sock';

// Connect to the bridge server
const socket = net.createConnection(SOCKET_PATH);

socket.on('connect', () => {
  // Connection established, start relaying
});

socket.on('error', (err) => {
  process.stderr.write(`Bridge client error: ${err.message}\n`);
  process.exit(1);
});

socket.on('close', () => {
  process.exit(0);
});

// Relay: stdin -> socket (from Claude Code)
process.stdin.on('data', (data) => {
  if (!socket.destroyed) {
    socket.write(data);
  }
});

process.stdin.on('end', () => {
  socket.end();
});

// Relay: socket -> stdout (to Claude Code)
socket.on('data', (data) => {
  process.stdout.write(data);
});

// Handle process signals
process.on('SIGINT', () => {
  socket.end();
  process.exit(0);
});

process.on('SIGTERM', () => {
  socket.end();
  process.exit(0);
});
