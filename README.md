# Smart Ultrasonic Distance Monitoring System

Industrial IoT web application layer for monitoring real-time distance readings from an **ESP32 + HC-SR04 Ultrasonic Sensor** uploaded to **ThingSpeak Channel `3626947`**.

## Architecture

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide icons
- **Backend Proxy:** Express (`server.ts`) serving `/api/thingspeak/feeds`, `/api/thingspeak/export.csv`, and `/api/health`
- **Cloud:** ThingSpeak REST API (`https://api.thingspeak.com/channels/3626947/feeds.json?results=100`, `field1` = Distance in cm)

## Security Model

- The ThingSpeak **Write API Key** is **never** stored, referenced, or exposed in browser JavaScript or backend code. It belongs strictly inside your ESP32 firmware.
- For **private channels**, configure `THINGSPEAK_READ_API_KEY` as a server-side environment variable (never prefixed with `VITE_`).
- When ThingSpeak is unreachable or returns an access error (`-1`), the dashboard displays an honest diagnostic notice and never generates fake or simulated sensor readings.
- CSV exports escape spreadsheet formula characters automatically.

## Environment Configuration

Copy `.env.example` to `.env`:

```env
THINGSPEAK_CHANNEL_ID="3626947"
THINGSPEAK_READ_API_KEY="" # Required ONLY if your ThingSpeak channel is private
```

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build & Deployment

```bash
npm run build
NODE_ENV=production npm start
```

The server listens on port `3000` (or `process.env.PORT`) and serves the compiled frontend alongside the secure ThingSpeak proxy endpoints.

## Object Detection Rules

| Condition | Display |
| :--- | :--- |
| Distance `< 50 cm` | **OBJECT DETECTED** (Red) |
| Distance `≥ 50 cm` | **NO OBJECT DETECTED** (Green) |
| Missing or invalid reading | **SENSOR DATA UNAVAILABLE** |
