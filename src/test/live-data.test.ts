import { describe, expect, it } from "vitest";
import { parseMarketRows } from "@/lib/live";

describe("market data validation", () => {
  const row = [0, "100", "110", "90", "105", "10", 14399999, "extra"];
  it("accepts valid exchange candles including extra fields", () => {
    expect(parseMarketRows([row])).toEqual([row]);
  });
  it("rejects invalid and non-finite prices rather than showing false signals", () => {
    expect(() => parseMarketRows([[0, "NaN", "110", "90", "105", "10", 14399999]])).toThrow();
    expect(() => parseMarketRows([[0, "100", "95", "90", "105", "10", 14399999]])).toThrow();
    expect(() => parseMarketRows({ error: "unavailable" })).toThrow();
  });
});