import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve, relative } from "node:path";
export const sourceRoots = [
  "react/src",
  "react/public",
  "frontend/js",
  "frontend/css",
  "frontend/assets",
  "react/index.html",
  "react/vite.config.ts",
  "react/sourceFingerprint.mjs",
  "react/tsconfig.json",
  "package.json",
  "package-lock.json",
];
export function sourceFingerprint(root) {
  const files = {};
  function visit(path) {
    let stat;
    try {
      stat = statSync(path);
    } catch {
      return;
    }
    if (stat.isDirectory()) for (const name of readdirSync(path).sort()) visit(resolve(path, name));
    else if (stat.isFile())
      files[relative(root, path).replaceAll("\\", "/")] = createHash("sha256")
        .update(readFileSync(path))
        .digest("hex");
  }
  for (const entry of sourceRoots) visit(resolve(root, entry));
  return files;
}
