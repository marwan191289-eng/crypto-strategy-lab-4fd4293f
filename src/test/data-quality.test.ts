import { describe, expect, it } from "vitest";
import { bundledCandles } from "@/lib/data/candles";
import { COINS } from "@/lib/record";
import { DEFAULT_RULES, run } from "@/lib/strategy";

describe("bundled research data integrity", () => {
  for (const coin of COINS) {
    it(`${coin} has valid, continuous four-hour candles within the declared period`, () => {
      const candles = bundledCandles(coin);
      expect(candles).toHaveLength(10770);
      expect(candles[0]?.[0]).toBe(Date.UTC(2022, 0, 1) / 1000);
      expect(candles.at(-1)?.[0]).toBe(Date.UTC(2026, 10, 30, 20) / 1000);
      for (let index = 0; index < candles.length; index++) {
        const candle = candles[index]!;
        const [time, open, high, low, close] = candle;
        expect(candle.every(Number.isFinite)).toBe(true);
        expect(Math.min(open, high, low, close)).toBeGreaterThan(0);
        expect(high).toBeGreaterThanOrEqual(Math.max(open, close, low));
        expect(low).toBeLessThanOrEqual(Math.min(open, close, high));
        if (index > 0) expect(time - candles[index - 1]![0]).toBe(14400);
      }
    });

    it(`${coin} closed trades are unchanged by appending future candles`, () => {
      const candles = bundledCandles(coin);
      const prefix = candles.slice(0, 2000);
      const boundary = prefix.at(-1)![0];
      const past = run(prefix, DEFAULT_RULES).trades;
      const full = run(candles, DEFAULT_RULES).trades.filter((trade) => trade.exitTime <= boundary);
      expect(past.length).toBeGreaterThan(0);
      expect(full).toEqual(past);
    });
  }
});