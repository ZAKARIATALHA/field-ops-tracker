import { NextRequest, NextResponse } from "next/server";
import {
  getSheetsClient,
  getSubmissionsSheetId,
  getSubmissionsRange,
} from "@/lib/google";

export const dynamic = "force-dynamic";

type SubmitBody = {
  agentName?: string;
  city?: string;
  cluster?: string;
  storeName?: string;
  storeCode?: string;
  mainDistributor?: string;
  distributorType?: string;
  usedPhonesPortion?: number | string;
  refurbishedPhonesPortion?: number | string;
};

const HEADER_ROW = [
  "Timestamp",
  "Agent Name",
  "City",
  "Cluster",
  "Store Name",
  "Store Code",
  "Distributor Type",
  "Main Distributor",
  "Used Phones %",
  "Refurbished Phones %",
];

function clampPercent(n: unknown): number | null {
  const v = typeof n === "string" ? Number(n) : (n as number);
  if (typeof v !== "number" || Number.isNaN(v)) return null;
  if (v < 0 || v > 100) return null;
  return v;
}

function tabNameFromRange(range: string): string {
  const m = range.match(/^([^!]+)!/);
  return m ? m[1].replace(/^'|'$/g, "") : "Submissions";
}

async function ensureSubmissionsTab(
  sheets: ReturnType<typeof getSheetsClient>,
  spreadsheetId: string,
  tabName: string
) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const exists = meta.data.sheets?.some(
    (s) => s.properties?.title === tabName
  );
  if (exists) return;
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{ addSheet: { properties: { title: tabName } } }],
    },
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: "RAW",
    requestBody: { values: [HEADER_ROW] },
  });
}

export async function POST(req: NextRequest) {
  let body: SubmitBody;
  try {
    body = (await req.json()) as SubmitBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const agentName = (body.agentName ?? "").trim();
  const city = (body.city ?? "").trim();
  const cluster = (body.cluster ?? "").trim();
  const storeName = (body.storeName ?? "").trim();
  const storeCode = (body.storeCode ?? "").trim();
  const mainDistributor = (body.mainDistributor ?? "").trim();
  const distributorType = (body.distributorType ?? "").trim();
  const used = clampPercent(body.usedPhonesPortion);
  const refurb = clampPercent(body.refurbishedPhonesPortion);

  if (!agentName) {
    return NextResponse.json({ error: "Agent Name is required" }, { status: 400 });
  }
  if (!city || !cluster || !storeName || !storeCode) {
    return NextResponse.json(
      { error: "Market location is incomplete" },
      { status: 400 }
    );
  }
  if (!mainDistributor) {
    return NextResponse.json(
      { error: "Main Distributor is required" },
      { status: 400 }
    );
  }
  if (used === null || refurb === null) {
    return NextResponse.json(
      { error: "Used and Refurbished portions must be 0-100" },
      { status: 400 }
    );
  }

  try {
    const sheets = getSheetsClient();
    const spreadsheetId = getSubmissionsSheetId();
    const range = getSubmissionsRange();
    const tabName = tabNameFromRange(range);

    await ensureSubmissionsTab(sheets, spreadsheetId, tabName);

    const timestamp = new Date().toISOString();
    const row = [
      timestamp,
      agentName,
      city,
      cluster,
      storeName,
      storeCode,
      distributorType || (mainDistributor === "Sicotel" ? "Sicotel" : "Others"),
      mainDistributor,
      used,
      refurb,
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [row] },
    });

    return NextResponse.json({ ok: true, timestamp });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to record submission", detail: message },
      { status: 500 }
    );
  }
}
