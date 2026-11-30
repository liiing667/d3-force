import assert from "node:assert";
import {it} from "vitest";
import {forceLink, forceSimulation} from "d3-force";

it("forceLink jiggles coincident linked nodes", () => {
  const a = {x: 0, y: 0}, b = {x: 0, y: 0};
  const f = forceSimulation([a, b]).force("link", forceLink([{source: 0, target: 1}])).stop();
  f.tick();
  for (const node of [a, b]) {
    assert(Number.isFinite(node.x) && Number.isFinite(node.y), "position should be finite");
    assert(Number.isFinite(node.vx) && Number.isFinite(node.vy), "velocity should be finite");
  }
  assert(a.x !== b.x);
  assert(a.y !== b.y);
  assert.strictEqual(a.vx, -b.vx);
  assert.strictEqual(a.vy, -b.vy);
});

it("forceLink jiggles coincident linked nodes in a reproducible way", () => {
  const run = () => {
    const nodes = [{x: 0, y: 0}, {x: 0, y: 0}];
    forceSimulation(nodes).force("link", forceLink([{source: 0, target: 1}])).stop().tick(10);
    return nodes;
  };
  assert.deepStrictEqual(run(), run());
});

it("forceLink stops applying force to removed nodes and reconnects when same-id node is reintroduced", () => {
  const A = {id: "A"}, B = {id: "B"}, C = {id: "C"};
  const nodes = [A, B, C];
  const links = [{source: "A", target: "B"}, {source: "B", target: "C"}];
  const sim = forceSimulation(nodes).force("link", forceLink(links).id(d => d.id)).stop();
  
  // Tick once to establish forces and let links resolve to objects
  sim.tick(1);
  
  // Record B's velocity before removal
  const oldVx = B.vx, oldVy = B.vy;
  
  // Remove B and tick
  const B_old = B;
  sim.nodes(nodes.filter(n => n !== B_old));
  sim.tick(1);
  
  // B_old should NOT have its velocity changed by links after removal
  assert.strictEqual(B_old.vx, oldVx);
  assert.strictEqual(B_old.vy, oldVy);
  
  // Reintroduce B with same id
  const B_new = {id: "B"};
  sim.nodes([A, C, B_new]);
  sim.tick(1);
  
  // Links should now point to B_new, not B_old
  assert.strictEqual(links[0].target, B_new);
  assert.strictEqual(links[1].source, B_new);
  
  // B_new should have non-zero velocity (links are applying force)
  assert.notStrictEqual(B_new.vx, 0);
  assert.notStrictEqual(B_new.vy, 0);
});
