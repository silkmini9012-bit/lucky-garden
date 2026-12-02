#!/usr/bin/env python3
"""Headless balance simulation for 운의 정원 v2.0 (QuickJS)."""
import os, sys, argparse, statistics
import quickjs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = open(os.path.join(ROOT, 'src/engine.js'), encoding='utf-8').read()

DRIVER = r"""
var out = [];
function play(seed, opt) {
  var g = new LuckRPG.Game(seed);
  g.start();
  var dt = 1/30, t = 0, guard = 0;
  var tapT = 0, mergeT = 0, gambleT = 0;
  var minTree = g.tree;
  while (guard++ < 60*30*12) {          // max 12 minutes
    if (g.phase === 'dead' || g.phase === 'victory') break;
    // summon as fast as the player can tap
    tapT -= dt;
    if (tapT <= 0) {
      tapT = opt.tapGap;
      if (g.gold >= g.summonCost() && !g.boardFull()) g.summon();
    }
    mergeT -= dt;
    if (mergeT <= 0) { mergeT = 2.0; g.autoMergeAll(); }
    gambleT -= dt;
    if (gambleT <= 0) { gambleT = 4.0; if (g.star >= 3 && !g.boardFull()) g.gamble(); }
    if (g.mythicReady()) g.summonMythic();
    if (g.fusionPause) g.acceptFusion();
    if (g.meteor && g.meteor.t < 4.2) g.takeMeteor();
    g.update(dt);
    t += dt;
    if (g.tree < minTree) minTree = g.tree;
    if (g.autoUnlocked && !g.auto) g.auto = true;
    if (g.phase === 'battle' && g.pendingWave) { /* engine advances itself */ }
  }
  out.push({
    seed: seed, phase: g.phase, wave: g.wave, time: Math.round(t),
    kills: g.kills, merges: g.merges, summons: g.summons, gambles: g.gambles,
    jackpots: g.jackpots, mythic: g.mythicCount, tree: Math.round(g.tree),
    treeMax: g.treeMax, minTree: Math.round(minTree), gold: g.gold, star: g.star
  });
}
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=30)
    ap.add_argument('--tap', type=float, default=0.85, help='seconds between taps')
    ap.add_argument('--verbose', action='store_true')
    args = ap.parse_args()

    ctx = quickjs.Context()
    ctx.eval(ENGINE)
    ctx.eval(DRIVER)
    ctx.eval('function run(n, tapGap){ out = []; for (var i=1;i<=n;i++) play(i*7919, {tapGap: tapGap}); return JSON.stringify(out); }')
    import json
    rows = json.loads(ctx.eval(f'run({args.n}, {args.tap})'))

    clears = [r for r in rows if r['phase'] == 'victory']
    deaths = [r for r in rows if r['phase'] == 'dead']
    stuck = [r for r in rows if r['phase'] not in ('victory', 'dead')]
    times = [r['time'] for r in rows]
    print(f"runs={len(rows)} tap={args.tap}s  clear={len(clears)} ({len(clears)*100//len(rows)}%)  "
          f"dead={len(deaths)}  timeout={len(stuck)}")
    print(f"time avg={statistics.mean(times):.0f}s median={statistics.median(times):.0f}s  "
          f"waves avg={statistics.mean([r['wave'] for r in rows]):.1f}")
    if deaths:
        print("death waves:", sorted(r['wave'] for r in deaths))
    print(f"summons avg={statistics.mean([r['summons'] for r in rows]):.0f}  "
          f"merges={statistics.mean([r['merges'] for r in rows]):.1f}  "
          f"gambles={statistics.mean([r['gambles'] for r in rows]):.1f}  "
          f"jackpots={statistics.mean([r['jackpots'] for r in rows]):.2f}  "
          f"mythic={statistics.mean([r['mythic'] for r in rows]):.2f}")
    if args.verbose:
        for r in rows:
            print(r)

if __name__ == '__main__':
    main()
