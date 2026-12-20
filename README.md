# DewGuard

Live condensation-risk monitoring and early-warning dashboard for outdoor venues. It reads live readings from a Wokwi ESP32 simulator over MQTT, calculates dew point (Magnus formula), dew margin, risk level, and estimated time until condensation (`Dew expected in ~X min`) for 4 venue zones, renders a top-down venue floor plan, provides an alert acknowledgment workflow, and persists telemetry and escalation alerts to AWS.

## Features

- **Real-time Wokwi ESP32 telemetry:** Subscribes to live MQTT readings over WebSocket (`broker.emqx.io`) with an explicit `Source: Wokwi node (live)` badge in the header.
- **Condensation ETA prediction:** Uses ordinary least-squares linear regression over the last ~10 dew-margin samples per zone to estimate minutes until condensation (`margin <= 0 °C`) and °C/min drop rate (labeled as an estimate), computed in both the browser and the Python AWS bridge.
- **Top-down venue floor plan:** Architectural layout of the 4 outdoor zones (`Walkways`, `Main Stage`, `AV Equipment`, `Guest Seating`) colored by risk level, pulsing when `CRITICAL`.
- **Venue status banner:** Top banner displaying worst-case status (flashes on `CRITICAL`), soonest falling ETA, and unacknowledged alert count.
- **Alert & acknowledgment workflow:** Automatic alerts on risk escalations and recoveries (`HIGH`/`CRITICAL` → `LOW`), with per-alert **Acknowledge** (`Staff notified` + timestamp) and **Acknowledge all**.
- **Historical analytics:** Dew-margin trends with shaded risk bands, air temperature vs. dew point, relative humidity, and current surface temp vs. dew point comparison.
- **Offline demo mode:** Built-in scenario generator (A normal, B increasing humidity, C critical) for testing without Wokwi or internet access.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Simulator

Wokwi ESP32 project (4× DHT22 + 4× DS18B20, publishes over MQTT every ~5 s):
https://wokwi.com/projects/483932940902861825

Press **▶** in Wokwi, then open the dashboard in **Wokwi live** mode.
Broker: `broker.emqx.io` · WebSocket: `wss://broker.emqx.io:8084/mqtt` · Topic: `dewguard/esp32-01/readings`

Payload expected from the ESP32:

```json
{"device_id":"esp32-01","zones":[{"zone":"main_stage","air":16.0,"rh":85,"surface":14.0}]}
```

### Demo slider settings (all 4 risk levels at once)

Keep **Air Temp = `16°C`** on all 4 DHT22 sensors:

| Node / Zone | Humidity (DHT22) | Surface Temp (DS18B20) | Dew Margin | Risk |
|---|---:|---:|---:|---|
| Node 1 · Main Stage | `55%` | `14°C` | `+7.04°C` | Low |
| Node 2 · Guest Seating | `75%` | `15°C` | `+3.43°C` | Moderate |
| Node 3 · Walkways | `85%` | `14°C` | `+0.52°C` | High |
| Node 4 · AV Equipment | `95%` | `14°C` | `-1.20°C` | Critical |

To demonstrate the **Dew expected in ~X min (est.)** prediction, nudge a zone's humidity up gradually by ~5% every 5–10 seconds instead of jumping straight to `95%`.

## Architecture

```
Wokwi ESP32 (4× DHT22 + 4× DS18B20)
   │  MQTT, ~5 s interval   topic: dewguard/esp32-01/readings
   ▼
EMQX public broker (broker.emqx.io)
   ├──► Dashboard (browser, WebSocket wss://broker.emqx.io:8084/mqtt)
   │       dew point (Magnus) → margin → ETA regression → risk → floor plan + alerts + charts
   └──► aws/mqtt_to_dynamodb.py (Amazon EC2 + IAM role + boto3)
           ├──► Amazon DynamoDB (dewguard_readings, dewguard_alerts + TTL + eta_min)
           └──► Amazon SNS (email/SMS alerts on HIGH / CRITICAL escalations with ETA)

Next.js Route Handler (/api/history, AWS SDK for JS v3)
   └──► Queries Amazon DynamoDB for stored readings & alerts
```

## AWS Stack

### AWS open-source tools
- **AWS SDK for Python (`boto3`)** — used in [aws/mqtt_to_dynamodb.py](aws/mqtt_to_dynamodb.py) to persist readings, alerts, and ETA estimates to DynamoDB and publish escalation notifications to SNS.
- **AWS SDK for JavaScript v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`)** — used in [app/api/history/route.ts](app/api/history/route.ts) to query stored readings and alerts from DynamoDB.
- **AWS SAM (Serverless Application Model)** — [aws/template.yaml](aws/template.yaml) declaratively defines the DynamoDB tables, SNS topic, optional email subscription, and least-privilege IAM role/instance profile.

### AWS services
- **Amazon DynamoDB** — stores zone readings (`dewguard_readings`) and risk-transition alerts (`dewguard_alerts`) with `PAY_PER_REQUEST` billing and 30-day TTL (`expires_at`).
- **Amazon SNS** — publishes `HIGH`/`CRITICAL` condensation alerts (including the ETA estimate and recommended action) to `dewguard-critical-alerts`.
- **Amazon EC2** — runs the `aws/mqtt_to_dynamodb.py` ingestion bridge 24/7.
- **AWS IAM** — least-privilege role & instance profile (`dewguard-mqtt-bridge-profile`) scoped to `dynamodb:PutItem`, `dynamodb:Query`, and `sns:Publish`.
- **AWS CloudFormation** — underlying IaC engine used to deploy `aws/template.yaml`.
- **AWS Amplify Hosting** — builds and serves the Next.js dashboard via [amplify.yml](amplify.yml).

## Deploy AWS Backend & Frontend

### 1. Provision DynamoDB, SNS & IAM (AWS CloudShell — zero local install)

```bash
git clone https://github.com/Anya-G-10/dewguard.git
cd dewguard
aws cloudformation deploy \
  --template-file aws/template.yaml \
  --stack-name dewguard-backend \
  --region ap-south-1 \
  --capabilities CAPABILITY_NAMED_IAM CAPABILITY_AUTO_EXPAND \
  --parameter-overrides AlertEmail=you@example.com
```

Confirm the subscription email AWS sends you, then fetch the stack outputs:

```bash
aws cloudformation describe-stacks \
  --stack-name dewguard-backend \
  --region ap-south-1 \
  --query "Stacks[0].Outputs"
```

*(If you prefer SAM CLI locally, `sam deploy --template-file aws/template.yaml --stack-name dewguard-backend --region ap-south-1 --capabilities CAPABILITY_NAMED_IAM --parameter-overrides AlertEmail=you@example.com` also works.)*

### 2. Run the MQTT → DynamoDB/SNS bridge on Amazon EC2

Launch a small EC2 instance (e.g. `t2.micro` / `t3.micro`) with the IAM instance profile `dewguard-mqtt-bridge-profile`, then run:

```bash
git clone https://github.com/Anya-G-10/dewguard.git
cd dewguard
pip install -r aws/requirements.txt
export AWS_REGION=ap-south-1
export SNS_TOPIC_ARN=<SnsTopicArn output from CloudFormation>
python aws/mqtt_to_dynamodb.py
```

To test the bridge locally without AWS credentials:

```bash
pip install paho-mqtt
python aws/mqtt_to_dynamodb.py --dry-run
```

### 3. Deploy the dashboard on AWS Amplify Hosting

Go to **AWS Amplify Hosting → New app → Host web app**, connect `Anya-G-10/dewguard` (it automatically detects [amplify.yml](amplify.yml)), and optionally configure these environment variables so `/api/history` queries DynamoDB:

```env
AWS_REGION=ap-south-1
READINGS_TABLE=dewguard_readings
ALERTS_TABLE=dewguard_alerts
ENABLE_DYNAMODB_HISTORY=true
```

## Risk thresholds (same as the ESP32 firmware)

| Dew margin (surface − dew point) | Risk |
|---|---|
| ≤ 0 °C | Critical |
| 0–2 °C | High |
| 2–4 °C | Moderate |
| > 4 °C | Low |

These are prototype thresholds, not certified safety limits.

## Optional local env (`.env.local`)

```env
NEXT_PUBLIC_MQTT_URL=wss://broker.emqx.io:8084/mqtt
NEXT_PUBLIC_MQTT_TOPIC=dewguard/esp32-01/readings
NEXT_PUBLIC_DEFAULT_MODE=live      # or demo
AWS_REGION=ap-south-1
READINGS_TABLE=dewguard_readings
ALERTS_TABLE=dewguard_alerts
```

## Project layout

```
app/page.tsx                single-page dashboard
app/api/history/route.ts    Next.js Route Handler querying Amazon DynamoDB (AWS SDK v3)
components/
  Header.tsx                navigation, source badge, mode/control strip
  StatusBanner.tsx          venue status banner (flashes on Critical) + unacknowledged count
  Overview.tsx              overall venue status & KPI matrix
  FloorPlan.tsx             top-down 4-zone risk floor plan
  ZoneCards.tsx             per-zone margin gauge, ETA prediction, sensor readings & action
  Analytics.tsx             dew-margin trends, temperature/dew point, humidity & bar chart
  AlertsPanel.tsx           risk transition log with Acknowledge ("Staff notified") workflow
  SimulationPanel.tsx       MQTT/demo source controls & /api/history check
lib/dewguard.ts             Magnus dew point, margin, risk, recommendations & ETA regression
lib/simulator.ts            offline demo scenarios
lib/useDewGuard.ts          MQTT client, rolling ETA window, alerts & acknowledgments
aws/template.yaml           AWS SAM template (DynamoDB, SNS, IAM)
aws/mqtt_to_dynamodb.py     EMQX MQTT → DynamoDB & SNS bridge (boto3)
aws/requirements.txt        Python dependencies for the bridge
amplify.yml                 AWS Amplify Hosting build spec
```
