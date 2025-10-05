require('dotenv').config();
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const net = require('net');

const bridgePort = process.env.BRIDGE_PORT || 3001;
const cServerHost = process.env.C_SERVER_HOST;
const cServerPort = process.env.C_SERVER_PORT;

// Create an HTTP server to attach the WebSocket server to
const app = express();
const server = http.createServer(app);

// Create the WebSocket server
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  console.log('Frontend client connected via WebSocket.');

  // For each WebSocket connection, create a new TCP connection to the C server
  const cClient = new net.Socket();
  cClient.connect(cServerPort, cServerHost, () => {
    console.log('Bridge established new TCP connection to C server.');
  });

  // --- Pipe data from C server TO frontend ---
  cClient.on('data', (data) => {
    // Forward the data directly to the connected frontend client
    ws.send(data.toString());
  });

  // --- Pipe data from frontend TO C server ---
  ws.on('message', (message) => {
    // Forward the message (answer) directly to the C server
    cClient.write(message.toString() + '\n');
  });

  // --- Handle cleanup on disconnect ---
  ws.on('close', () => {
    console.log('Frontend client disconnected. Closing TCP connection.');
    cClient.destroy(); // Close the connection to the C server
  });

  cClient.on('close', () => {
    console.log('TCP connection to C server closed.');
    ws.close(); // Close the WebSocket connection
  });

  cClient.on('error', (err) => {
    console.error('TCP client error:', err.message);
    ws.close();
  });
});

server.listen(bridgePort, () => {
  console.log(`🚀 Bridge (HTTP + WebSocket) server listening on http://localhost:${bridgePort}`);
});