// Scripted players for the tests that stop parts of the local stack (recovery-test.mjs, failure-drills.mjs).
// They use only what a browser uses: the REST API with a session cookie, and STOMP over a WebSocket.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { request as httpRequest } from "node:http";

const require = createRequire(new URL("../../turnbase-game-tictactoe/package.json", import.meta.url));
const WebSocket = require("ws");

export const TIC_TAC_TOE = "2cc66e36-52e6-4144-9a10-09d09c982ce4";
const HOST = "turnbase.localhost:8080";
const ADDRESS = "127.0.0.1:8080";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Polls `fn` until it answers something truthy, and answers that; `null` when `ms` have passed. */
export async function until(fn, ms, every = 1000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const last = await fn();
    if (last) return last;
    await sleep(every);
  }
  return null;
}

/** node:http, not fetch: fetch will not send a Host header of our choosing, and the platform is routed by it. */
export function api(actor, method, path, body, timeoutMs = 0) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : undefined;
    const req = httpRequest(`http://${ADDRESS}${path}`, {
      method,
      headers: { Host: HOST, ...(actor.cookie ? { Cookie: actor.cookie } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) } : {}) },
    }, (res) => {
      let t = "";
      res.on("data", (d) => (t += d));
      res.on("error", reject);
      res.on("end", () => {
        let json = null;
        try { json = t ? JSON.parse(t) : null; } catch { /* not JSON */ }
        resolve({ status: res.statusCode, json, res });
      });
    });
    if (timeoutMs) req.setTimeout(timeoutMs, () => req.destroy(new Error(`no answer in ${timeoutMs} ms`)));
    req.on("error", reject);
    req.end(data);
  });
}

export const cookieOf = (res) => (res.headers["set-cookie"] ?? []).map((c) => c.split(";")[0]).join("; ");

export async function login(name) {
  // The local seeder runs after readiness; a login before it has created the user is refused. Retry briefly.
  for (let i = 0; ; i++) {
    const a = { name };
    const r = await api(a, "POST", "/api/auth/login", { usernameOrEmail: name, password: "password" });
    if (r.status < 300) { a.cookie = cookieOf(r.res); return a; }
    if (i >= 30) throw new Error(`login ${name}: ${r.status}`);
    await sleep(1000);
  }
}

export function connect(actor) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://${ADDRESS}/ws`, { headers: { Cookie: actor.cookie, Origin: `http://${HOST}`, Host: HOST } });
    const c = { ws, frames: [], waiters: [], closed: null };
    ws.on("open", () => { ws.send("CONNECT\naccept-version:1.2\nheart-beat:10000,10000\n\n\0"); c.hb = setInterval(() => ws.readyState === 1 && ws.send("\n"), 4000); });
    ws.on("error", reject);
    ws.on("close", (code) => { clearInterval(c.hb); c.closed = code; reject(new Error(`socket closed: ${code}`)); });
    ws.on("message", (d) => {
      for (const raw of String(d).split("\0")) {
        const text = raw.replace(/^\n+/, ""); if (!text) continue;
        const [head, ...rest] = text.split("\n\n");
        const [command] = head.split("\n");
        let msg = null; try { msg = JSON.parse(rest.join("\n\n")); } catch { /* no body */ }
        const f = { command, msg };
        if (command === "CONNECTED") resolve(c);
        c.frames.push(f); c.waiters = c.waiters.filter((w) => !w(f));
      }
    });
    c.sub = (d) => ws.send(`SUBSCRIBE\nid:${randomUUID()}\ndestination:${d}\n\n\0`);
    c.cmd = (d, type, payload = {}) => ws.send(`SEND\ndestination:${d}\ncontent-type:application/json\n\n${JSON.stringify({ type, correlationId: randomUUID(), payload })}\0`);
    c.wait = (pred, ms = 20000) => {
      const hit = c.frames.find((f) => f.msg && pred(f.msg));
      if (hit) return Promise.resolve(hit);
      return new Promise((res, rej) => {
        const to = setTimeout(() => rej(new Error("timeout waiting for frame")), ms);
        c.waiters.push((f) => { if (f.msg && pred(f.msg)) { clearTimeout(to); res(f); return true; } return false; });
      });
    };
  });
}

/** Subscribes a connection to its room, its private queues and, when there is one, its game. */
export function listen(x, roomId, sid) {
  x.sub(`/topic/room.${roomId}`);
  x.sub("/user/queue/errors");
  x.sub("/user/queue/game");
  if (sid) x.sub(`/topic/game.${sid}`);
}

/** A room with two players and a started game; returns the connected players and the session id. */
export async function startedGame(host, guest) {
  const created = await api(host, "POST", "/api/rooms", { gameId: TIC_TAC_TOE, visibility: "PUBLIC", spectatingEnabled: false });
  const roomId = created.json?.roomId ?? created.json?.room?.roomId;
  if (!roomId) throw new Error(`${host.name} create room: ${created.status}`);
  const j = await api(guest, "POST", `/api/rooms/${roomId}/participants`, { role: "PLAYER" });
  if (j.status !== 201) throw new Error(`${guest.name} join: ${j.status}`);
  const [h, g] = await Promise.all([connect(host), connect(guest)]);
  for (const x of [h, g]) listen(x, roomId);
  await sleep(500);
  g.cmd(`/app/room.${roomId}.member`, "TOGGLE_READY", { ready: true });
  await h.wait((m) => m.type === "READINESS_CHANGED");
  h.cmd(`/app/room.${roomId}.host`, "START_GAME");
  const sid = (await h.wait((m) => m.type === "GAME_STARTED", 60000)).msg.payload.sessionId;
  for (const x of [h, g]) x.sub(`/topic/game.${sid}`);
  await sleep(500);
  return { roomId, sid, h, g };
}

export async function sync(x, sid) {
  x.frames = x.frames.filter((f) => f.msg?.type !== "GAME_SYNC" && f.msg?.type !== "ERROR");
  x.cmd(`/app/game.${sid}.sync`, "REQUEST_GAME_SYNC");
  const { msg } = await x.wait((m) => m.type === "GAME_SYNC" || m.type === "ERROR", 10000);
  if (msg.type === "ERROR") throw new Error(`sync: ${msg.payload.code}`);
  return msg.payload.view;
}

export async function move(x, other, sid, cell) {
  x.cmd(`/app/game.${sid}.action`, "SUBMIT_ACTION", { cell });
  await other.wait((m) => m.type === "GAME_EVENT" && m.payload?.type === "move" && m.payload.cell === cell && m.sessionId === sid);
}
