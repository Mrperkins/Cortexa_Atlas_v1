import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { cp, mkdir, readFile, rm } from "fs/promises";

// Server dependencies bundled to reduce openat(2) syscalls and cold-start cost.
const allowlist = [
  "@google/generative-ai",
  "axios",
  "connect-pg-simple",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

async function buildAll() {
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();

  console.log("building server...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter((dep) => !allowlist.includes(dep));

  await esbuild({
    entryPoints: ["server/index.ts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: "dist/index.cjs",
    define: {
      "process.env.NODE_ENV": '"production"',
      // The CommonJS migration loader uses __dirname. Native source keeps import.meta.url.
      "import.meta.url": "undefined",
    },
    minify: true,
    external: externals,
    logLevel: "info",
  });

  // Checked SQL migrations are runtime inputs. Keep them beside the production
  // server artifact so the fail-closed migration runner never relies on source files.
  await mkdir("dist/migrations", { recursive: true });
  await cp("migrations", "dist/migrations", {
    recursive: true,
    filter: source => source.endsWith(".sql") || !source.includes("."),
  });
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
