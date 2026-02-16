#!/usr/bin/env node
/**
 * TCP Client for Claude Chrome Bridge (runs inside Docker)
 *
 * Creates a Unix socket that Claude Code can connect to,
 * and bridges connections to the TCP server on the Mac host.
 */

const net = require('net');
const fs = require('fs');
const path = require('path');

const TCP_HOST = process.env.BRIDGE_HOST || 'host.docker.internal';
const TCP_PORT = parseInt(process.env.BRIDGE_PORT || '37788', 10);
// Get username dynamically - Claude uses os.userInfo().username
const os = require('os');
const username = os.userInfo().username || 'unknown';
const SOCKET_DIR = `/tmp/claude-mcp-browser-bridge-${username}`;
// Use a fixed socket name so Claude can find it after restarts
const SOCKET_PATH = path.join(SOCKET_DIR, `bridge.sock`);

function log(msg) {
    console.log(`[${new Date().toISOString()}] ${msg}`);
}

function cleanup() {
    try {
        if (fs.existsSync(SOCKET_PATH)) {
            fs.unlinkSync(SOCKET_PATH);
        }
    } catch (err) {
        // Ignore cleanup errors
    }
}

function createServer() {
    // Ensure socket directory exists with secure permissions (0700 required by Claude)
    if (!fs.existsSync(SOCKET_DIR)) {
        fs.mkdirSync(SOCKET_DIR, { recursive: true, mode: 0o700 });
    } else {
        // Fix permissions if directory already exists
        fs.chmodSync(SOCKET_DIR, 0o700);
    }

    // Clean up any existing socket
    cleanup();

    const server = net.createServer((unixClient) => {
        log(`Local client connected`);

        const tcpClient = net.createConnection({ host: TCP_HOST, port: TCP_PORT }, () => {
            log(`Connected to TCP bridge at ${TCP_HOST}:${TCP_PORT}`);
        });

        // Relay data bidirectionally with logging
        unixClient.on('data', (data) => {
            log(`From Claude (${data.length} bytes): ${data.toString('hex').slice(0, 100)}`);
            if (data.length > 4) {
                try {
                    const len = data.readUInt32LE(0);
                    const json = data.slice(4, 4 + len).toString();
                    log(`  JSON: ${json.slice(0, 200)}`);
                } catch(e) {}
            }
            tcpClient.write(data);
        });

        tcpClient.on('data', (data) => {
            log(`From Mac (${data.length} bytes): ${data.toString('hex').slice(0, 100)}`);
            if (data.length > 4) {
                try {
                    const len = data.readUInt32LE(0);
                    const json = data.slice(4, 4 + len).toString();
                    log(`  JSON: ${json.slice(0, 200)}`);
                } catch(e) {}
            }
            unixClient.write(data);
        });

        tcpClient.on('error', (err) => {
            log(`TCP error: ${err.message}`);
            unixClient.destroy();
        });

        unixClient.on('error', (err) => {
            log(`Unix socket error: ${err.message}`);
            tcpClient.destroy();
        });

        tcpClient.on('close', () => {
            log(`TCP connection closed`);
            unixClient.destroy();
        });

        unixClient.on('close', () => {
            log(`Local client disconnected`);
            tcpClient.destroy();
        });
    });

    server.on('error', (err) => {
        log(`Server error: ${err.message}`);
        if (err.code === 'EADDRINUSE') {
            cleanup();
            setTimeout(() => createServer(), 1000);
        }
    });

    server.listen(SOCKET_PATH, () => {
        fs.chmodSync(SOCKET_PATH, 0o600);  // Claude requires 0600 for security
        log(`Unix socket server listening at ${SOCKET_PATH}`);
        log(`Bridging to ${TCP_HOST}:${TCP_PORT}`);
    });

    return server;
}

// Handle shutdown
process.on('SIGINT', () => {
    log('Shutting down...');
    cleanup();
    process.exit(0);
});

process.on('SIGTERM', () => {
    log('Shutting down...');
    cleanup();
    process.exit(0);
});

createServer();
