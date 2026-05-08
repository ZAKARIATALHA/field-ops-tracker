import { NextResponse } from "next/server";
import {
  getSheetsClient,
  getMasterSheetId,
  getStoresRange,
} from "@/lib/google";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export type StoreRow = {
  city: string;
  cluster: string;
  storeName: string;
  storeCode: string;
};

function normalizeHeader(s: string) {
  return s.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

export async function GET() {
  try {
    const sheets = getSheetsClient();
    const spreadsheetId = getMasterSheetId();
    const range = getStoresRange();

    const res = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
    });

    const values = res.data.values || [];
    if (values.length < 2) {
      return NextResponse.json({ stores: [] satisfies StoreRow[] });
    }

    const header = values[0].map((h) => normalizeHeader(String(h ?? "")));
    const idx = {
      city: header.indexOf("city"),
      cluster: header.indexOf("cluster"),
      storeName:
        header.indexOf("storename") !== -1
          ? header.indexOf("storename")
          : header.indexOf("name"),
      storeCode:
        header.indexOf("storecode") !== -1
          ? header.indexOf("storecode")
          : header.indexOf("code"),
    };

    if (
      idx.city < 0 ||
      idx.cluster < 0 ||
      idx.storeName < 0 ||
      idx.storeCode < 0
    ) {
      return NextResponse.json(
        {
          error:
            "Sheet headers must include City, Cluster, StoreName, StoreCode",
          headers: values[0],
        },
        { status: 500 }
      );
    }

    const stores: StoreRow[] = values
      .slice(1)
      .map((row) => ({
        city: String(row[idx.city] ?? "").trim(),
        cluster: String(row[idx.cluster] ?? "").trim(),
        storeName: String(row[idx.storeName] ?? "").trim(),
        storeCode: String(row[idx.storeCode] ?? "").trim(),
      }))
      .filter((r) => r.city && r.cluster && r.storeName && r.storeCode);

    return NextResponse.json({ stores });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Failed to load stores", detail: message },
      { status: 500 }
    );
  }
}
