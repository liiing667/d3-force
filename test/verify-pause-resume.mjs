import assert from "node:assert";
import {forceSimulation, forceX} from "../src/index.js";

function snapshot(sim) {
  return {
    alpha: sim.alpha(),
    nodes: sim.nodes().map(n => ({x: n.x, y: n.y, vx: n.vx, vy: n.vy}))
  };
}

function assertNodeClose(actual, expected, label) {
  const delta = 1e-12;
  assert(Math.abs(actual.x - expected.x) < delta,
    `${label}: x differs: ${actual.x} vs ${expected.x}`);
  assert(Math.abs(actual.y - expected.y) < delta,
    `${label}: y differs: ${actual.y} vs ${expected.y}`);
  assert(Math.abs(actual.vx - expected.vx) < delta,
    `${label}: vx differs: ${actual.vx} vs ${expected.vx}`);
  assert(Math.abs(actual.vy - expected.vy) < delta,
    `${label}: vy differs: ${actual.vy} vs ${expected.vy}`);
}

function deepCloneNodes(nodes) {
  return nodes.map(n => ({...n}));
}

// ============================================================
// TEST 1: pause freeze + restart catch-up
// ============================================================
console.log("TEST 1: pause freezes node state, restart catches up accumulated ticks");

const sim = forceSimulation().force("x", forceX(100)).stop();
const a = {}, b = {}, c = {};
sim.nodes([a, b, c]);
sim.tick(2);
sim.stop();
const pauseSnapshot = snapshot(sim);

// tick(3) while paused
sim.tick(3);
const afterPaused = snapshot(sim);

// Verify nodes frozen during pause
for (let i = 0; i < 3; i++) {
  assertNodeClose(afterPaused.nodes[i], pauseSnapshot.nodes[i], `node ${i} during pause`);
}
console.log("  ✓ nodes frozen during paused tick(3)");

// Reference: tick 4 from pause point
const ref = forceSimulation().force("x", forceX(100)).stop();
ref.nodes(deepCloneNodes(pauseSnapshot.nodes));
ref.alpha(pauseSnapshot.alpha);
ref.tick(4);
const refAfter4 = snapshot(ref);

// Restart + tick(1) catches up 1+3=4 ticks
sim.restart();
sim.tick(1);
const afterResume = snapshot(sim);

for (let i = 0; i < 3; i++) {
  assertNodeClose(afterResume.nodes[i], refAfter4.nodes[i], `node ${i} after resume`);
}
assert(Math.abs(afterResume.alpha - refAfter4.alpha) < 1e-12, "alpha after resume");
console.log("  ✓ restart+tick(1) matches reference tick(4)");

// ============================================================
// TEST 2: tick(0) while paused is a no-op
// ============================================================
console.log("TEST 2: tick(0) while paused is a no-op");

const sim2 = forceSimulation().force("x", forceX(100)).stop();
sim2.nodes([{}]);
sim2.tick(2);
sim2.stop();
const snap2 = snapshot(sim2);
sim2.tick(0);
const after2 = snapshot(sim2);
assertNodeClose(after2.nodes[0], snap2.nodes[0], "tick(0) paused");
assert.strictEqual(after2.alpha, snap2.alpha);
console.log("  ✓ tick(0) is no-op");

// ============================================================
// TEST 3: multiple stop/restart cycles
// ============================================================
console.log("TEST 3: multiple stop/restart cycles accumulate correctly");

const sim3 = forceSimulation().force("x", forceX(100)).stop();
sim3.nodes([{}]);
sim3.tick(2);
sim3.stop();
const snap3_0 = snapshot(sim3);

// Pause: tick(2), restart: tick(1) → catches up 3
sim3.tick(2);
sim3.restart();
sim3.tick(1);

// Pause again: tick(3)
sim3.stop();
sim3.tick(3);

// Reference: from snap3_0, tick 2+1+3+1 = 7
const ref3 = forceSimulation().force("x", forceX(100)).stop();
ref3.nodes(deepCloneNodes(snap3_0.nodes));
ref3.alpha(snap3_0.alpha);
ref3.tick(7);

sim3.restart();
sim3.tick(1);
const after3 = snapshot(sim3);
const refAfter7 = snapshot(ref3);

assertNodeClose(after3.nodes[0], refAfter7.nodes[0], "multi-cycle");
assert(Math.abs(after3.alpha - refAfter7.alpha) < 1e-12, "multi-cycle alpha");
console.log("  ✓ multi-cycle pause/resume matches reference");

// ============================================================
// TEST 4: the exact scenario from the prompt
// ============================================================
console.log("TEST 4: stop → tick(3) → read → restart → tick(1) → compare with pause snapshot");

const sim4 = forceSimulation().force("x", forceX(100)).stop();
sim4.nodes([{}, {}, {}]);
sim4.tick(2);           // advance 2 rounds
sim4.stop();            // pause
const snap = snapshot(sim4);

sim4.tick(3);           // 3 manual ticks while paused
const afterTick3 = snapshot(sim4);

// Verify: no node state change during pause
for (let i = 0; i < 3; i++) {
  assertNodeClose(afterTick3.nodes[i], snap.nodes[i], `scenario node ${i} during pause`);
}
console.log("  ✓ nodes unchanged after paused tick(3)");

// Reference: what tick(4) from pause should produce
const ref4 = forceSimulation().force("x", forceX(100)).stop();
ref4.nodes(deepCloneNodes(snap.nodes));
ref4.alpha(snap.alpha);
ref4.tick(4);
const refSnap = snapshot(ref4);

sim4.restart();         // restart
sim4.tick(1);           // advance 1 (catches up 3 paused + 1 = 4)
const final = snapshot(sim4);

for (let i = 0; i < 3; i++) {
  assertNodeClose(final.nodes[i], refSnap.nodes[i], `scenario node ${i} final vs ref`);
}
assert(Math.abs(final.alpha - refSnap.alpha) < 1e-12, "scenario alpha");
console.log("  ✓ final state matches reference tick(4) from pause");

console.log("\n✅ All tests passed!");
