#!/usr/bin/env node

const net = require('net');
const { spawn } = require('child_process');
const fs = require('fs');

const SOCKET_PATH = '/tmp/claude-chrome-bridge.sock';
const NATIVE_HOST = '/Applications/Claude.app/Contents/Helpers/chrome-native-host';

// Clean up existing socket
if (fs.existsSync(SOCKET_PATH)) {
  fs.unlinkSync(SOCKET_PATH);
}

const server = net.createServer((socket) => {
  console.log(`[${new Date().toISOString()}] Client connected`);

  // Spawn the native host process
  const nativeHost = spawn(NATIVE_HOST, [], {
    stdio: ['pipe', 'pipe', 'pipe']
  });

  console.log(`[${new Date().toISOString()}] Spawned native host (PID: ${nativeHost.pid})`);

  // Relay: Socket -> Native Host stdin
  socket.on('data', (data) => {
    if (nativeHost.stdin.writable) {
      nativeHost.stdin.write(data);
    }
  });

  // Relay: Native Host stdout -> Socket
  nativeHost.stdout.on('data', (data) => {
    if (!socket.destroyed) {
      socket.write(data);
    }
  });

  // Log native host stderr
  nativeHost.stderr.on('data', (data) => {
    console.error(`[${new Date().toISOString()}] Native host stderr: ${data.toString()}`);
  });

  // Handle socket close
  socket.on('close', () => {
    console.log(`[${new Date().toISOString()}] Client disconnected`);
    nativeHost.kill();
  });

  socket.on('error', (err) => {
    console.error(`[${new Date().toISOString()}] Socket error: ${err.message}`);
    nativeHost.kill();
  });

  // Handle native host exit
  nativeHost.on('close', (code) => {
    console.log(`[${new Date().toISOString()}] Native host exited with code ${code}`);
    if (!socket.destroyed) {
      socket.end();
    }
  });

  nativeHost.on('error', (err) => {
    console.error(`[${new Date().toISOString()}] Native host error: ${err.message}`);
    if (!socket.destroyed) {
      socket.destroy();
    }
  });
});

server.on('error', (err) => {
  console.error(`[${new Date().toISOString()}] Server error: ${err.message}`);
  process.exit(1);
});

server.listen(SOCKET_PATH, () => {
  // Make socket accessible
  fs.chmodSync(SOCKET_PATH, 0o777);
  console.log(`[${new Date().toISOString()}] Bridge server listening on ${SOCKET_PATH}`);
});

// Cleanup on exit
process.on('SIGINT', () => {
  console.log(`[${new Date().toISOString()}] Shutting down...`);
  server.close();
  if (fs.existsSync(SOCKET_PATH)) {
    fs.unlinkSync(SOCKET_PATH);
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log(`[${new Date().toISOString()}] Received SIGTERM, shutting down...`);
  server.close();
  if (fs.existsSync(SOCKET_PATH)) {
    fs.unlinkSync(SOCKET_PATH);
  }
  process.exit(0);
});
