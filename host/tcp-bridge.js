#!/usr/bin/env node
/**
 * TCP Bridge for Claude Chrome Extension
 *
 * Bridges TCP connections from Docker to the native host's Unix socket.
 * Uses raw byte streaming - length prefixes are handled by the endpoints.
 */

const net = require('net');
const fs = require('fs');
const path = require('path');

const TCP_PORT = 37788;
const SOCKET_DIR = `/tmp/claude-mcp-browser-bridge-${process.env.USER || 'mario'}`;

function log(msg) {
    console.log(`[${new Date().toISOString()}] ${msg}`);
}

function findActiveSocket() {
    try {
        if (!fs.existsSync(SOCKET_DIR)) {
            return null;
        }

        const files = fs.readdirSync(SOCKET_DIR)
            .filter(f => f.endsWith('.sock'))
            .map(f => ({
                name: f,
                path: path.join(SOCKET_DIR, f),
                mtime: fs.statSync(path.join(SOCKET_DIR, f)).mtime
            }))
            .sort((a, b) => b.mtime - a.mtime);

        if (files.length > 0) {
            return files[0].path;
        }
        return null;
    } catch (err) {
        log(`Error finding socket: ${err.message}`);
        return null;
    }
}

function createBridge() {
    const server = net.createServer((tcpClient) => {
        const clientAddr = `${tcpClient.remoteAddress}:${tcpClient.remotePort}`;
        log(`TCP client connected: ${clientAddr}`);

        const socketPath = findActiveSocket();
        if (!socketPath) {
            log(`No active socket found in ${SOCKET_DIR}`);
            log('Make sure Chrome extension is active (open Claude sidepanel in Chrome)');
            tcpClient.end();
            return;
        }

        log(`Connecting to Unix socket: ${socketPath}`);

        const unixClient = net.createConnection(socketPath, () => {
            log(`Connected to native host socket`);
        });

        // Raw byte relay - preserve length prefixes
        tcpClient.on('data', (data) => {
            unixClient.write(data);
        });

        unixClient.on('data', (data) => {
            tcpClient.write(data);
        });

        tcpClient.on('error', (err) => {
            log(`TCP client error: ${err.message}`);
            unixClient.destroy();
        });

        unixClient.on('error', (err) => {
            log(`Unix socket error: ${err.message}`);
            tcpClient.destroy();
        });

        tcpClient.on('close', () => {
            log(`TCP client disconnected: ${clientAddr}`);
            unixClient.destroy();
        });

        unixClient.on('close', () => {
            log(`Unix socket closed`);
            tcpClient.destroy();
        });
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            log(`Port ${TCP_PORT} already in use. Is another bridge running?`);
            process.exit(1);
        }
        log(`Server error: ${err.message}`);
    });

    server.listen(TCP_PORT, '0.0.0.0', () => {
        log(`TCP bridge listening on port ${TCP_PORT}`);
        log(`Watching for sockets in: ${SOCKET_DIR}`);
        log(`Docker can connect to host.docker.internal:${TCP_PORT}`);
    });

    return server;
}

process.on('SIGINT', () => {
    log('Shutting down...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    log('Shutting down...');
    process.exit(0);
});

createBridge();
