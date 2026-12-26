#!/usr/bin/env node
// Failure drills (IMP-M22-19, docs/specs/deployment/failure-drills.md): break one part of the local stack while a
// game is in progress, put that part back, touch nothing else, and check that the platform recovers by itself.
//
// Usage (repo root):  node scripts/failure-drills.mjs [--alerts] [--keep] [drill ...]      no drill named: all
//   --alerts  runs the monitoring too and holds each outage until its alert fires (about two minutes a drill)
//   --keep    leaves the stack running afterwards
// Needs what recovery-test.mjs needs: Docker, Node 22, turnbase-game-tictactoe/node_modules/ws, the :dev images and
// target/seed-bundles (scripts/seed-bundles.sh). The stack's ports must be free. It uses a Compose project of its own.
import { TIC_TAC_TOE, api, connect, listen, login, move, sleep, startedGame, sync, until } from "./lib/players.mjs";
import { check, finish, log, stack, withEnvFile } from "./lib/stack.mjs";

const ALERTS = process.argv.includes("--alerts");
const KEEP = process.argv.includes("--keep");
/** Longer than the 10 s ownership lease, so the platform has lost its rooms by the end of it. */
const HOLD_S = 20;
/** The longest a request may take while something it needs is down. */
const ANSWER_MS = 8000;
/** From the repair until both players are back in their game. */
const RECOVER_MS = 120000;
/** Back means still there after this long: the platform needs a few seconds to find that its lease is gone, and then
 *  restarts once, which disconnects whoever returned before that. */
const STAYS_MS = 6000;
/** The liveness probe's own timeout is 5 s; a healthy process must answer well within it. */
const LIVENESS_MS = 2000;

const { dc, docker, redis, services } = stack("turnbase-drills", ["docker-compose.yml", ...(ALERTS ? ["docker-compose.observability.yml"] : [])]);

/**
 * Kills a container's process from outside, as a crash or the kernel's out-of-memory killer would. `docker kill` is
 * no substitute: Docker takes it for an operator's stop and does not apply the restart policy.
 */
function crash(service) {
  const pid = docker("inspect", "-f", "{{.State.Pid}}", dc("ps", "-q", service));
  docker("run", "--rm", "--pid=host", "--network=none", "busybox:1.37", "kill", "-9", pid);
}
/**
 * Replaces a container by a new one at another address, as an update does. Something else holds the old address
 * meanwhile, or Docker might hand it to the new container and the drill would show nothing.
 */
function replace(service) {
  const address = () => docker("inspect", "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}", dc("ps", "-q", service));
  const network = docker("inspect", "-f", "{{range $name, $_ := .NetworkSettings.Networks}}{{$name}}{{end}}", dc("ps", "-q", service));
  const old = address();
  dc("stop", service);
  docker("network", "disconnect", network, dc("ps", "-aq", service));
  const holder = docker("run", "-d", "--rm", "--network", network, "--ip", old, "busybox:1.37", "sleep", "600");
  try { dc("up", "-d", "--no-deps", "--force-recreate", "--wait", service); } finally { docker("kill", holder); }
  if (address() === old) throw new Error(`${service} came back at the same address`);
}
const outage = (service, alert, needed = true) => ({
  break: () => dc("stop", "-t", "5", service), repair: () => dc("start", service), alert, needed,
});
/** The process is there and does not answer: what a network fault looks like. Nothing refuses a connection. */
const freeze = (service, alert, needed = true) => ({
  break: () => dc("pause", service), repair: () => dc("unpause", service), alert, needed,
});
const crashOf = (service) => ({ break: () => crash(service) });

// `needed`: a request that uses this part must be refused with 503, not merely answered.
const DRILLS = {
  "redis-stop": outage("redis", "RedisDown"),
  "redis-freeze": freeze("redis", "RedisDown"),
  "postgres-stop": outage("postgres", "PostgresDown"),
  "postgres-freeze": freeze("postgres", "PostgresDown"),
  "storage-stop": outage("object-store", null, false),
  "gamehost-stop": outage("gamehost", "ServiceDown", false),
  "gamehost-crash": crashOf("gamehost"),
  "sandbox-crash": crashOf("game-sandbox"),
  "platform-crash": crashOf("platform"),
  "platform-replace": { break: () => replace("platform") },
};

const isOpen = (x) => x && x.closed === null && x.ws.readyState === 1;

/** Back into the game as a browser does it: join the room again, open a socket, ask for the state. */
async function attach(player, game) {
  if (!isOpen(player.conn)) {
    const r = await api(player, "POST", `/api/rooms/${game.roomId}/participants`, { role: "PLAYER" }, ANSWER_MS);
    if (r.status >= 300) throw new Error(`rejoin ${player.name}: ${r.status} ${r.json?.type ?? ""}`);
    player.conn = await connect(player);
    player.conn.ws.on("error", () => {});
    listen(player.conn, game.roomId, game.sid);
    await sleep(500);
  }
  return sync(player.conn, game.sid);
}

async function timed(fn) {
  const t = Date.now();
  let status, error;
  try { status = await fn(); } catch (e) { error = e.message; }
  return { ms: Date.now() - t, status, error, text: `${error ?? status} after ${((Date.now() - t) / 1000).toFixed(1)} s` };
}

async function firing() {
  const r = await fetch("http://127.0.0.1:9091/api/v1/alerts").then((x) => x.json());
  return [...new Set(r.data.alerts.filter((a) => a.state === "firing").map((a) => a.labels.alertname))].sort();
}

/** What Alertmanager would tell a person: without the alerts it mutes as consequences of another. */
function told() {
  const alerts = JSON.parse(dc("exec", "-T", "alertmanager", "wget", "-qO-", "http://127.0.0.1:9093/api/v2/alerts?active=true&inhibited=false&silenced=false"));
  return [...new Set(alerts.map((a) => a.labels.alertname))].sort();
}

/** Plays whatever is left of the game, first free cell each time. Asks for no state: that is rate-limited. */
async function playOut(a, b, view, sid) {
  const board = [...view.board];
  const over = (m) => m.type === "GAME_OVER";
  while (!a.frames.some((f) => f.msg && over(f.msg))) {
    const mark = board.filter(Boolean).length % 2 === 0 ? "X" : "O";
    const [x, y] = mark === view.yourMark ? [a, b] : [b, a];
    const cell = board.findIndex((c) => !c);
    if (cell < 0) break;
    await move(x, y, sid, cell);
    board[cell] = mark;
    await sleep(300);
  }
  return a.wait(over, 5000).then(() => true, () => false);
}

const filled = (board) => board.map((c, i) => (c ? `${i}${c}` : "")).filter(Boolean).join(" ");

async function drill(name, spec, [alice, bob, carol, dave]) {
  log(`--- ${name}`);
  const game = await startedGame(alice, bob);
  [alice.conn, bob.conn] = [game.h, game.g];
  for (const p of [alice, bob]) p.conn.ws.on("error", () => {});
  const first = await sync(alice.conn, game.sid);
  const [x, o] = first.yourMark === "X" ? [alice, bob] : [bob, alice];
  await move(x.conn, o.conn, game.sid, 0);
  await move(o.conn, x.conn, game.sid, 3);
  const before = filled((await sync(alice.conn, game.sid)).board);

  const tBroken = Date.now();
  spec.break();
  if (spec.repair) {
    await sleep(1500);
    // Several at once: one slow answer can hide behind a free thread, eight cannot.
    const answers = await Promise.all(Array.from({ length: 8 }, () => timed(async () =>
      (await api(carol, "POST", "/api/rooms", { gameId: TIC_TAC_TOE, visibility: "PUBLIC", spectatingEnabled: false }, 70000)).status)));
    const slowest = answers.reduce((a, b) => (a.ms > b.ms ? a : b));
    check(slowest.ms <= ANSWER_MS, `${name}: a request is answered within ${ANSWER_MS / 1000} s during the outage`, slowest.text);
    if (spec.needed) check(answers.every((a) => a.status === 503), `${name}: it says 503, try again later`, answers.map((a) => a.error ?? a.status).join(" "));
    const live = await timed(async () => (await fetch("http://127.0.0.1:8081/actuator/health/liveness", { signal: AbortSignal.timeout(10000) })).status);
    check(live.status === 200 && live.ms <= LIVENESS_MS, `${name}: the platform itself still answers as alive`, live.text);
    // A move made now may be lost (FR-ROUTE-003), never half-applied.
    if (isOpen(x.conn)) {
      const heard = (m) => (m.type === "GAME_EVENT" && m.payload?.cell === 1) || (m.type === "ERROR" && m.payload?.code === "ACTION_REJECTED");
      const [moved, state] = await Promise.all([
        timed(async () => {
          x.conn.cmd(`/app/game.${game.sid}.action`, "SUBMIT_ACTION", { cell: 1 });
          return (await x.conn.wait(heard, ANSWER_MS)).msg.payload.code ?? "played";
        }),
        timed(async () => { try { await sync(o.conn, game.sid); return "state"; } catch (e) { if (/timeout/.test(e.message)) throw e; return e.message; } }),
      ]);
      check(!moved.error, `${name}: a move is played or refused`, moved.text);
      check(!state.error, `${name}: a request for the state is answered`, state.text);
    }
    if (ALERTS && spec.alert) {
      const seen = await until(async () => (await firing()).includes(spec.alert), 150000, 2000);
      check(!!seen, `${name}: alert ${spec.alert} fires`, `${Math.round((Date.now() - tBroken) / 1000)} s after the fault`);
      const heard = await until(() => { const t = told(); return t.join() === spec.alert && t; }, 10000, 1000);
      check(!!heard, `${name}: it is the only alert a person is told`, (heard || told()).join(" "));
    }
    await sleep(Math.max(0, HOLD_S * 1000 - (Date.now() - tBroken)));
    spec.repair();
  }

  const tRepaired = spec.repair ? Date.now() : tBroken;
  let last = "";
  let back = 0;
  const boards = await until(async () => {
    try {
      const both = [await attach(alice, game), await attach(bob, game)];
      back = Math.round((Date.now() - tRepaired) / 1000);
      await sleep(STAYS_MS);
      if (isOpen(alice.conn) && isOpen(bob.conn)) return both;
      last = "back, and disconnected again";
    } catch (e) { last = e.message; }
    return null;
  }, RECOVER_MS, 3000); // a state request is allowed once per 3 s
  if (!check(!!boards, `${name}: both players are back in their game, nobody touched anything else`, boards ? `${back} s` : last)) return false;
  const after = filled(boards[0].board);
  check(after === before || after === filled(["X", "X", "", "O", "", "", "", "", ""]), `${name}: no earlier move is lost`, `before "${before}", after "${after}"`);
  check(await playOut(alice.conn, bob.conn, boards[0], game.sid), `${name}: the game can be played to its end`);

  const next = await until(async () => { try { return await startedGame(carol, dave); } catch (e) { last = e.message; return null; } }, 60000, 2000);
  check(!!next, `${name}: a new game starts`, next ? "" : last);
  const healthy = await until(() => services().every((s) => (s.State === "running" && s.Health !== "unhealthy" && s.Health !== "starting") || (s.State === "exited" && s.ExitCode === 0)), 90000);
  check(!!healthy, `${name}: every service is healthy`, healthy ? "" : services().filter((s) => s.State !== "running" || s.Health === "unhealthy").map((s) => `${s.Service} ${s.State} ${s.Health}`).join(", "));
  if (ALERTS) check(!!(await until(async () => (await firing()).length === 0, 180000, 2000)), `${name}: every alert clears`);

  for (const [p, room] of [[alice, game.roomId], [bob, game.roomId], [carol, next?.roomId], [dave, next?.roomId]]) {
    if (room) await api(p, "DELETE", `/api/rooms/${room}/participants/me`, undefined, ANSWER_MS).catch(() => {});
  }
  for (const c of [alice.conn, bob.conn, next?.h, next?.g]) c?.ws.close();
  return true;
}

async function main() {
  const named = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const unknown = named.filter((n) => !DRILLS[n]);
  if (unknown.length) throw new Error(`no such drill: ${unknown.join(", ")}; there are ${Object.keys(DRILLS).join(", ")}`);
  try {
    log("starting a clean stack");
    dc("down", "-v");
    dc("up", "-d", "--wait", "--wait-timeout", "300");
    await until(() => Number(redis("scard", "hosts")) >= 1, 90000);
    const players = [];
    for (const n of ["alice", "bob", "carol", "dave"]) players.push(await login(n));
    for (const name of named.length ? named : Object.keys(DRILLS)) {
      const ok = await drill(name, DRILLS[name], players).catch((e) => check(false, `${name}: ${e.message}`));
      if (!ok) { log("the stack did not recover; the drills after this one would only repeat that"); break; }
      await sleep(2000);
    }
  } finally {
    if (!KEEP) { try { dc("down", "-v"); } catch { /* nothing to stop */ } }
  }
}
withEnvFile(main).then(() => finish("FAILURE DRILLS")).catch((e) => { console.error("ERROR: " + (e?.stack ?? e)); process.exit(2); });
