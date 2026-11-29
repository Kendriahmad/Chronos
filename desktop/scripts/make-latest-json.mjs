// Builds the `latest.json` manifest that the in-app updater reads.
//
//   node scripts/make-latest-json.mjs 2.1.2 "Fixed alarm ring volume"
//
// Reads the signature produced by `tauri build` next to the NSIS installer and
// writes latest.json into desktop/. Upload BOTH files to the GitHub release:
//   - Chronos_<version>_x64-setup.exe
//   - latest.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const version = process.argv[2];
const notes = process.argv[3] || "";

if (!version) {
  console.error("usage: node scripts/make-latest-json.mjs <version> [notes]");
  process.exit(1);
}

const artifact = `Chronos_${version}_x64-setup.exe`;
const bundleDir = join(root, "src-tauri", "target", "release", "bundle", "nsis");
const sigPath = join(bundleDir, `${artifact}.sig`);

if (!existsSync(sigPath)) {
  console.error(`missing signature: ${sigPath}`);
  console.error("run `npm run tauri build` with TAURI_SIGNING_PRIVATE_KEY_PATH set");
  process.exit(1);
}

const signature = readFileSync(sigPath, "utf8").trim();
const base = `https://github.com/Kendriahmad/Chronos/releases/download/v${version}`;

const manifest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature,
      url: `${base}/${artifact}`,
    },
  },
};

const out = join(root, "latest.json");
writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`wrote ${out}`);
console.log(JSON.stringify(manifest, null, 2));
