import { build } from "esbuild";
import { readFileSync, readdirSync, copyFileSync, mkdirSync } from "node:fs";
import { extname } from "node:path";
const mime: Record<string, string> = {
  ".js": "application/javascript",
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
const assets = Object.fromEntries(
  readdirSync("dist", { recursive: true, encoding: "utf8" })
    .filter((file) => mime[extname(file)] && !file.startsWith("server"))
    .map((file) => [
      "/" + file.replaceAll("\\", "/"),
      [mime[extname(file)], readFileSync("dist/" + file, "base64")],
    ]),
);
await build({
  entryPoints: ["hosting/worker.ts"],
  bundle: true,
  platform: "browser",
  format: "esm",
  outfile: "dist/server/index.js",
  minify: true,
  define: {
    ASSETS: JSON.stringify(assets),
    "process.env.NODE_ENV": '"production"',
  },
});
mkdirSync("dist/.openai", { recursive: true });
copyFileSync(".openai/hosting.json", "dist/.openai/hosting.json");
