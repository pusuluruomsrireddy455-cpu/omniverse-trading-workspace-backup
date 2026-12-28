import { BaseOmniverseEngine } from "./engine-base.js";
import type { Candle, DataProvenance, ForecastPoint, ForecastResult, Timeframe } from "./types.js";

const TIMEFRAME_MS: Record<Timeframe, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

function fitLogLinearTrend(closes: number[]): { slope: number; ewmaVol: number } {
  const clean = closes.filter((c) => Number.isFinite(c) && c > 0);
  const n = clean.length;
  if (n < 3) return { slope: 0, ewmaVol: 0.005 };
  const logPrices = clean.map((c) => Math.log(c));
  const xMean = (n - 1) / 2;
  const yMean = logPrices.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = i - xMean;
    num += dx * (logPrices[i] - yMean);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;

  // EWMA volatility of log returns (RiskMetrics lambda = 0.94)
  const lambda = 0.94;
  let varEst = 0;
  let initialized = false;
  for (let i = 1; i < n; i += 1) {
    const r = logPrices[i] - logPrices[i - 1];
    if (!initialized) {
      varEst = r * r;
      initialized = true;
    } else {
      varEst = lambda * varEst + (1 - lambda) * r * r;
    }
  }
  const ewmaVol = Math.max(0.0005, Math.sqrt(varEst));
  // Dampen extreme trend slopes so cones stay mathematically disciplined
  const clampedSlope = Math.max(-ewmaVol * 0.35, Math.min(ewmaVol * 0.35, slope));
  return { slope: clampedSlope, ewmaVol };
}

export class OmniPredictEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_PREDICT" as const;
  readonly code = "E4";
  readonly name = "OMNI PREDICT";
  readonly division = "PROPRIETARY_TRADING" as const;
  readonly responsibility =
    "Transparent statistical forecasting with OLS log-trend, EWMA volatility cones, uncertainty intervals, and rolling out-of-sample evaluation.";
  protected readonly inputs = ["Validated Candle[]", "Horizon step count"];
  protected readonly outputs = ["ForecastResult (mean + 68%/95% intervals)", "Directional accuracy & MAE/RMSE"];

  private forecastsGenerated = 0;

  forecast(
    symbol: string,
    timeframe: Timeframe,
    candles: Candle[],
    provenance: DataProvenance,
    horizonSteps = 12,
  ): ForecastResult {
    const started = performance.now();
    if (candles.length < 30) {
      this.recordError("INSUFFICIENT_HISTORY", new Error("Need >= 30 candles for forecast"), false);
      throw new Error("Minimum 30 validated candles required for probabilistic forecast.");
    }

    const horizon = Math.min(Math.max(Math.round(horizonSteps), 3), 36);
    const closes = candles.map((c) => c.close);
    const windowSize = Math.min(60, closes.length);
    const trainWindow = closes.slice(-windowSize);
    const { slope, ewmaVol } = fitLogLinearTrend(trainWindow);

    const lastCandle = candles[candles.length - 1];
    const currentPrice = lastCandle.close;
    const stepMs = TIMEFRAME_MS[timeframe];

    const points: ForecastPoint[] = [];
    for (let h = 1; h <= horizon; h += 1) {
      const meanLog = Math.log(currentPrice) + slope * h;
      const sigmaH = ewmaVol * Math.sqrt(h);
      points.push({
        step: h,
        timestamp: lastCandle.timestamp + h * stepMs,
        mean: Number(Math.exp(meanLog).toFixed(6)),
        lower68: Number(Math.exp(meanLog - sigmaH).toFixed(6)),
        upper68: Number(Math.exp(meanLog + sigmaH).toFixed(6)),
        lower95: Number(Math.exp(meanLog - 1.96 * sigmaH).toFixed(6)),
        upper95: Number(Math.exp(meanLog + 1.96 * sigmaH).toFixed(6)),
      });
    }

    // Honest rolling 1-step-ahead out-of-sample evaluation on last min(30, n-25) bars
    const evalStart = Math.max(25, closes.length - 30);
    let absErrSum = 0;
    let sqErrSum = 0;
    let dirHits = 0;
    let in68 = 0;
    let in95 = 0;
    let evalCount = 0;

    for (let i = evalStart; i < closes.length; i += 1) {
      const hist = closes.slice(Math.max(0, i - 45), i);
      const fit = fitLogLinearTrend(hist);
      const last = hist[hist.length - 1];
      const pred = last * Math.exp(fit.slope);
      const actual = closes[i];
      const err = actual - pred;
      absErrSum += Math.abs(err);
      sqErrSum += err * err;
      if ((pred - last) * (actual - last) >= 0) dirHits += 1;
      const lo68 = last * Math.exp(fit.slope - fit.ewmaVol);
      const hi68 = last * Math.exp(fit.slope + fit.ewmaVol);
      const lo95 = last * Math.exp(fit.slope - 1.96 * fit.ewmaVol);
      const hi95 = last * Math.exp(fit.slope + 1.96 * fit.ewmaVol);
      if (actual >= lo68 && actual <= hi68) in68 += 1;
      if (actual >= lo95 && actual <= hi95) in95 += 1;
      evalCount += 1;
    }

    this.forecastsGenerated += 1;
    this.recordSuccess(performance.now() - started);

    return {
      symbol,
      timeframe,
      provenance,
      model: "Damped Log-Linear Trend + EWMA Volatility Cone (lambda=0.94)",
      horizonSteps: horizon,
      currentPrice,
      slopePerBarPct: Number((slope * 100).toFixed(4)),
      ewmaVolPerBarPct: Number((ewmaVol * 100).toFixed(4)),
      points,
      evaluation: {
        validationBars: evalCount,
        directionalAccuracyPct: evalCount > 0 ? Number(((dirHits / evalCount) * 100).toFixed(1)) : null,
        mae: evalCount > 0 ? Number((absErrSum / evalCount).toFixed(6)) : null,
        rmse: evalCount > 0 ? Number(Math.sqrt(sqErrSum / evalCount).toFixed(6)) : null,
        band68CoveragePct: evalCount > 0 ? Number(((in68 / evalCount) * 100).toFixed(1)) : null,
        band95CoveragePct: evalCount > 0 ? Number(((in95 / evalCount) * 100).toFixed(1)) : null,
      },
      generatedAt: Date.now(),
      disclaimer:
        "Statistical baseline model only. Not predictive certainty or financial advice; market regimes shift abruptly.",
    };
  }

  protected getMetrics() {
    return {
      forecastsGenerated: this.forecastsGenerated,
      modelFamily: "Statistical EWMA",
    };
  }
}
