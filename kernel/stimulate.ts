/**
 * kernel/stimulate.ts
 * Activation: "stimulate medulla".
 * Boots the kernel, starts the heartbeat, lets the medulla pulse,
 * reports vitals, then stops the heartbeat and flushes state.
 */

import { boot } from './boot';
import { Heartbeat } from './heartbeat';
import { shutdown } from './shutdown';

const BEATS = Number(process.env.STIMULATE_BEATS ?? 8);
const TIMEOUT_MS = 10_000;

async function main(): Promise<void> {
  const result = await boot();
  if (!result.success || !result.stateManager || !result.eventBus || !result.medulla) {
    console.error('[stimulate] boot failed:', result.error);
    process.exit(1);
  }

  const { stateManager, eventBus, medulla } = result;
  const heartbeat = new Heartbeat(stateManager, eventBus);

  // Wait for the requested number of heartbeats, with a safety timeout.
  const pulsed = new Promise<void>((resolve, reject) => {
    let seen = 0;
    const timer = setTimeout(() => reject(new Error('no heartbeat within timeout')), TIMEOUT_MS);
    eventBus.on('heartbeat', () => {
      seen++;
      if (seen >= BEATS) {
        clearTimeout(timer);
        resolve();
      }
    });
  });

  heartbeat.start();
  console.log(`[stimulate] heartbeat started — waiting for ${BEATS} beats`);

  await pulsed;
  heartbeat.stop();

  const state = stateManager.get();
  const m = state.medulla;
  console.log(`[medulla] alive: ${medulla.isAlive()}`);
  console.log(`[medulla] heartbeat: ${m.heartbeat}`);
  console.log(`[medulla] uptime_streak: ${m.uptime_streak}`);
  console.log(`[medulla] last_pulse: ${m.last_pulse}`);
  console.log(`[medulla] system_status: ${m.system_status}`);
  console.log(`[medulla] emergency_count: ${m.emergency_count}`);
  console.log(`[organism] status: ${state.status}`);

  await shutdown(stateManager, eventBus);
}

main().catch((err) => {
  console.error('[stimulate] FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
