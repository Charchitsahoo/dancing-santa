// Copies MediaPipe's WebAssembly runtime from node_modules into public/, so the browser loads it
// from our own origin (same version as the JS package, served from Vercel's CDN, no third party).
// Runs after `npm install` (see "postinstall" in package.json). Safe to run repeatedly.
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join(root, "public", "mediapipe", "wasm");
const files = ["vision_wasm_internal.js", "vision_wasm_internal.wasm"];

if (!existsSync(from)) {
  console.warn("[mediapipe] @mediapipe/tasks-vision is not installed yet; skipping asset copy.");
  process.exit(0);
}

mkdirSync(to, { recursive: true });
for (const file of files) {
  const src = join(from, file);
  const dest = join(to, file);
  if (!existsSync(src)) {
    console.error(`[mediapipe] Missing ${src}. The package layout may have changed.`);
    process.exit(1);
  }
  if (!existsSync(dest) || statSync(dest).size !== statSync(src).size) {
    copyFileSync(src, dest);
    console.log(`[mediapipe] copied ${file}`);
  }
}
