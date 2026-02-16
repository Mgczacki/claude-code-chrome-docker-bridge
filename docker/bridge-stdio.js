#!/usr/bin/env node
/**
 * Claude Chrome Bridge - stdio mode
 *
 * Acts as a native messaging host replacement.
 * Connects to the TCP bridge on Mac and relays stdin/stdout.
 * Uses 4-byte little-endian length prefix protocol.
 */

const net = require('net');

const TCP_HOST = process.env.BRIDGE_HOST || 'host.docker.internal';
const TCP_PORT = parseInt(process.env.BRIDGE_PORT || '37788', 10);

function log(msg) {
    // Log to stderr to avoid interfering with stdout protocol
    console.error(`[bridge-stdio] ${msg}`);
}

// Connect to TCP bridge
const client = net.createConnection({ host: TCP_HOST, port: TCP_PORT }, () => {
    log(`Connected to TCP bridge at ${TCP_HOST}:${TCP_PORT}`);
});

// Relay stdin to TCP (raw bytes - preserve length prefixes)
process.stdin.on('data', (data) => {
    client.write(data);
});

// Relay TCP to stdout (raw bytes - preserve length prefixes)
client.on('data', (data) => {
    process.stdout.write(data);
});

client.on('error', (err) => {
    log(`TCP error: ${err.message}`);
    process.exit(1);
});

client.on('close', () => {
    log('TCP connection closed');
    process.exit(0);
});

process.stdin.on('end', () => {
    log('stdin closed');
    client.end();
});

process.on('SIGINT', () => {
    client.destroy();
    process.exit(0);
});

process.on('SIGTERM', () => {
    client.destroy();
    process.exit(0);
});
