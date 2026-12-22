// Usage: bun scripts/images/social.ts
// Cuts the cover frame of every 3D event to a 1200x630 JPG in public/img/social and notes it in app/assets/scenes.json.
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import sharp from "sharp";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT_DIR = join(ROOT, "public/img/social");
const MANIFEST = join(ROOT, "app/assets/scenes.json");

const stills: Record<
  string,
  { cover: number; social?: string; frames: { src: string; sm: string }[] }
> = JSON.parse(readFileSync(MANIFEST, "utf8"));

mkdirSync(OUT_DIR, { recursive: true });
const used = new Set<string>();
for (const [id, still] of Object.entries(stills)) {
  const image = await sharp(
    join(ROOT, "public", still.frames[still.cover]!.src)
  )
    .resize(1200, 630, { fit: "cover" })
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  const hash = createHash("sha256").update(image).digest("hex").slice(0, 8);
  const file = `${id}-${hash}.jpg`;
  writeFileSync(join(OUT_DIR, file), image);
  used.add(file);
  still.social = `/img/social/${file}`;
}
for (const file of readdirSync(OUT_DIR))
  if (file.endsWith(".jpg") && !used.has(file)) rmSync(join(OUT_DIR, file));
writeFileSync(
  MANIFEST,
  await format(JSON.stringify(stills), { parser: "json" })
);
console.log(`social: ${used.size} images`);
