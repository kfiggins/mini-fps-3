import { buildGraph, createField, WALK } from './graph.js';

// Nav slice: publishes state.nav, a flow field toward the player that every
// robot follows. One flood serves any number of robots; it reruns a few times
// a second, and a second field (wide berth) runs only when big robots exist.
export function createNav(state, bus) {
  let g = null, f = null, fb = null, t = 0, tb = 0;
  const goal = { x: 0, y: 0, z: 0 };

  bus.on('arena:ready', (world) => {
    g = buildGraph(world);
    f = createField(g); fb = createField(g);
    t = tb = 0;
    state.nav = {
      graph: g,
      nearest: g.nearest,
      pos(i, out) { out.x = g.X[i]; out.y = g.Y[i]; out.z = g.Z[i]; return out; },
      cost(x, y, z) { const i = g.nearest(x, y, z); return i < 0 ? Infinity : f.dist[i]; },
      reachable(i) { return f.dist[i] < Infinity; },
      // next waypoint toward the player: fills out {x,y,z,type}; returns cost
      steer(p, big, out) {
        const F = big ? fb : f, i = g.nearest(p.x, p.y, p.z);
        if (i < 0 || F.dist[i] === Infinity) return Infinity;
        let a = i, k = WALK;
        // look a few cells ahead over plain ground for smoother paths
        for (let s = 0; s < 3; s++) {
          const nx = F.next[a];
          if (nx < 0) break;
          k = F.kind[a];
          if (k !== WALK) { if (s === 0) a = nx; else k = WALK; break; }
          a = nx;
        }
        out.x = g.X[a]; out.y = g.Y[a]; out.z = g.Z[a]; out.type = k;
        return F.dist[i];
      },
      // random node within a ring; optional test(x,y,z)
      randomNear(x, y, z, r0, r1, test, tries = 14) {
        for (let q = 0; q < tries; q++) {
          const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0);
          const i = g.nearest(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1);
          if (i >= 0 && f.dist[i] < Infinity && (!test || test(g.X[i], g.Y[i], g.Z[i], g.foot[i]))) return i;
        }
        return -1;
      },
    };
    const s = world.playerSpawn;
    f.flood(g.nearest(s.x, s.y, s.z), false);
  });

  return {
    update(dt) {
      if (!g) return;
      t -= dt; tb -= dt;
      const d = state.abilities?.decoy, p = d || state.player.pos;
      goal.x = p.x; goal.z = p.z;
      goal.y = d ? d.y : Math.max(state.world.col.groundAt(p.x, p.z, p.y, 0.3, 0.3), state.world.killY);
      if (t <= 0) {
        t = 0.22;
        const root = g.nearest(goal.x, goal.y, goal.z);
        if (root >= 0 && root !== f.root) f.flood(root, false);
      } else if (tb <= 0) {
        tb = 0.45;
        let big = false;
        for (const e of state.enemies.list) if (e.alive && e.radius > 0.75) { big = true; break; }
        if (big) { const root = g.nearest(goal.x, goal.y, goal.z); if (root >= 0 && root !== fb.root) fb.flood(root, true); }
      }
    },
  };
}
