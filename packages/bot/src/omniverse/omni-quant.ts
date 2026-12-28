import { BaseOmniverseEngine } from "./engine-base.js";
import type {
  Candle,
  IndicatorSnapshot,
  StatisticalSummary,
  StrategyDefinition,
  StrategyId,
  Timeframe,
} from "./types.js";

const BARS_PER_YEAR: Record<Timeframe, number> = {
  "5m": 105_120,
  "15m": 35_040,
  "1h": 8_760,
  "4h": 2_190,
  "1d": 252,
};

export function calcSMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function calcEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += values[i];
  let prev = seed / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function calcRSI(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 1 || values.length <= period) return out;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  out[period] =
    avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < values.length; i += 1) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] =
      avgLoss === 0 ? (avgGain === 0 ? 50 : 100) : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function calcMACD(
  values: number[],
  fast = 12,
  slow = 26,
  signalPeriod = 9,
): { line: (number | null)[]; signal: (number | null)[]; histogram: (number | null)[] } {
  const emaFast = calcEMA(values, fast);
  const emaSlow = calcEMA(values, slow);
  const line: (number | null)[] = values.map((_, i) =>
    emaFast[i] !== null && emaSlow[i] !== null ? (emaFast[i] as number) - (emaSlow[i] as number) : null,
  );
  const firstValid = line.findIndex((v) => v !== null);
  const signal: (number | null)[] = new Array(values.length).fill(null);
  const histogram: (number | null)[] = new Array(values.length).fill(null);
  if (firstValid !== -1) {
    const validSlice = line.slice(firstValid).map((v) => v ?? 0);
    const sigSlice = calcEMA(validSlice, signalPeriod);
    for (let i = 0; i < sigSlice.length; i += 1) {
      const idx = firstValid + i;
      signal[idx] = sigSlice[i];
      if (line[idx] !== null && signal[idx] !== null) {
        histogram[idx] = (line[idx] as number) - (signal[idx] as number);
      }
    }
  }
  return { line, signal, histogram };
}

export function calcBollingerBands(
  values: number[],
  period = 20,
  stdDevMult = 2,
): {
  middle: (number | null)[];
  upper: (number | null)[];
  lower: (number | null)[];
  bandwidth: (number | null)[];
} {
  const middle = calcSMA(values, period);
  const upper: (number | null)[] = new Array(values.length).fill(null);
  const lower: (number | null)[] = new Array(values.length).fill(null);
  const bandwidth: (number | null)[] = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    const m = middle[i] as number;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const d = values[j] - m;
      variance += d * d;
    }
    const sd = Math.sqrt(variance / period);
    upper[i] = m + stdDevMult * sd;
    lower[i] = m - stdDevMult * sd;
    bandwidth[i] = m > 0 ? ((upper[i] as number) - (lower[i] as number)) / m : null;
  }
  return { middle, upper, lower, bandwidth };
}

export function calcATR(candles: Candle[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;
  const trs: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i += 1) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    trs.push(Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose)));
  }
  let atr = 0;
  for (let i = 0; i < period; i += 1) atr += trs[i];
  atr /= period;
  out[period - 1] = atr;
  for (let i = period; i < candles.length; i += 1) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = atr;
  }
  return out;
}

export function calcMomentum(values: number[], period = 10): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  for (let i = period; i < values.length; i += 1) {
    const prev = values[i - period];
    out[i] = prev > 0 ? ((values[i] - prev) / prev) * 100 : null;
  }
  return out;
}

export function calcZScore(values: number[], period = 20): (number | null)[] {
  const middle = calcSMA(values, period);
  const out: (number | null)[] = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i += 1) {
    const m = middle[i] as number;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const d = values[j] - m;
      variance += d * d;
    }
    const sd = Math.sqrt(variance / period);
    out[i] = sd > 0 ? (values[i] - m) / sd : 0;
  }
  return out;
}

export const STRATEGY_LIBRARY: StrategyDefinition[] = [
  {
    id: "EMA_CROSSOVER",
    version: "1.0.0",
    name: "EMA Trend Crossover",
    category: "TREND",
    division: "PROPRIETARY_TRADING",
    description: "Long-only trend-following strategy entering when fast EMA crosses above slow EMA and exiting on cross below.",
    entryRule: "BUY when EMA(fastPeriod)[t-1] <= EMA(slowPeriod)[t-1] and EMA(fastPeriod)[t] > EMA(slowPeriod)[t].",
    exitRule: "SELL when EMA(fastPeriod)[t-1] >= EMA(slowPeriod)[t-1] and EMA(fastPeriod)[t] < EMA(slowPeriod)[t].",
    indicators: ["EMA(fast)", "EMA(slow)"],
    minBars: 30,
    supportsVolumeConfirmation: false,
    assumptions: ["Long-only spot", "Strictly causal (uses bars <= t only)", "Paper/research only"],
    params: [
      { key: "fastPeriod", label: "Fast EMA Period", type: "number", min: 3, max: 50, step: 1, defaultValue: 9 },
      { key: "slowPeriod", label: "Slow EMA Period", type: "number", min: 10, max: 120, step: 1, defaultValue: 21 },
    ],
    riskNotes: "Prone to whipsaws during prolonged low-volatility ranging regimes.",
  },
  {
    id: "RSI_MEAN_REVERSION",
    version: "1.0.0",
    name: "RSI Mean Reversion",
    category: "MEAN_REVERSION",
    division: "PROPRIETARY_TRADING",
    description: "Enters on oversold RSI recovery and exits when RSI normalizes into overbought territory.",
    entryRule: "BUY when Wilder RSI(rsiPeriod) crosses upward through oversold threshold.",
    exitRule: "SELL when Wilder RSI(rsiPeriod) >= max(oversold + 10, overbought).",
    indicators: ["RSI(rsiPeriod)"],
    minBars: 30,
    supportsVolumeConfirmation: false,
    assumptions: ["Long-only spot", "Flat series RSI maps to neutral 50", "Strictly causal"],
    params: [
      { key: "rsiPeriod", label: "RSI Period", type: "number", min: 5, max: 30, step: 1, defaultValue: 14 },
      { key: "oversold", label: "Oversold Threshold", type: "number", min: 15, max: 45, step: 1, defaultValue: 32 },
      { key: "overbought", label: "Exit Threshold", type: "number", min: 55, max: 85, step: 1, defaultValue: 66 },
    ],
    riskNotes: "Can accumulate drawdowns in strong secular downtrends without stop discipline.",
  },
  {
    id: "BOLLINGER_BREAKOUT",
    version: "1.0.0",
    name: "Bollinger Volatility Breakout",
    category: "BREAKOUT",
    division: "FINANCIAL_TECHNOLOGY",
    description: "Captures momentum expansion when close breaks above the upper Bollinger Band and exits below the mean.",
    entryRule: "BUY when close[t] crosses above upper Bollinger Band(period, stdDev).",
    exitRule: "SELL when close[t] drops below middle SMA(period).",
    indicators: ["SMA(period)", "Bollinger Upper/Lower(period, stdDev)"],
    minBars: 30,
    supportsVolumeConfirmation: false,
    assumptions: ["Long-only spot", "Population std dev window [t-period+1..t]", "Strictly causal"],
    params: [
      { key: "period", label: "Band Period", type: "number", min: 10, max: 60, step: 1, defaultValue: 20 },
      { key: "stdDev", label: "Std Dev Multiplier", type: "number", min: 1, max: 3.5, step: 0.1, defaultValue: 2.0 },
    ],
    riskNotes: "False breakouts can incur slippage and transaction-cost drag.",
  },
  {
    id: "MACD_MOMENTUM",
    version: "1.0.0",
    name: "MACD Histogram Momentum",
    category: "MOMENTUM",
    division: "PROPRIETARY_TRADING",
    description: "Enters when MACD line crosses above the signal line and exits when momentum flips negative.",
    entryRule: "BUY when MACD histogram flips from <= 0 to > 0.",
    exitRule: "SELL when MACD histogram flips from >= 0 to < 0.",
    indicators: ["EMA(fast)", "EMA(slow)", "MACD Signal EMA(signal)"],
    minBars: 40,
    supportsVolumeConfirmation: false,
    assumptions: ["Long-only spot", "slowPeriod enforced >= fastPeriod + 2", "Strictly causal"],
    params: [
      { key: "fastPeriod", label: "Fast Period", type: "number", min: 5, max: 24, step: 1, defaultValue: 12 },
      { key: "slowPeriod", label: "Slow Period", type: "number", min: 14, max: 50, step: 1, defaultValue: 26 },
      { key: "signalPeriod", label: "Signal Period", type: "number", min: 4, max: 18, step: 1, defaultValue: 9 },
    ],
    riskNotes: "Lags sharp turning points; sensitive to fee drag on short timeframes.",
  },
  {
    id: "DUAL_FACTOR_VOL",
    version: "1.0.0",
    name: "Dual-Factor Trend + RSI Filter",
    category: "HYBRID",
    division: "PROPRIETARY_TRADING",
    description: "Combines trend confirmation (close > slow EMA) with controlled RSI pullbacks to filter overextended entries.",
    entryRule: "BUY when close[t] > EMA(emaPeriod)[t] and RSI(rsiPeriod) crosses upward through rsiFloor.",
    exitRule: "SELL when close[t] < EMA(emaPeriod)[t] or RSI(rsiPeriod)[t] > 74.",
    indicators: ["EMA(emaPeriod)", "RSI(rsiPeriod)"],
    minBars: 40,
    supportsVolumeConfirmation: false,
    assumptions: ["Long-only spot", "Strictly causal", "Paper/research only"],
    params: [
      { key: "emaPeriod", label: "Trend EMA Period", type: "number", min: 15, max: 100, step: 1, defaultValue: 34 },
      { key: "rsiPeriod", label: "RSI Period", type: "number", min: 5, max: 30, step: 1, defaultValue: 14 },
      { key: "rsiFloor", label: "RSI Pullback Floor", type: "number", min: 25, max: 55, step: 1, defaultValue: 42 },
    ],
    riskNotes: "Lower trade frequency; requires sufficient history for warmup.",
  },
  {
    id: "VOL_CONFIRMED_EMA_ATR",
    version: "1.0.0",
    name: "Volume-Confirmed EMA + ATR Exit",
    category: "HYBRID",
    division: "PROPRIETARY_TRADING",
    description: "Volatility-aware trend strategy entering on EMA crossover confirmed by above-average volume (when volume feed is active) and exiting on EMA cross down or ATR trailing stop.",
    entryRule: "BUY when EMA(fast) crosses above EMA(slow) AND volume[t] >= volumeMult * SMA(volume, volumePeriod) (skipped only if dataset has uniformly zero volume).",
    exitRule: "SELL when EMA(fast) crosses below EMA(slow) OR close[t] falls below highestCloseSinceEntry - atrStopMult * ATR(atrPeriod).",
    indicators: ["EMA(fast)", "EMA(slow)", "ATR(atrPeriod)", "SMA(volume)"],
    minBars: 40,
    supportsVolumeConfirmation: true,
    assumptions: ["Long-only spot", "Causal trailing high tracks closes <= t", "Volume filter degrades gracefully if provider reports zero volume"],
    params: [
      { key: "fastPeriod", label: "Fast EMA Period", type: "number", min: 4, max: 40, step: 1, defaultValue: 10 },
      { key: "slowPeriod", label: "Slow EMA Period", type: "number", min: 12, max: 100, step: 1, defaultValue: 26 },
      { key: "atrPeriod", label: "ATR Period", type: "number", min: 5, max: 30, step: 1, defaultValue: 14 },
      { key: "atrStopMult", label: "ATR Trailing Stop (x)", type: "number", min: 1, max: 5, step: 0.2, defaultValue: 2.2 },
      { key: "volumePeriod", label: "Volume SMA Period", type: "number", min: 5, max: 40, step: 1, defaultValue: 20 },
      { key: "volumeMult", label: "Volume Confirmation (x)", type: "number", min: 0.5, max: 3, step: 0.1, defaultValue: 1.0 },
    ],
    riskNotes: "Volume confirmation depends on reliable quote/base volume; FX reference feeds may report sparse or zero volume.",
  },
];

export type StrategySignal = "BUY" | "SELL" | "HOLD";

export class OmniQuantEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_QUANT" as const;
  readonly code = "E3";
  readonly name = "OMNI QUANT";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Quantitative indicators (SMA, EMA, RSI, MACD, Bollinger, ATR, Momentum, Z-Score), statistical moments, and deterministic strategy signal framework.";
  protected readonly inputs = ["Validated Candle[]", "StrategyId & parameter map"];
  protected readonly outputs = ["IndicatorSnapshot", "StatisticalSummary", "StrategySignal[]"];

  private indicatorsComputed = 0;
  private signalsGenerated = 0;

  listStrategies(): StrategyDefinition[] {
    return STRATEGY_LIBRARY;
  }

  getStrategy(id: StrategyId): StrategyDefinition | undefined {
    return STRATEGY_LIBRARY.find((s) => s.id === id);
  }

  computeIndicators(candles: Candle[]): IndicatorSnapshot {
    const started = performance.now();
    const closes = candles.map((c) => c.close);
    const snapshot: IndicatorSnapshot = {
      sma20: calcSMA(closes, 20),
      sma50: calcSMA(closes, 50),
      ema12: calcEMA(closes, 12),
      ema26: calcEMA(closes, 26),
      rsi14: calcRSI(closes, 14),
      macd: calcMACD(closes, 12, 26, 9),
      bollinger: calcBollingerBands(closes, 20, 2),
      atr14: calcATR(candles, 14),
      momentum10: calcMomentum(closes, 10),
      zScore20: calcZScore(closes, 20),
    };
    this.indicatorsComputed += 1;
    this.recordSuccess(performance.now() - started);
    return snapshot;
  }

  computeStats(candles: Candle[], timeframe: Timeframe): StatisticalSummary | null {
    if (candles.length < 3) return null;
    const closes = candles.map((c) => c.close);
    const returns: number[] = [];
    for (let i = 1; i < closes.length; i += 1) {
      returns.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    const n = returns.length;
    const mean = returns.reduce((a, b) => a + b, 0) / n;
    const variance = returns.reduce((acc, r) => acc + (r - mean) ** 2, 0) / Math.max(1, n - 1);
    const std = Math.sqrt(variance);
    let skewness = 0;
    let excessKurtosis = 0;
    if (std > 0 && n > 3) {
      skewness = returns.reduce((acc, r) => acc + ((r - mean) / std) ** 3, 0) / n;
      excessKurtosis = returns.reduce((acc, r) => acc + ((r - mean) / std) ** 4, 0) / n - 3;
    }
    const annFactor = Math.sqrt(BARS_PER_YEAR[timeframe] ?? 252);
    return {
      sampleSize: candles.length,
      lastClose: closes[closes.length - 1],
      meanReturnPct: Number((mean * 100).toFixed(4)),
      volatilityPct: Number((std * 100).toFixed(4)),
      annualizedVolatilityPct: Number((std * annFactor * 100).toFixed(2)),
      skewness: Number(skewness.toFixed(3)),
      excessKurtosis: Number(excessKurtosis.toFixed(3)),
      minLow: Math.min(...candles.map((c) => c.low)),
      maxHigh: Math.max(...candles.map((c) => c.high)),
      totalReturnPct: Number((((closes[closes.length - 1] - closes[0]) / closes[0]) * 100).toFixed(2)),
    };
  }

  generateSignals(
    strategyId: StrategyId,
    candles: Candle[],
    rawParams: Record<string, number>,
  ): { signals: StrategySignal[]; resolvedParams: Record<string, number> } {
    const started = performance.now();
    const def = this.getStrategy(strategyId);
    if (!def) {
      this.recordError("UNKNOWN_STRATEGY", new Error(`Unknown strategy: ${strategyId}`), false);
      throw new Error(`Unknown strategy: ${strategyId}`);
    }
    const resolved: Record<string, number> = {};
    for (const p of def.params) {
      const candidate = Number(rawParams[p.key]);
      resolved[p.key] = Number.isFinite(candidate)
        ? Math.min(p.max, Math.max(p.min, candidate))
        : p.defaultValue;
    }

    const closes = candles.map((c) => c.close);
    const signals: StrategySignal[] = new Array(candles.length).fill("HOLD");

    if (strategyId === "EMA_CROSSOVER") {
      const fastP = Math.round(resolved.fastPeriod);
      const slowP = Math.max(fastP + 1, Math.round(resolved.slowPeriod));
      resolved.fastPeriod = fastP;
      resolved.slowPeriod = slowP;
      const fast = calcEMA(closes, fastP);
      const slow = calcEMA(closes, slowP);
      for (let i = 1; i < closes.length; i += 1) {
        if (fast[i] === null || slow[i] === null || fast[i - 1] === null || slow[i - 1] === null) continue;
        if ((fast[i - 1] as number) <= (slow[i - 1] as number) && (fast[i] as number) > (slow[i] as number)) {
          signals[i] = "BUY";
        } else if ((fast[i - 1] as number) >= (slow[i - 1] as number) && (fast[i] as number) < (slow[i] as number)) {
          signals[i] = "SELL";
        }
      }
    } else if (strategyId === "RSI_MEAN_REVERSION") {
      const rsi = calcRSI(closes, Math.round(resolved.rsiPeriod));
      const oversold = resolved.oversold;
      const overbought = Math.max(oversold + 10, resolved.overbought);
      resolved.overbought = overbought;
      for (let i = 1; i < closes.length; i += 1) {
        if (rsi[i] === null || rsi[i - 1] === null) continue;
        if ((rsi[i - 1] as number) <= oversold && (rsi[i] as number) > oversold) signals[i] = "BUY";
        else if ((rsi[i] as number) >= overbought) signals[i] = "SELL";
      }
    } else if (strategyId === "BOLLINGER_BREAKOUT") {
      const bb = calcBollingerBands(closes, Math.round(resolved.period), resolved.stdDev);
      for (let i = 1; i < closes.length; i += 1) {
        if (bb.upper[i] === null || bb.middle[i] === null) continue;
        if (closes[i] > (bb.upper[i] as number) && closes[i - 1] <= (bb.upper[i - 1] ?? Infinity)) {
          signals[i] = "BUY";
        } else if (closes[i] < (bb.middle[i] as number)) {
          signals[i] = "SELL";
        }
      }
    } else if (strategyId === "MACD_MOMENTUM") {
      const fastP = Math.round(resolved.fastPeriod);
      const slowP = Math.max(fastP + 2, Math.round(resolved.slowPeriod));
      resolved.fastPeriod = fastP;
      resolved.slowPeriod = slowP;
      const macd = calcMACD(closes, fastP, slowP, Math.round(resolved.signalPeriod));
      for (let i = 1; i < closes.length; i += 1) {
        const hPrev = macd.histogram[i - 1];
        const hCurr = macd.histogram[i];
        if (hPrev === null || hCurr === null) continue;
        if (hPrev <= 0 && hCurr > 0) signals[i] = "BUY";
        else if (hPrev >= 0 && hCurr < 0) signals[i] = "SELL";
      }
    } else if (strategyId === "DUAL_FACTOR_VOL") {
      const ema = calcEMA(closes, Math.round(resolved.emaPeriod));
      const rsi = calcRSI(closes, Math.round(resolved.rsiPeriod));
      const floor = resolved.rsiFloor;
      for (let i = 1; i < closes.length; i += 1) {
        if (ema[i] === null || rsi[i] === null || rsi[i - 1] === null) continue;
        const uptrend = closes[i] > (ema[i] as number);
        if (uptrend && (rsi[i - 1] as number) <= floor && (rsi[i] as number) > floor) {
          signals[i] = "BUY";
        } else if (closes[i] < (ema[i] as number) || (rsi[i] as number) > 74) {
          signals[i] = "SELL";
        }
      }
    } else if (strategyId === "VOL_CONFIRMED_EMA_ATR") {
      const fastP = Math.round(resolved.fastPeriod);
      const slowP = Math.max(fastP + 2, Math.round(resolved.slowPeriod));
      const atrP = Math.round(resolved.atrPeriod);
      const atrMult = resolved.atrStopMult;
      const volP = Math.round(resolved.volumePeriod);
      const volMult = resolved.volumeMult;
      resolved.fastPeriod = fastP;
      resolved.slowPeriod = slowP;
      const fast = calcEMA(closes, fastP);
      const slow = calcEMA(closes, slowP);
      const atr = calcATR(candles, atrP);
      const volumes = candles.map((c) => c.volume);
      const hasReliableVolume = volumes.some((v) => v > 0);
      const volSma = hasReliableVolume ? calcSMA(volumes, volP) : [];

      let inPosition = false;
      let highestClose = 0;

      for (let i = 1; i < closes.length; i += 1) {
        if (fast[i] === null || slow[i] === null || fast[i - 1] === null || slow[i - 1] === null) continue;
        const crossedUp =
          (fast[i - 1] as number) <= (slow[i - 1] as number) && (fast[i] as number) > (slow[i] as number);
        const crossedDown =
          (fast[i - 1] as number) >= (slow[i - 1] as number) && (fast[i] as number) < (slow[i] as number);

        if (!inPosition && crossedUp) {
          const volBaseline = hasReliableVolume ? volSma[i] : null;
          const volOk =
            !hasReliableVolume || volBaseline === null || volBaseline <= 0
              ? true
              : volumes[i] >= volBaseline * volMult;
          if (volOk) {
            signals[i] = "BUY";
            inPosition = true;
            highestClose = closes[i];
          }
        } else if (inPosition) {
          if (closes[i] > highestClose) highestClose = closes[i];
          const curAtr = atr[i];
          const trailHit = curAtr !== null && closes[i] < highestClose - atrMult * curAtr;
          if (crossedDown || trailHit) {
            signals[i] = "SELL";
            inPosition = false;
            highestClose = 0;
          }
        }
      }
    }

    this.signalsGenerated += 1;
    this.recordSuccess(performance.now() - started);
    return { signals, resolvedParams: resolved };
  }

  generateSignalEvents(
    strategyId: StrategyId,
    candles: Candle[],
    rawParams: Record<string, number> = {},
  ) {
    const def = this.getStrategy(strategyId);
    const { signals, resolvedParams } = this.generateSignals(strategyId, candles, rawParams);
    const indicators = this.computeIndicators(candles);
    const events: Array<{
      strategyId: StrategyId;
      strategyVersion: string;
      timestamp: number;
      signal: "BUY" | "SELL";
      price: number;
      barIndex: number;
      rationale: string;
      inputs: Record<string, number | null>;
    }> = [];

    const round = (v: number | null) => (v === null || !Number.isFinite(v) ? null : Number(v.toFixed(6)));
    for (let i = 0; i < candles.length; i += 1) {
      const sig = signals[i];
      if (sig === "BUY" || sig === "SELL") {
        const rationale =
          sig === "BUY"
            ? `${def?.id ?? strategyId} entry rule triggered (causal bar ${i})`
            : `${def?.id ?? strategyId} exit rule triggered (causal bar ${i})`;
        events.push({
          strategyId,
          strategyVersion: def?.version ?? "1.0.0",
          timestamp: candles[i].timestamp,
          signal: sig,
          price: candles[i].close,
          barIndex: i,
          rationale,
          inputs: {
            ema12: round(indicators.ema12[i]),
            ema26: round(indicators.ema26[i]),
            rsi14: round(indicators.rsi14[i]),
            macdHistogram: round(indicators.macd.histogram[i]),
            bbUpper: round(indicators.bollinger.upper[i]),
            bbMiddle: round(indicators.bollinger.middle[i]),
            atr14: round(indicators.atr14[i]),
            zScore20: round(indicators.zScore20[i]),
          },
        });
      }
    }
    return { signals, resolvedParams, events };
  }

  protected getMetrics() {
    return {
      strategiesRegistered: STRATEGY_LIBRARY.length,
      indicatorsComputed: this.indicatorsComputed,
      signalsGenerated: this.signalsGenerated,
    };
  }
}
