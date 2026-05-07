require('dotenv').config();
const express = require('express');
const mqtt = require('mqtt');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// ── MQTT connection ──────────────────────────────────────────────────────────
// Connects once at startup and stays connected.
// TLS (port 8883) is required by HiveMQ Cloud.
const mqttClient = mqtt.connect(`mqtts://${process.env.MQTT_HOST}:${process.env.MQTT_PORT}`, {
  username: process.env.MQTT_USER,
  password: process.env.MQTT_PASS,
});

mqttClient.on('connect', () => {
  console.log('Connected to MQTT broker');
});

mqttClient.on('error', (err) => {
  console.error('MQTT error:', err.message);
});

// ── Auth middleware ──────────────────────────────────────────────────────────
// Every request must include the correct secret in the x-api-secret header.
function requireSecret(req, res, next) {
  const token = req.headers['x-api-secret'];
  if (!token || token !== process.env.API_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ── Helper ───────────────────────────────────────────────────────────────────
function publishCommand(topic, payload, res) {
  if (!mqttClient.connected) {
    return res.status(503).json({ error: 'MQTT broker not connected' });
  }
  mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
    if (err) return res.status(500).json({ error: 'Failed to publish' });
    res.json({ ok: true, topic, payload });
  });
}

// ── Routes ───────────────────────────────────────────────────────────────────

// POST /lamp   body: { "state": "ON" } or { "state": "OFF" }
app.post('/lamp', requireSecret, (req, res) => {
  const { state } = req.body;
  if (state !== 'ON' && state !== 'OFF') {
    return res.status(400).json({ error: 'state must be ON or OFF' });
  }
  publishCommand('home/lamp', state, res);
});

// POST /motor   body: { "state": "ON" } or { "state": "OFF" }
app.post('/motor', requireSecret, (req, res) => {
  const { state } = req.body;
  if (state !== 'ON' && state !== 'OFF') {
    return res.status(400).json({ error: 'state must be ON or OFF' });
  }
  publishCommand('home/motor', state, res);
});

// Health check — useful to verify Railway deployment is running
app.get('/health', (req, res) => {
  res.json({ status: 'ok', mqtt: mqttClient.connected ? 'connected' : 'disconnected' });
});

// ── Start server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
