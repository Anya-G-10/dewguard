"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";
import {
  DewPrediction,
  RawReading,
  Risk,
  RISK_ORDER,
  ZONES,
  ZoneId,
  ZoneState,
  estimateDewEta,
  processReading,
  round,
} from "./dewguard";
import { ScenarioId, SimState, initialSim, stepSim } from "./simulator";

export const MQTT_URL = process.env.NEXT_PUBLIC_MQTT_URL ?? "wss://broker.emqx.io:8084/mqtt";
export const MQTT_TOPIC = process.env.NEXT_PUBLIC_MQTT_TOPIC ?? "dewguard/esp32-01/readings";
const HISTORY_LIMIT = 150; // ~5 min at 2 s per reading
const ETA_WINDOW = 10; // last ~10 readings per zone for dew ETA estimate
const ALERT_LIMIT = 50;
const STALE_MS = 15000; // Wokwi publishes roughly every 5 s

export type Mode = "live" | "demo";
export type ConnStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";

export interface Alert {
  id: string;
  zone: ZoneId;
  from: Risk | null;
  to: Risk;
  margin: number;
  dewPoint: number;
  surface: number;
  recommendation: string;
  timestamp: number;
  kind: "escalation" | "recovery";
  acknowledged: boolean;
  acknowledgedAt?: number;
}

export interface HistoryPoint {
  t: number;
  time: string;
  avgAir: number;
  avgRh: number;
  avgDew: number;
  [key: string]: number | string; // margin_<zone>, dew_<zone>, surface_<zone>
}

const ZONE_IDS = ZONES.map((z) => z.id);

function isValid(r: Partial<RawReading>): r is RawReading {
  return (
    !!r &&
    ZONE_IDS.includes(r.zone as ZoneId) &&
    Number.isFinite(r.air) &&
    Number.isFinite(r.rh) &&
    Number.isFinite(r.surface) &&
    (r.rh as number) >= 0 &&
    (r.rh as number) <= 100
  );
}

export function useDewGuard() {
  const [mode, setMode] = useState<Mode>(
    process.env.NEXT_PUBLIC_DEFAULT_MODE === "demo" ? "demo" : "live",
  );
  const [running, setRunning] = useState(true);
  const [scenario, setScenario] = useState<ScenarioId>("A");
  const [zones, setZones] = useState<Partial<Record<ZoneId, ZoneState>>>({});
  const [predictions, setPredictions] = useState<Partial<Record<ZoneId, DewPrediction>>>({});
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [conn, setConn] = useState<ConnStatus>("idle");
  const [connError, setConnError] = useState<string | null>(null);
  const [lastMessageAt, setLastMessageAt] = useState<number | null>(null);
  const [messageCount, setMessageCount] = useState(0);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  const prevRisk = useRef<Partial<Record<ZoneId, Risk>>>({});
  const marginBuf = useRef<Partial<Record<ZoneId, { t: number; margin: number }[]>>>({});
  const runningRef = useRef(running);
  const simRef = useRef<SimState>(initialSim("A"));
  const clientRef = useRef<MqttClient | null>(null);

  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  // clock for "last updated" / stale detection
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  /** Core pipeline: raw readings -> dew point / margin / risk -> alerts + history. */
  const ingest = useCallback((raw: Partial<RawReading>[], source: string) => {
    const ts = Date.now();
    const processed = raw.filter(isValid).map((r) => processReading(r, ts));
    if (processed.length === 0) return;

    setZones((prev) => {
      const next = { ...prev };
      for (const z of processed) next[z.zone] = z;
      return next;
    });

    // rolling ~10-sample dew-margin regression per zone
    const nextPreds: Partial<Record<ZoneId, DewPrediction>> = {};
    for (const z of processed) {
      const samples = [...(marginBuf.current[z.zone] ?? []), { t: ts, margin: z.margin }].slice(-ETA_WINDOW);
      marginBuf.current[z.zone] = samples;
      nextPreds[z.zone] = estimateDewEta(samples);
    }
    setPredictions((prev) => ({ ...prev, ...nextPreds }));

    // alerts on risk change
    const newAlerts: Alert[] = [];
    for (const z of processed) {
      const before = prevRisk.current[z.zone] ?? null;
      const bi = before ? RISK_ORDER.indexOf(before) : 0;
      const ai = RISK_ORDER.indexOf(z.risk);
      const escalated = before ? ai > bi : ai > 0;
      const recovered = before !== null && ai === 0 && bi >= 2;
      if (escalated || recovered) {
        newAlerts.push({
          id: `${z.zone}-${ts}-${Math.random().toString(36).slice(2, 7)}`,
          zone: z.zone,
          from: before,
          to: z.risk,
          margin: z.margin,
          dewPoint: z.dewPoint,
          surface: z.surface,
          recommendation: z.recommendation,
          timestamp: ts,
          kind: escalated ? "escalation" : "recovery",
          acknowledged: false,
        });
      }
      prevRisk.current[z.zone] = z.risk;
    }
    if (newAlerts.length) setAlerts((a) => [...newAlerts.reverse(), ...a].slice(0, ALERT_LIMIT));

    // history point
    const n = processed.length;
    const point: HistoryPoint = {
      t: ts,
      time: new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      avgAir: round(processed.reduce((s, z) => s + z.air, 0) / n, 2),
      avgRh: round(processed.reduce((s, z) => s + z.rh, 0) / n, 1),
      avgDew: round(processed.reduce((s, z) => s + z.dewPoint, 0) / n, 2),
    };
    for (const z of processed) {
      point[`margin_${z.zone}`] = z.margin;
      point[`dew_${z.zone}`] = z.dewPoint;
      point[`surface_${z.zone}`] = z.surface;
      point[`air_${z.zone}`] = z.air;
      point[`rh_${z.zone}`] = z.rh;
    }
    setHistory((h) => [...h, point].slice(-HISTORY_LIMIT));
    setLastMessageAt(ts);
    setMessageCount((c) => c + 1);
    setDeviceId(source);
  }, []);

  // ---- Demo mode: local simulator every 2 s ----
  useEffect(() => {
    if (mode !== "demo" || !running) return;
    const tick = () => {
      simRef.current = stepSim(simRef.current, scenario);
      ingest(Object.values(simRef.current.readings), "demo-sim");
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, [mode, running, scenario, ingest]);

  // ---- Live mode: subscribe to the Wokwi ESP32 over MQTT (WebSocket) ----
  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    (async () => {
      setConn("connecting");
      const mqtt = (await import("mqtt")).default;
      if (cancelled) return;
      const client = mqtt.connect(MQTT_URL, {
        clientId: `dewguard-dash-${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        reconnectPeriod: 3000,
        connectTimeout: 10000,
        timerVariant: "native",
      });
      clientRef.current = client;
      client.on("connect", () => {
        setConn("connected");
        setConnError(null);
        client.subscribe(MQTT_TOPIC, { qos: 0 }, (err) => {
          if (err) {
            console.error("[DewGuard MQTT] Subscribe failed:", err.message);
            setConnError(`Subscribe failed: ${err.message}`);
          }
        });
      });
      client.on("reconnect", () => setConn("reconnecting"));
      client.on("error", (err) => {
        console.error("[DewGuard MQTT] Connection error:", err.message);
        setConn("error");
        setConnError(err.message);
      });
      client.on("offline", () => setConn("reconnecting"));
      client.on("message", (_topic, payload) => {
        if (!runningRef.current) return;
        try {
          const msg = JSON.parse(payload.toString());
          const list = Array.isArray(msg.zones) ? msg.zones : [msg];
          ingest(
            list.map((z: Record<string, unknown>) => ({
              zone: (z.zone ?? z.zone_id) as ZoneId,
              air: Number(z.air ?? z.temperature),
              rh: Number(z.rh ?? z.humidity),
              surface: Number(z.surface ?? z.surface_temperature),
            })),
            String(msg.device_id ?? "esp32"),
          );
        } catch {
          /* ignore malformed messages */
        }
      });
    })();
    return () => {
      cancelled = true;
      clientRef.current?.end(true);
      clientRef.current = null;
      setConn("idle");
      setConnError(null);
    };
  }, [mode, ingest]);

  const reset = useCallback(() => {
    setZones({});
    setPredictions({});
    setHistory([]);
    setAlerts([]);
    setMessageCount(0);
    setLastMessageAt(null);
    prevRisk.current = {};
    marginBuf.current = {};
    if (mode === "demo") {
      simRef.current = initialSim("A");
      setScenario("A");
    }
  }, [mode]);

  const switchMode = useCallback((m: Mode) => {
    setMode(m);
    setZones({});
    setPredictions({});
    setHistory([]);
    setAlerts([]);
    setMessageCount(0);
    setLastMessageAt(null);
    prevRisk.current = {};
    marginBuf.current = {};
    setRunning(true);
  }, []);

  const acknowledgeAlert = useCallback((id: string) => {
    const ts = Date.now();
    setAlerts((prev) =>
      prev.map((a) => (a.id === id && !a.acknowledged ? { ...a, acknowledged: true, acknowledgedAt: ts } : a)),
    );
  }, []);

  const acknowledgeAllAlerts = useCallback(() => {
    const ts = Date.now();
    setAlerts((prev) =>
      prev.map((a) => (!a.acknowledged ? { ...a, acknowledged: true, acknowledgedAt: ts } : a)),
    );
  }, []);

  const stale = lastMessageAt === null || now - lastMessageAt > STALE_MS;

  return {
    mode,
    switchMode,
    running,
    setRunning,
    scenario,
    setScenario,
    reset,
    zones,
    predictions,
    history,
    alerts,
    acknowledgeAlert,
    acknowledgeAllAlerts,
    conn,
    connError,
    stale,
    lastMessageAt,
    messageCount,
    deviceId,
    now,
  };
}

export type DewGuard = ReturnType<typeof useDewGuard>;
