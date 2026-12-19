"""
DewGuard cloud bridge: Wokwi ESP32 (MQTT) -> calculations -> Amazon DynamoDB.

Run on an EC2 instance (or your laptop with AWS credentials):
    pip install paho-mqtt boto3
    export AWS_REGION=ap-south-1
    python mqtt_to_dynamodb.py

Tables (create once, on-demand capacity):
    dewguard_readings  PK zone_id (S), SK ts (N)
    dewguard_alerts    PK zone_id (S), SK ts (N)
"""
import json
import math
import os
import time
from decimal import Decimal

import boto3
import paho.mqtt.client as mqtt

BROKER = os.getenv("MQTT_BROKER", "broker.hivemq.com")
PORT = int(os.getenv("MQTT_PORT", "1883"))
TOPIC = os.getenv("MQTT_TOPIC", "dewguard/esp32-01/readings")
REGION = os.getenv("AWS_REGION", "ap-south-1")

ddb = boto3.resource("dynamodb", region_name=REGION)
readings_tbl = ddb.Table(os.getenv("READINGS_TABLE", "dewguard_readings"))
alerts_tbl = ddb.Table(os.getenv("ALERTS_TABLE", "dewguard_alerts"))

ORDER = ["LOW", "MODERATE", "HIGH", "CRITICAL"]
RECS = {
    "main_stage": {"MODERATE": "Check stage flooring edges and keep equipment covers ready.",
                   "HIGH": "Inspect stage surfaces and protect exposed equipment.",
                   "CRITICAL": "Wipe down stage floor now, cover exposed gear and warn performers."},
    "guest_seating": {"MODERATE": "Check exposed chairs and prepare covers.",
                      "HIGH": "Cover unused chairs and keep towels ready.",
                      "CRITICAL": "Wipe and cover chairs immediately; consider moving guests under canopy."},
    "walkway": {"MODERATE": "Keep anti-slip mats on standby at entry points.",
                "HIGH": "Inspect walkways for moisture and pre-position anti-slip mats.",
                "CRITICAL": "Inspect for moisture and deploy anti-slip mats. Place wet-floor signage."},
    "av_equipment": {"MODERATE": "Verify AV enclosures are closed and cable joints are covered.",
                     "HIGH": "Check equipment enclosures and moisture protection.",
                     "CRITICAL": "Cover or power down exposed electronics."},
}
last_risk = {}


def dew_point(t, rh):
    rh = min(max(rh, 0.1), 100)
    g = math.log(rh / 100) + (17.27 * t) / (237.7 + t)
    return (237.7 * g) / (17.27 - g)


def classify(margin):
    if margin <= 0:
        return "CRITICAL"
    if margin <= 2:
        return "HIGH"
    if margin <= 4:
        return "MODERATE"
    return "LOW"


def d(x):
    return Decimal(str(round(x, 2)))


def on_message(_client, _userdata, msg):
    try:
        payload = json.loads(msg.payload.decode())
    except ValueError:
        return
    ts = int(time.time() * 1000)
    device = payload.get("device_id", "unknown")
    for z in payload.get("zones", []):
        try:
            zone, air, rh, surf = z["zone"], float(z["air"]), float(z["rh"]), float(z["surface"])
        except (KeyError, TypeError, ValueError):
            continue
        if not (0 <= rh <= 100):
            continue
        dp = dew_point(air, rh)
        margin = surf - dp
        risk = classify(margin)
        rec = RECS.get(zone, {}).get(risk, "No action needed.")
        readings_tbl.put_item(Item={
            "zone_id": zone, "ts": ts, "device_id": device,
            "air": d(air), "rh": d(rh), "surface": d(surf),
            "dew_point": d(dp), "dew_margin": d(margin), "risk": risk,
        })
        prev = last_risk.get(zone)
        if (prev is None and risk != "LOW") or (prev and ORDER.index(risk) > ORDER.index(prev)):
            alerts_tbl.put_item(Item={
                "zone_id": zone, "ts": ts, "from_risk": prev or "NONE", "risk": risk,
                "dew_margin": d(margin), "recommendation": rec,
            })
            print(f"ALERT {zone}: {prev} -> {risk} (margin {margin:.2f})")
        last_risk[zone] = risk
    print(f"stored {len(payload.get('zones', []))} zone readings @ {ts}")


def on_connect(client, _userdata, _flags, rc, _props=None):
    print("connected to", BROKER, "rc", rc)
    client.subscribe(TOPIC)


client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"dewguard-bridge-{int(time.time())}")
client.on_connect = on_connect
client.on_message = on_message
client.connect(BROKER, PORT, keepalive=60)
client.loop_forever()
