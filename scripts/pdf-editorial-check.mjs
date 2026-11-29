import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const entry = path.join(__dirname, "pdf-editorial-entry.jsx");
const outfile = path.join(__dirname, ".cache-editorial-sample.mjs");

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
const result = await mod.run(root);
console.log(JSON.stringify(result, null, 2));
