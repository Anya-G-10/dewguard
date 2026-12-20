# DewGuard Dashboard

Live condensation-risk dashboard for outdoor venues. It reads the Wokwi ESP32 simulator over MQTT, calculates dew point, dew margin and risk for 4 zones, and shows alerts with recommended actions.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```
## Simulator

Wokwi ESP32 project (4× DHT22 + 4× DS18B20, publishes over MQTT):
https://wokwi.com/projects/483932940902861825

Press ▶ in Wokwi, then open the dashboard in **Wokwi live** mode.
Broker: broker.emqx.io · Topic: dewguard/esp32-01/readings

## How data flows

```
Wokwi ESP32 (4× DHT22 + 4× DS18B20)
   │  MQTT, every ~2 s   topic: dewguard/esp32-01/readings
   ▼
HiveMQ public broker (broker.hivemq.com)
   ├──► Dashboard (browser, WebSocket wss://broker.hivemq.com:8884/mqtt)
   │       dew point (Magnus) → margin → risk → recommendation → alerts + charts
   └──► aws/mqtt_to_dynamodb.py (EC2) → Amazon DynamoDB (readings + alerts)
```

Payload expected from the ESP32:

```json
{"device_id":"esp32-01","zones":[{"zone":"main_stage","air":12.0,"rh":85,"surface":10.0}]}
```

## Dashboard sections

| Section | What it shows |
|---|---|
| Overview | Overall venue status (worst zone), active nodes, high-risk count, avg temp/humidity/dew point, recent alerts |
| Zone monitoring | 4 cards: air temp, humidity, surface temp, dew point, dew margin gauge, risk badge, recommended action |
| Analytics | Dew-margin trend per zone (with risk bands), temperature + dew point, humidity, surface vs dew point now |
| Alerts | Auto-generated when a zone's risk rises (or recovers to Low), with recommended action |
| Simulation | Wokwi live / Demo source, Start · Pause · Reset, scenarios A/B/C (demo mode) |

**Demo mode** is a backup if Wokwi or the broker isn't available. It produces the same payload from 3 scenarios (A normal, B humid, C critical), and each zone has its own surface behaviour.

## Risk thresholds (same as the ESP32 firmware)

| Dew margin (surface − dew point) | Risk |
|---|---|
| ≤ 0 °C | Critical |
| 0–2 °C | High |
| 2–4 °C | Moderate |
| > 4 °C | Low |

These are prototype thresholds, not certified safety limits.

## Config (optional, `.env.local`)

```
NEXT_PUBLIC_MQTT_URL=wss://broker.hivemq.com:8884/mqtt
NEXT_PUBLIC_MQTT_TOPIC=dewguard/esp32-01/readings
NEXT_PUBLIC_DEFAULT_MODE=live      # or demo
```

## Deploy

- **Frontend:** push to GitHub, then AWS Amplify Hosting → *New app* → connect the repo (Next.js is auto-detected). Vercel also works.
- **Cloud storage:** create DynamoDB tables `dewguard_readings` and `dewguard_alerts` (partition key `zone_id` String, sort key `ts` Number, on-demand). Then on an EC2 instance with an IAM role that allows DynamoDB `PutItem`:
  ```bash
  pip install paho-mqtt boto3
  AWS_REGION=ap-south-1 python aws/mqtt_to_dynamodb.py
  ```

## Project layout

```
app/page.tsx              single-page dashboard
components/               Header, Overview, ZoneCards, Analytics, AlertsPanel, SimulationPanel
lib/dewguard.ts           dew point, margin, risk, recommendations
lib/simulator.ts          demo-mode scenarios
lib/useDewGuard.ts        MQTT subscription, demo loop, alerts, history
aws/mqtt_to_dynamodb.py   MQTT → DynamoDB bridge
```
