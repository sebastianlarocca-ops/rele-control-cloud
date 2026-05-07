# Rele Control Cloud — Documentation

## What this project does

Controls a **lamp** and a **motor** (connected to an ESP8266 board via relays) from anywhere in the world. Open the web page, press a button, the relay clicks — whether you're on home WiFi or 4G across the country.

---

## Architecture

```
Browser (index.html on Vercel)
  │  HTTP POST  +  x-api-secret header
  ▼
Vercel Serverless Function (/api/lamp or /api/motor)
  │  MQTT publish (mqtts)
  ▼
HiveMQ Cloud Broker
  │  MQTT message
  ▼
ESP8266 board  →  relay  →  Lamp / Motor
```

Everything runs on Vercel — there is no separate backend server. The `api/` folder contains Node.js serverless functions that spin up on demand, publish one MQTT message, and shut down.

---

## Project structure

```
rele_control_cloud/
│
├── index.html              ← single-page control panel (React via CDN)
├── favicon.svg             ← HOME.OS icon
├── package.json            ← dependencies + lint/validate scripts
├── package-lock.json       ← lockfile for deterministic CI installs
│
├── api/
│   ├── _mqtt.js            ← shared helper: connect, publish, disconnect
│   ├── health.js           ← GET  /api/health  → {"status":"ok"}
│   ├── lamp.js             ← POST /api/lamp    → publishes to home/lamp
│   └── motor.js            ← POST /api/motor   → publishes to home/motor
│
├── firmware/
│   └── rele_control_mqtt.ino  ← ESP8266 sketch
│
├── scripts/
│   └── validate.js         ← CI structure check
│
├── .eslintrc.json          ← ESLint config for /api handlers
├── .github/
│   └── workflows/
│       └── ci.yml          ← GitHub Actions CI pipeline
│
└── DOCUMENTATION.md        ← you are here
```

---

## CI/CD Pipeline

### How it works

| Event | What happens |
|---|---|
| Push to any feature branch | CI runs: lint → validate → audit |
| PR opened targeting `main` | Same CI checks — merge is blocked until they pass |
| Merge to `main` | Vercel auto-deploys to production |
| PR open against `main` | Vercel creates a preview deployment URL |

### CI checks (`.github/workflows/ci.yml`)

1. **ESLint** — enforces code quality on all `/api` handlers
2. **Structural validation** — confirms required files exist and all handlers export a function
3. **`npm audit`** — blocks merges when high-severity vulnerabilities are found in dependencies

### Branch protection (GitHub → Settings → Branches → `main`)

- Require pull request before merging ✅
- Require status checks to pass (`Lint & Validate`) ✅
- Require branches to be up to date before merging ✅

### Typical workflow for a new feature

```bash
git checkout -b feature/my-change
# make changes
git add .
git commit -m "describe what and why"
git push -u origin feature/my-change
# open PR on GitHub → CI runs → merge when green → Vercel deploys
```

---

## Environment variables

Set in the **Vercel dashboard** (Settings → Environment Variables). Never hardcode these.

| Variable    | Description                                            |
|-------------|--------------------------------------------------------|
| `MQTT_HOST` | HiveMQ broker hostname (e.g. `abc123.hivemq.cloud`)   |
| `MQTT_PORT` | `8883` (TLS)                                           |
| `MQTT_USER` | HiveMQ username                                        |
| `MQTT_PASS` | HiveMQ password                                        |
| `API_SECRET`| Token the frontend sends with every request            |

---

## API reference

All endpoints are on `https://rele-control-cloud.vercel.app`.

### `GET /api/health`
Returns `{"status":"ok"}`. No auth required. Use to verify the deployment is live.

### `POST /api/lamp`
Toggles the lamp relay.

**Headers:**
```
x-api-secret: <API_SECRET>
Content-Type: application/json
```
**Body:**
```json
{ "state": "ON" }   // or "OFF"
```
**Response:** `{"ok":true,"topic":"home/lamp","payload":"ON"}`

### `POST /api/motor`
Same as `/api/lamp` but publishes to `home/motor`.

---

## MQTT topics

| Topic       | Payload      | Effect                  |
|-------------|--------------|-------------------------|
| `home/lamp` | `ON` / `OFF` | Toggle lamp relay (D1)  |
| `home/motor`| `ON` / `OFF` | Toggle motor relay (D2) |

---

## Security model

```
Browser ──(x-api-secret header)──► Vercel fn ──(mqtt credentials)──► HiveMQ ──► Board
```

| What               | Protected by                      |
|--------------------|-----------------------------------|
| API endpoints      | `API_SECRET` header check         |
| MQTT broker access | Username + password (env vars)    |
| Board credentials  | Never exposed to frontend         |

---

## Hardware Inventory

### Microcontrollers & Boards
| Component | Notes |
|---|---|
| NodeMCU ESP8266 | Currently used in this project |
| Arduino UNO R3 | Available for standalone projects |

### Actuators
| Component | Notes |
|---|---|
| 2-channel relay module | Currently wired (lamp D1, motor D2) |
| 1-channel relay module | Spare |
| DC gear motor (TT motor, yellow) | Used as "motor" in this project |
| 28BYJ-48 stepper motor | Requires ULN2003 driver |
| SG90 servo motor | Includes horn/arm bag |
| L298N dual motor driver | For DC/stepper motor control |
| ULN2003 stepper driver board | For 28BYJ-48 |

### Sensors
| Component | Notes |
|---|---|
| HC-SR04 ultrasonic distance sensor | 2-40cm range |
| PIR motion sensor | HC-SR501 |
| DHT11 temperature & humidity sensor | ×2 |
| MFRC522 RFID reader | Includes card + key fob |
| Rain / water sensor | Analog + digital output |
| KY-038 sound / microphone sensor | |

### Displays & Output
| Component | Notes |
|---|---|
| LCD 16×2 display | I²C or parallel |
| 8×8 LED dot matrix | MAX7219 likely |
| 4-digit 7-segment display | TM1637 |
| Single-digit 7-segment display | Common cathode |
| IR remote control | 38kHz, 21-key |

### Input
| Component | Notes |
|---|---|
| 4×4 keypad matrix | |
| Joystick module (KY-023) | Analog X/Y + button |
| Tactile push buttons | ×2 loose |

### Passives & Misc
| Component | Notes |
|---|---|
| Large breadboard (830 pt) | |
| Small breadboard (half-size) | |
| Battery holder (2×AA) | |
| NPN transistor | |
| Electrolytic capacitor | |
| Potentiometer / trimmer | |
| Heat sinks | ×2 |
| Pin headers | Various strips |
| HC-05/HC-06 Bluetooth module | Serial UART |

---

## ESP8266 Firmware

See [`firmware/rele_control_mqtt.ino`](firmware/rele_control_mqtt.ino).

### Required Arduino libraries
Install via **Arduino IDE → Tools → Manage Libraries**:
- `PubSubClient` by Nick O'Leary
- `ESP8266WiFi` (included with ESP8266 board package)
- `WiFiClientSecure`

### How to flash
1. Open `rele_control_mqtt.ino` in Arduino IDE
2. Fill in your WiFi and MQTT credentials at the top
3. Select board: `NodeMCU 1.0 (ESP-12E Module)`
4. Upload

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Board won't connect to broker | Wrong `MQTT_HOST` / `MQTT_USER` / `MQTT_PASS`, or no internet |
| Button press returns 401 | `API_SECRET` mismatch between Vercel env var and frontend |
| Button press returns 500 | MQTT credentials wrong or broker unreachable |
| Relay doesn't click | Wrong topic or pin assignment in firmware |
| Serial monitor shows `...` | Board stuck connecting to WiFi |
| CI fails on lint | ESLint error in `/api` — run `npm run lint` locally to see details |
| CI fails on validate | A required file is missing or a handler doesn't export a function |
