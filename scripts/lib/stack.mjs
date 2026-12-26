// A Compose stack of its own for a test that breaks things: it deletes its volumes, so it must never share a
// project with the stack you use.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const COMPOSE_DIR = resolve(ROOT, "turnbase-platform/deploy/compose");
const ENV_FILE = resolve(COMPOSE_DIR, ".env");

/** `files` are Compose files; a bare name is one of turnbase-platform's own. */
export function stack(project, files) {
  const base = ["compose", "-p", project, ...files.flatMap((f) => ["-f", resolve(COMPOSE_DIR, f)])];
  const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const dc = (...args) => docker(...base, ...args);
  return {
    docker,
    dc,
    redis: (...a) => dc("exec", "-T", "redis", "sh", "-c", `REDISCLI_AUTH="$TURNBASE_REDIS_PASSWORD" redis-cli ${a.map((x) => `'${x}'`).join(" ")}`),
    sql: (q) => dc("exec", "-T", "postgres", "sh", "-c", `PGPASSWORD="$POSTGRES_PASSWORD" psql -At -U turnbase_owner -d turnbase -c "${q}"`),
    services: () => dc("ps", "-a", "--format", "json").split("\n").filter(Boolean).map((l) => JSON.parse(l)),
  };
}

/** Runs `fn` with a git-ignored .env in place, writing throwaway credentials when there is none. */
export async function withEnvFile(fn) {
  const created = !existsSync(ENV_FILE);
  if (created) {
    writeFileSync(ENV_FILE, [
      "TURNBASE_DB_OWNER_PASSWORD=rec-owner-pw", "TURNBASE_DB_APP_PASSWORD=rec-app-pw", "TURNBASE_DB_MONITOR_PASSWORD=rec-monitor-pw", "TURNBASE_REDIS_PASSWORD=rec-redis-pw",
      "OBJECT_STORE_ADMIN_ACCESS_KEY=rec-store-admin", "OBJECT_STORE_ADMIN_SECRET_KEY=rec-store-admin-secret",
      "TURNBASE_ARTIFACT_STORE_ACCESS_KEY=rec-platform", "TURNBASE_ARTIFACT_STORE_SECRET_KEY=rec-platform-secret",
      "TURNBASE_GAMEHOST_ARTIFACT_STORE_ACCESS_KEY=rec-gamehost", "TURNBASE_GAMEHOST_ARTIFACT_STORE_SECRET_KEY=rec-gamehost-secret",
      "TURNBASE_ADMIN_USERNAME=rec-admin", "TURNBASE_ADMIN_PASSWORD=rec-admin-pw", "",
    ].join("\n"));
  }
  try {
    return await fn();
  } finally {
    if (created) rmSync(ENV_FILE, { force: true });
  }
}

const failures = [];
export const log = (m) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${m}`);
export function check(ok, what, detail = "") {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${detail ? "  (" + detail + ")" : ""}`);
  if (!ok) failures.push(what);
  return ok;
}
/** Prints the verdict and ends the process with 1 when any check failed. */
export function finish(name) {
  if (failures.length) { console.error(`\nFAILED (${failures.length}): ${failures.join("; ")}`); process.exit(1); }
  console.log(`\n${name} PASSED`);
  process.exit(0);
}
