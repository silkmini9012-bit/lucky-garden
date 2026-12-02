#!/usr/bin/env python3
"""Headless balance simulation for LUCKY CONSTELLATION using QuickJS."""
import json, sys, os, argparse, statistics
import quickjs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = open(os.path.join(ROOT, 'src/engine.js'), encoding='utf-8').read()

DRIVER = r"""
function simulate(seed, policy) {
  var g = new LuckRPG.Game(seed);
  var dt = 1/30, t = 0, tapT = 0, guard = 0, stageTime = 0, stageStart = 0;
  var stages = [];
  var stageTimes = [];
  var lastStage = -1;
  var result = {seed: seed, cleared: false, stage: 0, wave: 0, time: 0, summons: 0,
                rarity: [0,0,0,0,0], frenzies: 0, variants: 0, coreHp: 0, coreMax: 0, deaths: 0,
                relics: [], stageTimes: []};
  while (t < 1800) {
    if (g.phase === 'dead') { result.cleared = false; break; }
    if (g.phase === 'victory') { result.cleared = true; break; }
    if (g.phase === 'relic') {
      var pick = policy.relicPick === 'random' ? Math.floor(g.rng()*g.relicChoices.length) : 0;
      if (g.relicChoices.length) { result.relics.push(g.relicChoices[pick].id); g.chooseRelic(pick); }
      else { g.phase = 'battle'; }
      if (g.stage !== lastStage) { stageTimes.push(t); lastStage = g.stage; }
      result.stageTimes = stageTimes;
      continue;
    }
    if (g.phase === 'weigh') {
      if (policy.weigh === 'gamble') {
        var pick2 = Math.floor(g.rng()*3);
        g.weighPick(pick2);
      } else if (policy.weigh === 'mixed') {
        g.weighPick(g.rng() < 0.5 ? 'safe' : Math.floor(g.rng()*3));
      } else {
        g.weighPick('safe');
      }
      continue;
    }
    tapT -= dt;
    if (tapT <= 0) {
      tapT = policy.tapGap;
      if (g.gold >= g.summonCost() || g.frenzy > 0) g.summon();
    }
    g.update(dt);
    t += dt;
    result.stage = g.stage; result.wave = g.wave;
  }
  result.time = Math.round(t*10)/10;
  result.summons = g.summons;
  result.rarity = g.rarityCount.slice();
  result.frenzies = g.frenzyCount;
  result.variants = g.variantCount;
  result.coreHp = Math.round(g.coreHp); result.coreMax = g.coreMax;
  result.maxWave = g.maxWave;
  result.relics = g.relics.map(function(r){return r.id;});
  result.freeSummons = g.freeSummons; result.kills = g.kills; result.goldEarned = g.stats.gold; result.dmg = Math.round(g.stats.dmg);
  result.stageTimes = stageTimes;
  return result;
}
function batch(n, baseSeed, policy) {
  var out = [];
  for (var i=0;i<n;i++) out.push(simulate(baseSeed+i*7919, policy));
  return out;
}
"""

def js_array_summary(results):
    runs = len(results)
    clear = sum(1 for r in results if r['cleared'])
    stage_dist = {}
    for r in results:
        stage_dist[r['stage']] = stage_dist.get(r['stage'], 0) + 1
    times = [r['time'] for r in results]
    summons = [r['summons'] for r in results]
    rar = [sum(r['rarity'][i] for r in results) for i in range(5)]
    tot_sum = sum(summons) or 1
    print(f"runs={runs} victory={clear} ({clear/runs*100:.1f}%) avgTime={statistics.mean(times):.0f}s median={statistics.median(times):.0f}s")
    print(f"avg summons={statistics.mean(summons):.1f} frenzy={statistics.mean([r['frenzies'] for r in results]):.2f} variants={statistics.mean([r['variants'] for r in results]):.2f}")
    print("rarity:", ", ".join(f"{n}={rar/tot_sum*100:.2f}%" for n, rar in zip(['common','rare','hero','legend','variant'], rar)))
    print("stage distribution:", dict(sorted(stage_dist.items())))
    if results[0]['stageTimes']:
        st = results[0]['stageTimes']
        print("stage times (one run):", [round(x) for x in st])
    reached = {}
    for r in results:
        for s in range(r['stage']+1):
            reached[s] = reached.get(s,0)+1
    print(f"freeSummons={statistics.mean([r['freeSummons'] for r in results]):.0f}")
    print(f"kills={statistics.mean([r['kills'] for r in results]):.0f} dmg={statistics.mean([r['dmg'] for r in results]):.0f} gold={statistics.mean([r['goldEarned'] for r in results]):.0f}")
    print("reached stage:", {k: f"{v/runs*100:.0f}%" for k,v in sorted(reached.items())})

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--runs', type=int, default=30)
    ap.add_argument('--seed', type=int, default=1234)
    ap.add_argument('--tap', type=float, default=0.35)
    ap.add_argument('--weigh', default='safe')
    ap.add_argument('--relic', default='first')
    ap.add_argument('--json', default='')
    args = ap.parse_args()
    ctx = quickjs.Context()
    ctx.eval(ENGINE + DRIVER)
    policy = json.dumps({"tapGap": args.tap, "weigh": args.weigh, "relicPick": args.relic})
    res = json.loads(ctx.eval(f"JSON.stringify(batch({args.runs}, {args.seed}, {policy}))"))
    js_array_summary(res)
    if args.json:
        open(args.json, 'w').write(json.dumps(res, indent=1))

if __name__ == '__main__':
    main()
