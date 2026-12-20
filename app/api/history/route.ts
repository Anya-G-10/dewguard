import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ZONES, ZoneId } from "@/lib/dewguard";

const REGION = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;
const READINGS_TABLE = process.env.READINGS_TABLE || "dewguard_readings";
const ALERTS_TABLE = process.env.ALERTS_TABLE || "dewguard_alerts";
const ZONE_IDS = new Set<string>(ZONES.map((z) => z.id));

function isAwsConfigured(): boolean {
  return Boolean(
    process.env.ENABLE_DYNAMODB_HISTORY === "true" ||
      (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) ||
      process.env.AWS_EXECUTION_ENV ||
      process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI,
  );
}

function getDocClient(): DynamoDBDocumentClient {
  const client = new DynamoDBClient(REGION ? { region: REGION } : {});
  return DynamoDBDocumentClient.from(client);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const zoneParam = searchParams.get("zone");
  const limitRaw = Number(searchParams.get("limit") ?? "30");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 150) : 30;

  if (zoneParam && !ZONE_IDS.has(zoneParam)) {
    return Response.json({ error: `Unknown zone: ${zoneParam}` }, { status: 400 });
  }

  if (!isAwsConfigured()) {
    return Response.json({
      configured: false,
      region: REGION ?? null,
      readingsTable: READINGS_TABLE,
      alertsTable: ALERTS_TABLE,
      readings: [],
      alerts: [],
      message:
        "AWS credentials are not configured in this environment. Set AWS_REGION and credentials (or attach an IAM role on Amplify/EC2) to read history from Amazon DynamoDB.",
    });
  }

  const targetZones: ZoneId[] = zoneParam ? [zoneParam as ZoneId] : ZONES.map((z) => z.id);
  const ddb = getDocClient();

  try {
    const [readingResults, alertResults] = await Promise.all([
      Promise.all(
        targetZones.map((zoneId) =>
          ddb.send(
            new QueryCommand({
              TableName: READINGS_TABLE,
              KeyConditionExpression: "zone_id = :z",
              ExpressionAttributeValues: { ":z": zoneId },
              ScanIndexForward: false,
              Limit: limit,
            }),
          ),
        ),
      ),
      Promise.all(
        targetZones.map((zoneId) =>
          ddb.send(
            new QueryCommand({
              TableName: ALERTS_TABLE,
              KeyConditionExpression: "zone_id = :z",
              ExpressionAttributeValues: { ":z": zoneId },
              ScanIndexForward: false,
              Limit: Math.min(limit, 50),
            }),
          ),
        ),
      ),
    ]);

    const readings = readingResults
      .flatMap((r) => r.Items ?? [])
      .sort((a, b) => Number(a.ts ?? 0) - Number(b.ts ?? 0));

    const alerts = alertResults
      .flatMap((r) => r.Items ?? [])
      .sort((a, b) => Number(b.ts ?? 0) - Number(a.ts ?? 0));

    return Response.json({
      configured: true,
      region: REGION ?? "default",
      readingsTable: READINGS_TABLE,
      alertsTable: ALERTS_TABLE,
      readings,
      alerts,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to query Amazon DynamoDB";
    console.error("[/api/history] DynamoDB query failed:", message);
    return Response.json({ configured: true, error: message, readings: [], alerts: [] }, { status: 500 });
  }
}
