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
  usedPhonesPortion?: number;
  refurbishedPhonesPortion?: number;
};

const DISTRIBUTORS = ["Distributor A", "Distributor B", "Multiple", "Independent"];

function clampPercent(n: unknown): number | null {
  const v = typeof n === "string" ? Number(n) : (n as number);
  if (typeof v !== "number" || Number.isNaN(v)) return null;
  if (v < 0 || v > 100) return null;
  return v;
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
  if (!DISTRIBUTORS.includes(mainDistributor)) {
    return NextResponse.json(
      { error: "Invalid Main Distributor" },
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

    const timestamp = new Date().toISOString();
    const row = [
      timestamp,
      agentName,
      city,
      cluster,
      storeName,
      storeCode,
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
