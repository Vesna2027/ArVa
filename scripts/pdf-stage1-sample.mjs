/**
 * Сборка и генерация образца PDF этапа 1 (не для продакшена).
 * Запуск: node scripts/pdf-stage1-sample.mjs
 */
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const entry = path.join(__dirname, "pdf-stage1-entry.jsx");
const outfile = path.join(__dirname, ".cache-stage1-sample.mjs");

await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile,
  jsx: "automatic",
  packages: "external",
  logLevel: "warning"
});

const mod = await import(pathToFileURL(outfile).href + "?t=" + Date.now());
const result = await mod.run();
console.log("OK", result.outFile);
console.log("bytes", result.bytes);
console.log("hasImage", result.hasImage);
