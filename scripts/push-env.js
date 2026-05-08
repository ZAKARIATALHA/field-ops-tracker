#!/usr/bin/env node
/* One-shot helper: push env vars from .env.local to Vercel project (production). */
const fs = require("fs");
const { spawnSync } = require("child_process");

const TOKEN = process.env.VERCEL_TOKEN;
if (!TOKEN) {
  console.error("VERCEL_TOKEN env var required");
  process.exit(1);
}

const text = fs.readFileSync(".env.local", "utf8");
const entries = [];
for (const raw of text.split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const m = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
  if (!m) continue;
  const name = m[1];
  const value = m[2];
  if (!value) continue;
  entries.push({ name, value });
}

console.log(`Pushing ${entries.length} env vars to Vercel (production)`);

for (const { name, value } of entries) {
  process.stdout.write(`  ${name}: `);
  const res = spawnSync(
    "npx --yes vercel@latest env add " +
      name +
      " production --token " +
      TOKEN +
      " --force",
    { input: value, encoding: "utf8", shell: true }
  );
  const out = (res.stdout || "") + (res.stderr || "");
  if (res.status === 0) {
    console.log("OK");
  } else {
    console.log("FAILED (code " + res.status + ")");
    console.log(out);
  }
}
