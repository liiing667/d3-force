import assert from "node:assert";
import {it} from "vitest";
import {forceSimulation, forceX} from "d3-force";

function snapshotNode(n) {
  return {x: n.x, y: n.y, vx: n.vx, vy: n.vy};
}

function snapshot(sim) {
  return {
    alpha: sim.alpha(),
    nodes: sim.nodes().map(snapshotNode)
  };
}

function assertNodeUnchanged(actual, expected, label) {
  const delta = 1e-12;
  assert(Math.abs(actual.x - expected.x) < delta,
    `${label}: x changed: ${actual.x} vs ${expected.x}`);
  assert(Math.abs(actual.y - expected.y) < delta,
    `${label}: y changed: ${actual.y} vs ${expected.y}`);
  assert(Math.abs(actual.vx - expected.vx) < delta,
    `${label}: vx changed: ${actual.vx} vs ${expected.vx}`);
  assert(Math.abs(actual.vy - expected.vy) < delta,
    `${label}: vy changed: ${actual.vy} vs ${expected.vy}`);
}

function deepCloneNodes(nodes) {
  return nodes.map(n => ({...n}));
}

it("pause (stop) freezes node state during manual tick, restart catches up accumulated ticks", () => {
  // Build simulation with forceX to pull nodes rightward
  const sim = forceSimulation()
    .force("x", forceX(100))
    .stop();

  const a = {}, b = {}, c = {};
  sim.nodes([a, b, c]);

  // Run 2 ticks to advance past initial rounds
  sim.tick(2);
  const after2 = snapshot(sim);

  // Pause
  sim.stop();
  const pauseSnapshot = snapshot(sim);

  // Manual tick(3) while paused — MUST NOT change node state
  sim.tick(3);
  const afterPausedTicks = snapshot(sim);

  // Verify: alpha decays but nodes stay frozen during pause
  for (let i = 0; i < 3; i++) {
    assertNodeUnchanged(afterPausedTicks.nodes[i], pauseSnapshot.nodes[i],
      `node ${i} during paused tick`);
  }

  // Build a reference simulation starting from pause snapshot
  const refSim = forceSimulation()
    .force("x", forceX(100))
    .stop();
  const refNodes = deepCloneNodes(pauseSnapshot.nodes);
  refSim.nodes(refNodes);
  refSim.alpha(pauseSnapshot.alpha);

  // Reference: tick 4 times (3 paused + 1 resume)
  refSim.tick(4);
  const refAfter4 = snapshot(refSim);

  // Now restart and tick(1) — should catch up 1 + 3 paused = 4 ticks
  sim.restart();
  sim.tick(1);
  const afterResume = snapshot(sim);

  // Compare with reference: state should match after equivalent total ticks
  const delta = 1e-12;
  for (let i = 0; i < 3; i++) {
    assertNodeUnchanged(afterResume.nodes[i], refAfter4.nodes[i],
      `node ${i} after resume vs reference`);
  }
  assert(Math.abs(afterResume.alpha - refAfter4.alpha) < delta,
    `alpha mismatch: ${afterResume.alpha} vs ${refAfter4.alpha}`);
});

it("pause tick(0) is a no-op", () => {
  const sim = forceSimulation()
    .force("x", forceX(100))
    .stop();

  const a = {};
  sim.nodes([a]);
  sim.tick(2);
  sim.stop();

  const snap = snapshot(sim);
  sim.tick(0);
  const after = snapshot(sim);

  assertNodeUnchanged(after.nodes[0], snap.nodes[0], "tick(0) while paused");
  assert.strictEqual(after.alpha, snap.alpha);
});

it("multiple stop/restart cycles accumulate correctly", () => {
  const sim = forceSimulation()
    .force("x", forceX(100))
    .stop();

  const a = {};
  sim.nodes([a]);
  sim.tick(2);
  sim.stop();
  const snap = snapshot(sim);

  // First pause: tick(2)
  sim.tick(2);
  // Restart, tick(1) — catches up 3 ticks
  sim.restart();
  sim.tick(1);

  // Second pause: tick(3)
  sim.stop();
  const snap2 = snapshot(sim);
  sim.tick(3);

  // Reference: start from snap, tick 3+1+3+1 = 8
  const refSim = forceSimulation()
    .force("x", forceX(100))
    .stop();
  const refNodes = deepCloneNodes(snap.nodes);
  refSim.nodes(refNodes);
  refSim.alpha(snap.alpha);
  refSim.tick(8);
  const refAfter8 = snapshot(refSim);

  sim.restart();
  sim.tick(1);

  const after = snapshot(sim);
  const delta = 1e-12;
  assertNodeUnchanged(after.nodes[0], refAfter8.nodes[0], "multi-cycle node");
  assert(Math.abs(after.alpha - refAfter8.alpha) < delta, "multi-cycle alpha");
});
