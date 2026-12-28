import crypto from "node:crypto";
import { BaseOmniverseEngine } from "./engine-base.js";
import type { OmniQuantEngine } from "./omni-quant.js";
import type {
  BusinessDivision,
  Candle,
  DataProvenance,
  IntelligenceReport,
  MarketRegime,
  ResearchNote,
  Timeframe,
} from "./types.js";

function findPivotLevels(candles: Candle[], lookback = 3): { support: number[]; resistance: number[] } {
  const supports: number[] = [];
  const resistances: number[] = [];
  for (let i = lookback; i < candles.length - lookback; i += 1) {
    let isLow = true;
    let isHigh = true;
    for (let j = i - lookback; j <= i + lookback; j += 1) {
      if (j === i) continue;
      if (candles[j].low <= candles[i].low) isLow = false;
      if (candles[j].high >= candles[i].high) isHigh = false;
    }
    if (isLow) supports.push(candles[i].low);
    if (isHigh) resistances.push(candles[i].high);
  }
  const latestClose = candles[candles.length - 1]?.close ?? 0;
  const dedupe = (levels: number[]) => {
    const sorted = [...levels].sort((a, b) => a - b);
    const merged: number[] = [];
    for (const lvl of sorted) {
      const prev = merged[merged.length - 1];
      if (!prev || Math.abs(lvl - prev) / Math.max(prev, 1e-6) > 0.008) {
        merged.push(Number(lvl.toFixed(6)));
      }
    }
    return merged;
  };
  return {
    support: dedupe(supports.filter((s) => s <= latestClose)).slice(-3).reverse(),
    resistance: dedupe(resistances.filter((r) => r >= latestClose)).slice(0, 3),
  };
}

export class OmniIntelligenceEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_INTELLIGENCE" as const;
  readonly code = "E2";
  readonly name = "OMNI INTELLIGENCE";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Technical regime classification, pivot support/resistance mapping, market-event interpretation, and structured research notes.";
  protected readonly inputs = ["Validated Candle[]", "OMNI QUANT indicators", "Analyst research notes"];
  protected readonly outputs = ["IntelligenceReport", "Regime classification", "ResearchNote[]"];

  private notes: ResearchNote[] = [];
  private evaluations = 0;

  constructor(
    private quant: OmniQuantEngine,
    private onStateChange?: () => void,
  ) {
    super();
  }

  hydrateNotes(notes: ResearchNote[]) {
    this.notes = Array.isArray(notes)
      ? notes
          .filter(
            (n): n is ResearchNote =>
              Boolean(n) && typeof n === "object" && typeof n.id === "string" && typeof n.title === "string",
          )
          .slice(0, 200)
      : [];
  }

  getNotes(symbol?: string): ResearchNote[] {
    if (!symbol) return this.notes;
    const norm = symbol.trim().toUpperCase();
    return this.notes.filter((n) => n.symbol.toUpperCase() === norm);
  }

  addNote(input: {
    symbol: string;
    division: BusinessDivision;
    title: string;
    summary: string;
    sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
    tags?: string[];
    author?: string;
  }): ResearchNote {
    const note: ResearchNote = {
      id: `note_${crypto.randomUUID().slice(0, 8)}`,
      symbol: input.symbol.trim().toUpperCase().slice(0, 24),
      division: input.division,
      title: input.title.trim().slice(0, 120),
      summary: input.summary.trim().slice(0, 1200),
      sentiment: input.sentiment,
      tags: (input.tags ?? []).slice(0, 6).map((t) => t.trim().slice(0, 24)).filter(Boolean),
      createdAt: Date.now(),
      author: (input.author ?? "Admin").slice(0, 48),
    };
    this.notes.unshift(note);
    if (this.notes.length > 200) this.notes.length = 200;
    this.onStateChange?.();
    return note;
  }

  analyze(
    symbol: string,
    timeframe: Timeframe,
    candles: Candle[],
    provenance: DataProvenance,
  ): IntelligenceReport {
    const started = performance.now();
    this.evaluations += 1;

    if (candles.length < 30) {
      this.recordSuccess(performance.now() - started);
      return {
        symbol,
        timeframe,
        provenance,
        regime: "INSUFFICIENT_DATA",
        trendStrength: 0,
        volatilityAnnualizedPct: 0,
        rsi14Latest: null,
        zScore20Latest: null,
        momentum10Latest: null,
        atr14Latest: null,
        supportLevels: [],
        resistanceLevels: [],
        keyObservations: ["Minimum 30 validated candles required for regime classification."],
        limitations: [
          "Insufficient OHLCV history prevents reliable regime or volatility classification.",
          "Technical observations are descriptive and do not guarantee future price movement.",
        ],
        stats: null,
        evaluatedAt: Date.now(),
      };
    }

    const indicators = this.quant.computeIndicators(candles);
    const stats = this.quant.computeStats(candles, timeframe);
    const lastIdx = candles.length - 1;
    const close = candles[lastIdx].close;
    const ema12 = indicators.ema12[lastIdx];
    const ema26 = indicators.ema26[lastIdx];
    const rsi14 = indicators.rsi14[lastIdx];
    const zScore20 = indicators.zScore20[lastIdx];
    const momentum10 = indicators.momentum10[lastIdx];
    const atr14 = indicators.atr14[lastIdx];
    const bw = indicators.bollinger.bandwidth[lastIdx];

    const annVol = stats?.annualizedVolatilityPct ?? 0;
    const spreadRatio = ema12 !== null && ema26 !== null && ema26 > 0 ? (ema12 - ema26) / ema26 : 0;
    const trendStrength = Math.min(1, Number((Math.abs(spreadRatio) * 35).toFixed(2)));

    let regime: MarketRegime = "RANGING";
    if (annVol > 85) {
      regime = "HIGH_VOLATILITY";
    } else if (spreadRatio > 0.008) {
      regime = "TRENDING_UP";
    } else if (spreadRatio < -0.008) {
      regime = "TRENDING_DOWN";
    } else if (bw !== null && bw < 0.025) {
      regime = "LOW_VOLATILITY";
    }

    const { support, resistance } = findPivotLevels(candles, 3);
    const observations: string[] = [];
    if (ema12 !== null && ema26 !== null) {
      observations.push(
        ema12 >= ema26
          ? `Short EMA(12) is ${((spreadRatio) * 100).toFixed(2)}% above EMA(26), indicating upward momentum bias.`
          : `Short EMA(12) is ${(Math.abs(spreadRatio) * 100).toFixed(2)}% below EMA(26), indicating downward pressure.`,
      );
    }
    if (rsi14 !== null) {
      if (rsi14 >= 70) observations.push(`RSI(14) at ${rsi14.toFixed(1)} flags overbought stretched conditions.`);
      else if (rsi14 <= 30) observations.push(`RSI(14) at ${rsi14.toFixed(1)} flags oversold stretched conditions.`);
      else observations.push(`RSI(14) at ${rsi14.toFixed(1)} sits within neutral range (30–70).`);
    }
    if (momentum10 !== null) {
      observations.push(
        `10-bar price momentum is ${momentum10 >= 0 ? "+" : ""}${momentum10.toFixed(2)}%.`,
      );
    }
    if (atr14 !== null && close > 0) {
      observations.push(
        `ATR(14) volatility range is ${atr14.toLocaleString("en-US", { maximumFractionDigits: 4 })} (${((atr14 / close) * 100).toFixed(2)}% of spot).`,
      );
    }
    if (zScore20 !== null && Math.abs(zScore20) >= 1.8) {
      observations.push(
        `Price sits ${Math.abs(zScore20).toFixed(2)} standard deviations ${zScore20 > 0 ? "above" : "below"} its 20-bar mean.`,
      );
    }
    if (support.length > 0) {
      observations.push(`Nearest pivot support observed near ${support[0].toLocaleString("en-US", { maximumFractionDigits: 4 })}.`);
    }
    if (resistance.length > 0) {
      observations.push(`Nearest pivot resistance observed near ${resistance[0].toLocaleString("en-US", { maximumFractionDigits: 4 })}.`);
    }
    if (provenance !== "LIVE") {
      observations.push(`Data provenance is ${provenance}; interpret technical structure accordingly.`);
    }

    const limitations = [
      "Derived solely from historical OHLCV price bars; excludes order-book depth, news, and macro fundamentals.",
      "Regime labels and pivot levels are descriptive analytics, not guaranteed future turning points.",
    ];
    if (provenance === "DELAYED" || provenance === "CACHED") {
      limitations.push(`Underlying feed status is ${provenance}; intraday levels may lag live markets.`);
    } else if (provenance === "SIMULATED") {
      limitations.push("Computed on mathematically SIMULATED data for engine verification only.");
    }

    this.recordSuccess(performance.now() - started);
    return {
      symbol,
      timeframe,
      provenance,
      regime,
      trendStrength,
      volatilityAnnualizedPct: annVol,
      rsi14Latest: rsi14 !== null ? Number(rsi14.toFixed(2)) : null,
      zScore20Latest: zScore20 !== null ? Number(zScore20.toFixed(2)) : null,
      momentum10Latest: momentum10 !== null ? Number(momentum10.toFixed(2)) : null,
      atr14Latest: atr14 !== null ? Number(atr14.toFixed(6)) : null,
      supportLevels: support,
      resistanceLevels: resistance,
      keyObservations: observations,
      limitations,
      stats,
      evaluatedAt: Date.now(),
    };
  }

  analyzeMultiTimeframe(
    symbol: string,
    seriesByTimeframe: Array<{ timeframe: Timeframe; candles: Candle[]; provenance: DataProvenance }>,
  ) {
    const reports = seriesByTimeframe.map((s) => this.analyze(symbol, s.timeframe, s.candles, s.provenance));
    const regimes = reports.map((r) => r.regime);
    const upCount = regimes.filter((r) => r === "TRENDING_UP").length;
    const downCount = regimes.filter((r) => r === "TRENDING_DOWN").length;
    const alignment =
      reports.length === 0
        ? "NO_DATA"
        : upCount === reports.length
        ? "BULLISH_ALIGNED"
        : downCount === reports.length
        ? "BEARISH_ALIGNED"
        : "MIXED";
    return { symbol, alignment, reports, evaluatedAt: Date.now() };
  }

  protected getMetrics() {
    return {
      evaluationsRun: this.evaluations,
      researchNotesStored: this.notes.length,
    };
  }
}
