import { build } from "vite";
import { writeFile, rm } from "node:fs/promises";

// Build only the browser bundle: never publish the server, migrations or secrets.
await build({
  mode: "pages",
  base: "/Cortexa_Atlas_v1/",
  plugins: [{
    name: "pages-preview-html",
    transformIndexHtml: html => html.replace(/<link rel="manifest"[^>]*>/g, ""),
  }],
});
await writeFile("dist/public/.nojekyll", "");
// The server PWA assumes root-scoped routes. Preview uses hash routes instead.
await rm("dist/public/sw.js", { force: true });
await rm("dist/public/manifest.json", { force: true });
