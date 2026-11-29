// Deploy the Worker, then push runtime secrets from build variables.
// Cloudflare Workers Builds passes Build "Variables and secrets" as env vars here.
import { execSync } from "node:child_process";
import { writeFileSync, rmSync, readFileSync } from "node:fs";

// Stamp the short commit SHA into the page (shown as "build xxxxxxx" bottom-left of the drive screen).
let sha = (process.env.WORKERS_CI_COMMIT_SHA || "").trim();
if (!sha) try { sha = execSync("git rev-parse HEAD").toString().trim() } catch {}
const html = "public/index.html", page = readFileSync(html, "utf8");
writeFileSync(html, page.replace("__BUILD__", sha ? sha.slice(0, 7) : "dev"));
try {
  execSync("npx wrangler deploy", { stdio: "inherit" });
} finally {
  writeFileSync(html, page);
}

const NAMES = ["DASH_PASSWORD", "SESSION_SECRET", "CALENDARS", "TODOIST_TOKEN", "MASSDOT_WZ_KEY", "HOME_ADDRESS"];
const secrets = Object.fromEntries(NAMES.filter(n => process.env[n]?.trim()).map(n => [n, process.env[n].trim()]));
if (!Object.keys(secrets).length) {
  console.log("No secret build variables set; skipping secret upload.");
} else {
  const file = ".secrets.tmp.json";
  writeFileSync(file, JSON.stringify(secrets), { mode: 0o600 });
  try {
    execSync(`npx wrangler secret bulk ${file}`, { stdio: "inherit" });
    console.log(`Uploaded secrets: ${Object.keys(secrets).join(", ")}`);
  } finally {
    rmSync(file, { force: true });
  }
}
