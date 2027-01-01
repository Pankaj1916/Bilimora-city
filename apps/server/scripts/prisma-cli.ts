import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";

loadDotenv({ path: resolve(process.cwd(), "../../.env") });
loadDotenv({ path: resolve(process.cwd(), ".env") });

const prismaCli = [
  resolve(process.cwd(), "node_modules/prisma/build/index.js"),
  resolve(process.cwd(), "../../node_modules/prisma/build/index.js"),
].find(existsSync);
if (!prismaCli) throw new Error("Could not locate the installed Prisma CLI entry point");

const result = spawnSync(process.execPath, [prismaCli, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
});

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
