import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const websiteDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(websiteDir, "..");
const publicMedia = path.join(websiteDir, "public", "media");

const copies = [
  [path.join(repoRoot, "assets", "brand"), path.join(publicMedia, "brand")],
  [path.join(repoRoot, "docs", "media"), path.join(publicMedia, "demos")],
  [path.join(repoRoot, "themes", "aresta-light", "backgrounds"), path.join(publicMedia, "wallpapers", "light")],
  [path.join(repoRoot, "themes", "aresta-dark", "backgrounds"), path.join(publicMedia, "wallpapers", "dark")]
];

const ignoredDemos = new Set(["animations.gif"]);

fs.rmSync(publicMedia, { recursive: true, force: true });
fs.mkdirSync(publicMedia, { recursive: true });

for (const [src, dst] of copies) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source asset directory: ${src}`);
  }
  const isDemos = dst.endsWith(path.sep + "demos");
  fs.cpSync(src, dst, {
    recursive: true,
    force: true,
    filter: (sourcePath) => !isDemos || !ignoredDemos.has(path.basename(sourcePath))
  });
}

console.log("Synced Aresta assets to website/public/media");
