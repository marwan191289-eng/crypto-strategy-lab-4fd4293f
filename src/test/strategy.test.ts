import { describe, expect, it } from "vitest";

import { stressTest } from "@/lib/research";
import { byPeriod, DEFAULT_RULES, indicators, LATER_PERIOD_START, optimizeStrategy, run, stats, type Candle, type Trade } from "@/lib/strategy";

const signalCandles: Candle[] = [
  [0, 100, 101, 99, 100],
  [1, 100, 111, 99, 110],
  [2, 110, 121, 109, 120],
  [3, 120, 120, 118, 119],
  [4, 120, 122, 119, 121],
];

const rules = {
  ...DEFAULT_RULES,
  rsiLength: 1,
  rsiLow: 5,
  rsiHigh: 95,
  trendLength: 3,
  atrLength: 1,
  targetAtr: 0.5,
  stopAtr: 2,
  maxBars: 5,
  feePct: 0,
  slippageBps: 0,
  riskPct: 1,
  maxPositionPct: 100,
};

function trade(net: number): Trade {
  return {
    entryTime: 1,
    exitTime: 2,
    side: "long",
    entry: 100,
    exit: 100 + net,
    reason: "TIME",
    net,
    positionNet: net,
    positionSizePct: 100,
  };
}

describe("risk-aware strategy research", () => {
  it("enters at the next open and sizes the position from stop risk", () => {
    const result = run(signalCandles, rules);
    expect(result.trades).toHaveLength(1);
    const executed = result.trades[0]!;
    expect(executed.entry).toBe(120);
    expect(executed.reason).toBe("TARGET");
    expect(executed.positionSizePct).toBeCloseTo(30, 6);
    expect(executed.net).toBeCloseTo(executed.positionNet * 0.3, 10);
  });

  it("counts the stop first when one candle touches both levels", () => {
    const candles = signalCandles.map((candle, index): Candle => index === 4 ? [4, 120, 122, 115, 116] : candle);
    const result = run(candles, rules);
    expect(result.trades[0]?.reason).toBe("STOP");
    expect(result.trades[0]?.net).toBeLessThan(0);
  });

  it("caps notional exposure independently of the requested risk", () => {
    const result = run(signalCandles, { ...rules, riskPct: 50, maxPositionPct: 25 });
    expect(result.trades[0]?.positionSizePct).toBe(25);
  });

  it("tracks losing streaks and produces repeatable stress results", () => {
    const measured = stats([trade(0.01), trade(-0.01), trade(-0.02), trade(0.03)]);
    expect(measured.maxConsecutiveLosses).toBe(2);
    expect(measured.longTrades).toBe(4);
    expect(stressTest([trade(0.01), trade(-0.01)], 100, 7)).toEqual(stressTest([trade(0.01), trade(-0.01)], 100, 7));
  });

  it("includes fees and stop slippage in planned equity risk", () => {
    const candles = signalCandles.map((candle, index): Candle => index === 4 ? [4, 120, 122, 115, 116] : candle);
    const executed = run(candles, { ...rules, feePct: 0.1, slippageBps: 10 }).trades[0];
    expect(executed?.reason).toBe("STOP");
    expect(executed?.net).toBeCloseTo(-0.01, 10);
  });

  it("charges entry and exit fees on their actual fill notionals", () => {
    const executed = run(signalCandles, { ...rules, feePct: 1 }).trades[0];
    expect(executed?.entry).toBe(120);
    expect(executed?.exit).toBe(121);
    // One unit: gross profit 1, entry fee 1.20, exit fee 1.21.
    expect(executed?.positionNet).toBeCloseTo((1 - 1.2 - 1.21) / 120, 12);
  });

  it("does not disguise a gap loss as guaranteed stop risk", () => {
    const candles = signalCandles.map((candle, index): Candle => index === 4 ? [4, 120, 120, 119, 120] : candle);
    candles.push([5, 110, 112, 108, 111]);
    expect(run(candles, rules).trades[0]?.net).toBeLessThan(-0.01);
  });

  it("keeps future exits out of the training period", () => {
    const spanning = { ...trade(0.1), entryTime: LATER_PERIOD_START - 1, exitTime: LATER_PERIOD_START + 1 };
    const historical = { ...trade(0.01), entryTime: LATER_PERIOD_START - 3, exitTime: LATER_PERIOD_START - 2 };
    const validation = { ...trade(-0.02), entryTime: LATER_PERIOD_START, exitTime: LATER_PERIOD_START + 2 };
    expect(byPeriod([historical, spanning, validation])).toEqual({ first: [historical], later: [validation] });
  });

  it("reports the actual training-only selection score", () => {
    const candles = signalCandles.map((candle): Candle => [LATER_PERIOD_START - 10 + candle[0], candle[1], candle[2], candle[3], candle[4]]);
    const result = optimizeStrategy(candles, rules);
    expect(result.eligibleCandidates).toBe(0);
    expect(result.training).toEqual(stats(run(candles, rules).trades));
    expect(result.training.trades).toBe(1);
    expect(result.validation.trades).toBe(0);
  });

  it("uses neutral RSI for a flat market after warm-up", () => {
    const candles: Candle[] = Array.from({ length: 5 }, (_, i) => [i, 100, 100, 100, 100]);
    expect(indicators(candles, rules).rsi.at(-1)).toBe(50);
    expect(run(candles, rules).trades).toHaveLength(0);
  });

  it("does not count break-even trades as losing trades", () => {
    const result = stats([trade(-0.01), trade(0), trade(-0.02)]);
    expect(result.maxConsecutiveLosses).toBe(1);
    expect(result.avgLossPct).toBeCloseTo(-1.5);
  });
});
