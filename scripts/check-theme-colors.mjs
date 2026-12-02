// Lists colours that bypass the website colour theme (globals.css --t-* variables).
// Run:  node scripts/check-theme-colors.mjs        (it only reads files, changes nothing)
import fs from "node:fs";
import path from "node:path";

const OLD = "E9DDC3|EFE5CE|F2E8D2|FBF6E8|F6EEDB|F3E9D2|EFE3C8|E3D6B8|D8C9A6|3B2F1E|5A4A32|6B5A40|7A6A50|B0A080|DC2626|B91C1C|991B1B|FEE9E9|FBB6B6|F87171|F6D9A8|4A3B26|E8DABB|EBDFC6|F0DDB5";
const re = new RegExp("#(" + OLD + ")(?![0-9A-Fa-f])", "gi");
const SKIP = /(admin|[\\/]api[\\/]|[\\/]login|[\\/]register|forgot-password|_lib[\\/]|globals\.css|emailTemplates)/;
const found = {};

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (SKIP.test(p)) continue;
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx|css)$/.test(e.name)) {
      const hits = (fs.readFileSync(p, "utf8").match(re) || []).length;
      if (hits) found[p] = hits;
    }
  }
}
walk("app");
const rows = Object.entries(found).sort((a, b) => b[1] - a[1]);
if (!rows.length) console.log("OK: no old brown/red colours left in themed pages.");
for (const [f, n] of rows) console.log(String(n).padStart(4), f);
