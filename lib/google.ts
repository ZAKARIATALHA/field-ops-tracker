import { google } from "googleapis";
import type { sheets_v4 } from "googleapis";

let cachedClient: sheets_v4.Sheets | null = null;

function parseServiceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error("Missing GOOGLE_SERVICE_ACCOUNT_JSON env var");
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed.private_key && typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return parsed;
  } catch (err) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON");
  }
}

export function getSheetsClient(): sheets_v4.Sheets {
  if (cachedClient) return cachedClient;
  const credentials = parseServiceAccount();
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  cachedClient = google.sheets({ version: "v4", auth });
  return cachedClient;
}

export function getMasterSheetId(): string {
  const id = process.env.MASTER_SHEET_ID;
  if (!id) throw new Error("Missing MASTER_SHEET_ID env var");
  return id;
}

export function getSubmissionsSheetId(): string {
  const id = process.env.SUBMISSIONS_SHEET_ID || process.env.MASTER_SHEET_ID;
  if (!id) throw new Error("Missing SUBMISSIONS_SHEET_ID env var");
  return id;
}

export function getStoresRange(): string {
  return process.env.STORES_RANGE || "Stores!A:D";
}

export function getSubmissionsRange(): string {
  return process.env.SUBMISSIONS_RANGE || "Submissions!A:H";
}
