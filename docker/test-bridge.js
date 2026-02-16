#!/usr/bin/env node
/**
 * Test script to verify the TCP bridge connection from Docker to Mac
 */

const net = require('net');

const TCP_HOST = process.env.BRIDGE_HOST || 'host.docker.internal';
const TCP_PORT = parseInt(process.env.BRIDGE_PORT || '37788', 10);

console.log(`Testing connection to TCP bridge at ${TCP_HOST}:${TCP_PORT}...`);

const client = net.createConnection({ host: TCP_HOST, port: TCP_PORT }, () => {
    console.log('Connected to TCP bridge!');

    // Send a simple MCP initialize request
    const request = {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "test-client", version: "1.0.0" }
        }
    };

    const jsonStr = JSON.stringify(request);
    const len = Buffer.byteLength(jsonStr, 'utf8');
    const header = Buffer.alloc(4);
    header.writeUInt32LE(len, 0);

    console.log(`Sending MCP initialize request (${len} bytes)...`);
    client.write(header);
    client.write(jsonStr);
});

let buffer = Buffer.alloc(0);

client.on('data', (data) => {
    buffer = Buffer.concat([buffer, data]);
    console.log(`Received ${data.length} bytes, total buffer: ${buffer.length}`);

    // Try to parse length-prefixed message
    while (buffer.length >= 4) {
        const len = buffer.readUInt32LE(0);
        if (buffer.length >= 4 + len) {
            const json = buffer.slice(4, 4 + len).toString('utf8');
            console.log('Response:', json);
            buffer = buffer.slice(4 + len);
        } else {
            break;
        }
    }
});

client.on('error', (err) => {
    console.error('Connection error:', err.message);
    process.exit(1);
});

client.on('close', () => {
    console.log('Connection closed');
    process.exit(0);
});

// Timeout after 5 seconds
setTimeout(() => {
    console.log('Timeout - no response received');
    client.destroy();
    process.exit(1);
}, 5000);
