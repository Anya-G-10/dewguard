"""
DewGuard cloud bridge: Wokwi ESP32 (MQTT) -> calculations -> Amazon DynamoDB + Amazon SNS.

Built with AWS open-source SDK for Python (boto3).

Run on an Amazon EC2 instance (with IAM instance profile from aws/template.yaml):
    pip install -r aws/requirements.txt
    export AWS_REGION=ap-south-1
    export SNS_TOPIC_ARN=<output from sam deploy>   # optional, for HIGH/CRITICAL alerts
    python aws/mqtt_to_dynamodb.py

Test locally without AWS credentials:
    python aws/mqtt_to_dynamodb.py --dry-run

Tables (provisioned by aws/template.yaml):
    dewguard_readings  PK zone_id (S), SK ts (N), TTL expires_at (N)
    dewguard_alerts    PK zone_id (S), SK ts (N), TTL expires_at (N)
"""
import argparse
from collections import deque
import json
import math
import os
import sys
import time
from decimal import Decimal

import paho.mqtt.client as mqtt

BROKER = os.getenv("MQTT_BROKER", "broker.emqx.io")
PORT = int(os.getenv("MQTT_PORT", "1883"))
TOPIC = os.getenv("MQTT_TOPIC", "dewguard/esp32-01/readings")
REGION = os.getenv("AWS_REGION", "ap-south-1")
READINGS_TABLE = os.getenv("READINGS_TABLE", "dewguard_readings")
ALERTS_TABLE = os.getenv("ALERTS_TABLE", "dewguard_alerts")
SNS_TOPIC_ARN = os.getenv("SNS_TOPIC_ARN", "").strip()
TTL_DAYS = int(os.getenv("TTL_DAYS", "30"))

ORDER = ["LOW", "MODERATE", "HIGH", "CRITICAL"]
RECS = {
    "main_stage": {
        "MODERATE": "Check stage flooring edges and keep equipment covers ready.",
        "HIGH": "Inspect stage surfaces and protect exposed equipment.",
        "CRITICAL": "Wipe down stage floor now, cover exposed gear and warn performers.",
    },
    "guest_seating": {
        "MODERATE": "Check exposed chairs and prepare covers.",
        "HIGH": "Cover unused chairs and keep towels ready.",
        "CRITICAL": "Wipe and cover chairs immediately; consider moving guests under canopy.",
    },
    "walkway": {
        "MODERATE": "Keep anti-slip mats on standby at entry points.",
        "HIGH": "Inspect walkways for moisture and pre-position anti-slip mats.",
        "CRITICAL": "Inspect for moisture and deploy anti-slip mats. Place wet-floor signage.",
    },
    "av_equipment": {
        "MODERATE": "Verify AV enclosures are closed and cable joints are covered.",
        "HIGH": "Check equipment enclosures and moisture protection.",
        "CRITICAL": "Cover or power down exposed electronics; move sensitive gear to a sheltered area.",
    },
}

ZONE_LABELS = {
    "main_stage": "Main Stage",
    "guest_seating": "Guest Seating",
    "walkway": "Walkways",
    "av_equipment": "AV Equipment",
}

last_risk = {}
margin_history = {}
ETA_WINDOW = 10


def estimate_eta_minutes(zone, ts_ms, margin):
    """Ordinary least-squares estimate of minutes until margin <= 0 °C."""
    buf = margin_history.setdefault(zone, deque(maxlen=ETA_WINDOW))
    buf.append((ts_ms, margin))
    if margin <= 0:
        return 0.0, 0.0
    if len(buf) < 3:
        return None, None
    t0 = buf[0][0]
    span_min = (buf[-1][0] - t0) / 60000.0
    if span_min < 0.05:
        return None, None
    xs = [(t - t0) / 60000.0 for t, _ in buf]
    ys = [m for _, m in buf]
    mean_x = sum(xs) / len(xs)
    mean_y = sum(ys) / len(ys)
    num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
    den = sum((x - mean_x) ** 2 for x in xs)
    slope = num / den if den > 0 else 0.0
    if slope < -0.05:
        eta = margin / abs(slope)
        return (round(eta, 1) if eta <= 180 else None), round(slope, 2)
    return None, round(slope, 2)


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


def build_aws_clients(dry_run: bool):
    if dry_run:
        return None, None, None
    import boto3

    ddb = boto3.resource("dynamodb", region_name=REGION)
    readings_tbl = ddb.Table(READINGS_TABLE)
    alerts_tbl = ddb.Table(ALERTS_TABLE)
    sns = boto3.client("sns", region_name=REGION) if SNS_TOPIC_ARN else None
    return readings_tbl, alerts_tbl, sns


def make_handlers(readings_tbl, alerts_tbl, sns, dry_run: bool):
    def on_message(_client, _userdata, msg):
        try:
            payload = json.loads(msg.payload.decode())
        except (ValueError, UnicodeDecodeError):
            return

        ts = int(time.time() * 1000)
        expires_at = int(time.time()) + TTL_DAYS * 86400
        device = payload.get("device_id", "unknown")
        zones = payload.get("zones", [])
        if not isinstance(zones, list):
            zones = [payload]

        stored = 0
        for z in zones:
            try:
                zone = z.get("zone") or z.get("zone_id")
                air = float(z.get("air", z.get("temperature")))
                rh = float(z.get("rh", z.get("humidity")))
                surf = float(z.get("surface", z.get("surface_temperature")))
            except (AttributeError, TypeError, ValueError):
                continue
            if not zone or not (0 <= rh <= 100):
                continue

            dp = dew_point(air, rh)
            margin = surf - dp
            risk = classify(margin)
            eta_min, rate_per_min = estimate_eta_minutes(zone, ts, margin)
            rec = RECS.get(zone, {}).get(risk, "No action needed. Continue routine monitoring.")

            reading_item = {
                "zone_id": zone,
                "ts": ts,
                "expires_at": expires_at,
                "device_id": device,
                "air": d(air),
                "rh": d(rh),
                "surface": d(surf),
                "dew_point": d(dp),
                "dew_margin": d(margin),
                "risk": risk,
            }
            if eta_min is not None:
                reading_item["eta_min"] = d(eta_min)
            if rate_per_min is not None:
                reading_item["rate_per_min"] = d(rate_per_min)

            if dry_run:
                print(f"[DRY-RUN] DynamoDB put {READINGS_TABLE}: {reading_item}")
            else:
                readings_tbl.put_item(Item=reading_item)
            stored += 1

            prev = last_risk.get(zone)
            escalated = (prev is None and risk != "LOW") or (
                prev is not None and ORDER.index(risk) > ORDER.index(prev)
            )
            if escalated:
                alert_item = {
                    "zone_id": zone,
                    "ts": ts,
                    "expires_at": expires_at,
                    "from_risk": prev or "NONE",
                    "risk": risk,
                    "dew_margin": d(margin),
                    "dew_point": d(dp),
                    "surface": d(surf),
                    "recommendation": rec,
                }
                if eta_min is not None:
                    alert_item["eta_min"] = d(eta_min)
                if dry_run:
                    eta_note = f", ETA ~{eta_min:.1f} min" if eta_min is not None else ""
                    print(f"[DRY-RUN] ALERT {zone}: {prev} -> {risk} (margin {margin:.2f} °C{eta_note})")
                else:
                    alerts_tbl.put_item(Item=alert_item)
                    print(f"ALERT {zone}: {prev} -> {risk} (margin {margin:.2f} °C)")

                    if sns and risk in ("HIGH", "CRITICAL"):
                        label = ZONE_LABELS.get(zone, zone)
                        eta_line = (
                            f"Estimated time to dew: ~{round(eta_min)} min (estimate)\n"
                            if eta_min is not None and eta_min > 0
                            else ("Surface is already at or below dew point.\n" if margin <= 0 else "")
                        )
                        sns.publish(
                            TopicArn=SNS_TOPIC_ARN,
                            Subject=f"DewGuard {risk} Alert — {label}",
                            Message=(
                                f"Zone: {label} ({zone})\n"
                                f"Risk: {prev or 'LOW'} -> {risk}\n"
                                f"Dew margin: {margin:.2f} °C "
                                f"(surface {surf:.1f} °C, dew point {dp:.1f} °C)\n"
                                f"{eta_line}"
                                f"Action: {rec}\n"
                            ),
                        )
                        print(f"SNS notification published for {zone} ({risk})")

            last_risk[zone] = risk

        print(f"{'[DRY-RUN] ' if dry_run else ''}processed {stored} zone readings @ {ts}")

    def on_connect(client, _userdata, _flags, rc, _props=None):
        print(f"connected to {BROKER}:{PORT} (rc={rc}), subscribing to {TOPIC}")
        client.subscribe(TOPIC)

    return on_connect, on_message


def main():
    parser = argparse.ArgumentParser(description="DewGuard MQTT -> DynamoDB/SNS bridge")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Subscribe and print processed items without calling AWS APIs",
    )
    args = parser.parse_args()

    readings_tbl, alerts_tbl, sns = build_aws_clients(args.dry_run)
    on_connect, on_message = make_handlers(readings_tbl, alerts_tbl, sns, args.dry_run)

    client = mqtt.Client(
        mqtt.CallbackAPIVersion.VERSION2,
        client_id=f"dewguard-bridge-{int(time.time())}",
    )
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(BROKER, PORT, keepalive=60)
    try:
        client.loop_forever()
    except KeyboardInterrupt:
        print("\nshutting down bridge", file=sys.stderr)
        client.disconnect()


if __name__ == "__main__":
    main()
