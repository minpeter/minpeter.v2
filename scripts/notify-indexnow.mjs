#!/usr/bin/env node
/**
 * Notifies IndexNow (Bing / Copilot / Naver Search) of updated minpeter.com & PETERMADE URLs.
 * Run AFTER deploying changes to production: `pnpm indexnow` (or `--dry-run` to preview).
 */

const HOST = "minpeter.com";
const KEY = "e7a4b9c2d1f8403e9a5c7b2d6f1e8a34";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const ENDPOINT = "https://api.indexnow.org/indexnow";

const DEFAULT_URLS = [
  `https://${HOST}/`,
  `https://${HOST}/products`,
  `https://${HOST}/en/products`,
  `https://${HOST}/ja/products`,
  `https://${HOST}/products/skateboard-stand`,
  `https://${HOST}/en/products/skateboard-stand`,
  `https://${HOST}/ja/products/skateboard-stand`,
  `https://${HOST}/products/maru60`,
  `https://${HOST}/en/products/maru60`,
  `https://${HOST}/ja/products/maru60`,
  `https://${HOST}/blog/no-drill-skateboard-storage-guide`,
  `https://${HOST}/blog/skateboard-floor-stand-design-and-buying-guide`,
];

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const rawUrlArgs = args.filter((arg) => arg !== "--dry-run");

for (const candidate of rawUrlArgs) {
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    console.error(`Invalid URL argument: ${candidate}`);
    process.exit(1);
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== HOST) {
    console.error(`URL must use https://${HOST}/...: received ${candidate}`);
    process.exit(1);
  }
}

const urlList = rawUrlArgs.length > 0 ? rawUrlArgs : DEFAULT_URLS;

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: KEY_LOCATION,
  urlList,
};

if (dryRun) {
  console.log(JSON.stringify(payload, null, 2));
  process.exit(0);
}

const keyCheck = await fetch(KEY_LOCATION);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== KEY) {
  console.error(
    `IndexNow key file is not live yet at ${KEY_LOCATION} (status ${keyCheck.status}). Deploy first, then re-run.`
  );
  process.exit(1);
}

const response = await fetch(ENDPOINT, {
  body: JSON.stringify(payload),
  headers: { "Content-Type": "application/json; charset=utf-8" },
  method: "POST",
});

console.log(
  `IndexNow submitted ${urlList.length} URLs → HTTP ${response.status} ${response.statusText}`
);
if (!response.ok) {
  console.error(await response.text());
  process.exit(1);
}
