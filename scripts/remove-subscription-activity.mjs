// Removes the old "subscription-activity" document (the saved "Total buyers" number)
// from the SiteSettings collection. Only that one document is touched.
//
// Step 1 (safe preview, deletes nothing):
//   node scripts/remove-subscription-activity.mjs
// Step 2 (really delete):
//   node scripts/remove-subscription-activity.mjs --delete
//
// It reads MONGODB_URI from .env.local (or from the environment).
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const KEY = "subscription-activity";
const reallyDelete = process.argv.includes("--delete");

function loadEnvFile(file) {
  const full = path.resolve(process.cwd(), file);
  if (!fs.existsSync(full)) return;
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2];
    if (/^(".*"|'.*')$/.test(value)) value = value.slice(1, -1);
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("ERROR: MONGODB_URI not found. Run this from the project folder (where .env.local is).");
  process.exit(1);
}

try {
  await mongoose.connect(uri);
  const collection = mongoose.connection.db.collection("sitesettings");
  const doc = await collection.findOne({ key: KEY });

  if (!doc) {
    console.log(`Nothing to remove: no "${KEY}" document found in sitesettings.`);
  } else if (!reallyDelete) {
    console.log(`Found "${KEY}" document (totalBuyers: ${doc.totalBuyers}).`);
    console.log("Preview only, nothing deleted. To delete run:");
    console.log("  node scripts/remove-subscription-activity.mjs --delete");
  } else {
    const result = await collection.deleteOne({ key: KEY });
    console.log(`Deleted ${result.deletedCount} document ("${KEY}").`);
  }
} catch (error) {
  console.error("ERROR:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
