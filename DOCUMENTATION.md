# Rele Control Cloud — Documentation

## What this project does

This project lets you control a **lamp** and a **motor** (connected to an ESP8266 board via relays) from anywhere in the world — not just your home WiFi.

You open a web page, press a button, and the relay on the board toggles.

---

## How it worked before (local only)

The original `rele_control.ino` ran a tiny web server directly on the ESP8266.
Your phone and the board had to be on the **same WiFi network**.

```
Phone ──WiFi──► ESP8266 (web server)
```

If you were outside on 4G, the board was unreachable — it has no public IP address.

---

## How it works now (cloud)

We introduce three new pieces between your phone and the board:

```
Phone
  │
  ▼
Frontend (Vercel)       ← the web page you see and interact with
  │  HTTP request
  ▼
Backend (Railway)       ← a small Node.js server, the brains
  │  MQTT publish
  ▼
MQTT Broker (HiveMQ)    ← a message relay service in the cloud
  │  MQTT message
  ▼
ESP8266 board           ← subscribes to the broker, toggles relays
  │
  ▼
Lamp / Motor
```

Each piece has a single responsibility. None of them need to know each other's internal details.

---

## Concepts explained

### What is MQTT?
MQTT is a lightweight messaging protocol designed for devices with limited resources (like microcontrollers).

It works like a **pub/sub** (publish/subscribe) system:
- A **publisher** sends a message to a named channel called a **topic**
- A **subscriber** listens on a topic and receives the message
- The **broker** is the server in the middle that routes messages

Example:
- Backend publishes `"ON"` to topic `home/lamp`
- ESP8266 is subscribed to `home/lamp`
- ESP8266 receives `"ON"` and sets relay pin HIGH

### What is a broker?
The broker (HiveMQ Cloud) is a hosted server that:
- Accepts connections from both the backend and the board
- Receives messages from publishers
- Forwards them to all subscribers of that topic

Neither the backend nor the board connect to each other directly. The broker is the middleman.

### Why does this solve the "outside home" problem?
The board initiates an **outbound** connection to the broker when it boots.
Outbound connections work fine from behind a home router — no port forwarding needed.
The backend also connects to the broker from Railway's servers.
Both sides meet at the broker, which is publicly accessible.

### What is Railway?
[Railway](https://railway.app) is a cloud platform that runs small server applications.
We deploy a Node.js server there. It:
- Serves the API that the frontend calls
- Connects to the MQTT broker and publishes commands

### What is Vercel?
[Vercel](https://vercel.com) is a hosting platform for static websites.
We deploy the HTML + JavaScript control page there.
It's the only thing your phone loads — a simple web page with buttons.

### What is a secret token?
When your frontend calls the backend API, it includes a **secret token** in the request header.
The backend checks this token. If it doesn't match, the request is rejected.
This prevents anyone who finds your Railway URL from controlling your devices.

---

## Security model

```
Phone ──(token in header)──► Backend ──(mqtt credentials)──► Broker ──► Board
```

| What                  | Protected by                        |
|-----------------------|-------------------------------------|
| Backend API           | Secret token (API_SECRET env var)   |
| MQTT broker access    | Username + password (env vars)      |
| Board credentials     | Never exposed to frontend or phone  |

---

## Project structure

```
rele_control_cloud/
│
├── DOCUMENTATION.md          ← you are here
│
├── backend/                  ← Node.js server → deploy to Railway
│   ├── index.js              ← main server file
│   ├── package.json          ← dependencies
│   └── .env.example          ← environment variable template
│
├── frontend/                 ← static web page → deploy to Vercel
│   └── index.html            ← control panel UI
│
└── firmware/
    └── rele_control_mqtt.ino ← updated ESP8266 sketch
```

---

## Environment variables

These are secret values that should **never** be hardcoded in source files.
You set them in the Railway dashboard and on Vercel.

### Backend (Railway)

| Variable           | Description                                      |
|--------------------|--------------------------------------------------|
| `MQTT_HOST`        | HiveMQ broker hostname (e.g. `abc123.hivemq.cloud`) |
| `MQTT_PORT`        | Usually `8883` (TLS)                             |
| `MQTT_USER`        | HiveMQ username                                  |
| `MQTT_PASS`        | HiveMQ password                                  |
| `API_SECRET`       | Token your frontend sends with every request     |

### Frontend (Vercel)

| Variable           | Description                                      |
|--------------------|--------------------------------------------------|
| `BACKEND_URL`      | Your Railway app URL                             |
| `API_SECRET`       | Same token as the backend                        |

---

## MQTT Topics

| Topic           | Payload      | Effect                  |
|-----------------|--------------|-------------------------|
| `home/lamp`     | `ON` / `OFF` | Toggle lamp relay (D1)  |
| `home/motor`    | `ON` / `OFF` | Toggle motor relay (D2) |

---

## Setup steps (overview)

1. **Create a HiveMQ Cloud account** and get broker credentials
2. **Deploy the backend** to Railway, set environment variables
3. **Deploy the frontend** to Vercel, set environment variables
4. **Flash the ESP8266** with the updated firmware
5. **Test** — press a button on your phone, hear the relay click

Each step is detailed in the sections below as we build them.

---

## Step 1 — HiveMQ Cloud setup

1. Go to [https://www.hivemq.com/mqtt-cloud-broker/](https://www.hivemq.com/mqtt-cloud-broker/) and create a free account
2. Create a new **Serverless** cluster (free tier)
3. Go to **Access Management** → add a new credential:
   - Username: choose something (e.g. `rele_user`)
   - Password: choose something strong
4. Note your **cluster hostname** — it looks like `abc12345.s1.eu.hivemq.cloud`
5. Port is `8883` (TLS/SSL)

You'll use these values as `MQTT_HOST`, `MQTT_USER`, `MQTT_PASS` in Railway.

---

## Step 2 — Backend (Railway)

See [`backend/index.js`](backend/index.js) for the full source.

### What it does
- Runs an Express HTTP server
- Exposes two endpoints: `POST /lamp` and `POST /motor`
- Each endpoint validates the `x-api-secret` header
- On valid request, publishes an MQTT message to the broker

### How to deploy
1. Push the `backend/` folder to a GitHub repo
2. Go to [https://railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Select your repo
4. Go to **Variables** tab and add all env vars from the table above
5. Railway gives you a public URL like `https://your-app.railway.app`

---

## Step 3 — Frontend (Vercel)

See [`frontend/index.html`](frontend/index.html) for the full source.

### What it does
- A simple HTML page with 4 buttons (Lamp ON/OFF, Motor ON/OFF)
- Each button sends a `POST` request to the backend with the secret token

### How to deploy
1. Push the `frontend/` folder to a GitHub repo (can be same repo)
2. Go to [https://vercel.com](https://vercel.com) → New Project → Import from GitHub
3. Set the root directory to `frontend/`
4. Add environment variables: `BACKEND_URL` and `API_SECRET`
5. Vercel gives you a public URL like `https://your-app.vercel.app`

---

## Step 4 — ESP8266 Firmware

See [`firmware/rele_control_mqtt.ino`](firmware/rele_control_mqtt.ino) for the full source.

### Changes from the original
| Original                        | Updated                              |
|---------------------------------|--------------------------------------|
| Runs a web server               | Connects to MQTT broker as client    |
| Phone talks directly to board   | Board listens for MQTT messages      |
| Only works on local WiFi        | Works from anywhere                  |
| No credentials needed           | MQTT username + password required    |

### Required Arduino libraries
Install these via **Arduino IDE → Tools → Manage Libraries**:
- `PubSubClient` by Nick O'Leary — MQTT client
- `ESP8266WiFi` — already included with ESP8266 board package
- `WiFiClientSecure` — for TLS connection to HiveMQ

### How to flash
1. Open `rele_control_mqtt.ino` in Arduino IDE
2. Fill in your WiFi credentials and MQTT credentials at the top of the file
3. Select board: `NodeMCU 1.0 (ESP-12E Module)` (or your specific board)
4. Upload

---

## Troubleshooting

| Symptom                        | Likely cause                              |
|--------------------------------|-------------------------------------------|
| Board won't connect to broker  | Wrong MQTT host/user/pass, or no internet |
| Button press does nothing      | Wrong `BACKEND_URL` in frontend           |
| 401 Unauthorized from backend  | `API_SECRET` mismatch between front/back  |
| Relay doesn't click            | Wrong topic or pin in firmware            |
| Serial monitor shows dots `...`| Board stuck connecting to WiFi            |
