import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const entry = path.join(__dirname, "generate-audit-report.jsx");
const outfile = path.join(__dirname, ".cache-audit-report.mjs");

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

await import(pathToFileURL(outfile).href + "?t=" + Date.now());
