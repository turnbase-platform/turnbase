// Two users create a room, join it and leave it, over REST only and without a pause: how fast can rooms be made, and
// how long does a request wait for the database? No game is started, so no Game Host is needed.
// Usage: loadtest/room-churn.sh (it starts the stack), or k6 run loadtest/scenarios/room-churn.js
// Env: LEVELS (pairs per step: 16,64,128), STEP_SECONDS, SETTLE_SECONDS; see lib/config.js.
import { m, ok, fail, stepper, stepTags, thresholds } from '../lib/metrics.js';
import { cfg } from '../lib/config.js';
import { getPair } from '../lib/pair.js';
import { errorCode } from '../lib/player.js';
import { envList, levelStages, levelSegments, baseOptions, vuScenario, loginAll } from '../lib/shape.js';

const levels = envList('LEVELS', '16,64,128');
stepper.configure(levelSegments(levels), cfg.settleSeconds);

export const options = baseOptions(
  { churn: vuScenario('ramping-vus', { startVUs: 0, stages: levelStages(levels) }) },
  thresholds({ steps: levels.map(String), abort: false }));

export function setup() { return loginAll(2 * Math.max(...levels)); }

async function expectStatus(p, status, method, path, body, name) {
  const r = await p.request(method, path, body, name);
  if (r.res.status !== status) {
    fail(errorCode(r.res));
    return null;
  }
  ok();
  return r;
}

export default async function (data) {
  const { host, guest } = getPair(data);
  const created = await expectStatus(host, 201, 'POST', '/api/rooms',
    { gameId: cfg.gameId, visibility: 'PUBLIC', spectatingEnabled: false }, 'POST /api/rooms');
  if (!created) return;
  m.roomCreate.add(created.ms, stepTags());
  const room = '/api/rooms/' + created.res.json().roomId + '/participants';
  const joined = await expectStatus(guest, 201, 'POST', room, { role: 'PLAYER' }, 'POST /api/rooms/{id}/participants');
  if (joined) m.roomJoin.add(joined.ms, stepTags());
  for (const p of [guest, host]) await expectStatus(p, 204, 'DELETE', room + '/me', null, 'DELETE /api/rooms/{id}/participants/me');
}
