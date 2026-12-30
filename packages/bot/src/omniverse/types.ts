/**
 * OMNIVERSE TRADING — Core Intelligence Engine Contracts
 * Built on OpenTrader (Apache-2.0 License).
 * Strictly enforces PAPER_TRADING_ONLY mode and explicit data provenance.
 */

export type BusinessDivision = "PROPRIETARY_TRADING" | "FINANCIAL_TECHNOLOGY";

export type EngineId =
  | "OMNI_DATA"
  | "OMNI_INTELLIGENCE"
  | "OMNI_QUANT"
  | "OMNI_PREDICT"
  | "OMNI_BACKTEST"
  | "OMNI_GUARD"
  | "OMNI_EXECUTE"
  | "OMNI_PERFORMANCE";

export type EngineHealthStatus = "HEALTHY" | "DEGRADED" | "OFFLINE" | "SIMULATED";

export type DataProvenance = "LIVE" | "DELAYED" | "HISTORICAL" | "CACHED" | "SIMULATED" | "UNAVAILABLE";

export type MarketClass = "CRYPTO" | "NSE_BSE" | "INTL_EQUITIES" | "FOREX" | "COMMODITIES";

export type MarketSessionState = "PRE_OPEN" | "OPEN" | "POST_CLOSE" | "CLOSED" | "UNKNOWN";

export type Timeframe = "5m" | "15m" | "1h" | "4h" | "1d";

export type OrderSide = "BUY" | "SELL";
export type OrderType = "MARKET" | "LIMIT";
export type OrderStatus = "OPEN" | "PARTIALLY_FILLED" | "FILLED" | "CANCELLED" | "REJECTED";

export interface Candle {
  timestamp: number; // Unix ms UTC
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Instrument {
  symbol: string;
  displayName: string;
  marketClass: MarketClass;
  venue: string;
  exchange?: "NSE" | "BSE" | "CRYPTO" | "NASDAQ" | "NYSE" | "NYSE_ARCA" | "LSE" | "XETRA" | "TSE" | "FX" | "COMMODITY";
  segment?: "INDEX" | "EQUITY" | "ETF" | "SPOT" | "FOREX" | "COMMODITY";
  region?: "INDIA" | "US" | "UK" | "EUROPE" | "ASIA" | "GLOBAL";
  timezone?: string;
  tradingsymbol?: string;
  baseCurrency: string;
  quoteCurrency: string;
  providerSymbol: string;
  providerMappings?: {
    alphaVantage?: string;
    twelveData?: string;
    coingeckoId?: string;
    binance?: string;
    yahoo?: string;
  };
  minQty: number;
  qtyStep?: number;
  lotSize?: number;
  tickSize: number;
  tradable?: boolean; // false for cash-non-tradable benchmark indices (e.g. NIFTY50)
  brokerSymbols?: {
    kite?: string;
    upstox?: string;
    dhan?: { securityId: string; exchangeSegment: string };
  };
}

export interface VerifiedQuote {
  provider: string;
  symbol: string;
  exchange: string;
  currency: string;
  price: number;
  open?: number | null;
  high?: number | null;
  low?: number | null;
  previousClose?: number | null;
  volume?: number | null;
  timestamp: number | null; // Unix ms UTC of quote/bar
  dataAgeMs: number | null;
  isStale: boolean;
  provenance: DataProvenance;
  marketStatus: MarketSessionState;
  fetchedAt: number;
  disclaimer: string;
  error?: string;
}

export interface DataQualityReport {
  rawCount: number;
  validCount: number;
  duplicatesRemoved: number;
  invalidDropped: number;
  gapsDetected: number;
  stalenessMs: number | null;
  qualityScore: number; // 0-100 deterministic validation metric
  issues: string[];
}

export interface MarketSeriesResult {
  symbol: string;
  marketClass: MarketClass;
  exchange?: string;
  currency?: string;
  timeframe: Timeframe;
  source: string;
  provenance: DataProvenance;
  candles: Candle[];
  quality: DataQualityReport;
  fetchedAt: number;
  lastCandleTimestamp?: number | null;
  dataAgeMs?: number | null;
  marketStatus?: MarketSessionState;
  disclaimer: string;
  error?: string;
}

export type EngineOperationalState = "RUNNING" | "STOPPED" | "DEGRADED" | "OFFLINE";

export type EngineControlAction = "HEALTH_CHECK" | "START" | "STOP" | "RESET_TELEMETRY";

export interface EngineErrorRecord {
  timestamp: number;
  code: string;
  message: string;
}

export interface EngineExecutionRecord {
  id: string;
  timestamp: number;
  action: string;
  status: "OK" | "WARN" | "ERROR";
  latencyMs: number | null;
  detail: string;
}

export interface EngineLogEntry {
  id: string;
  timestamp: number;
  level: "INFO" | "WARN" | "ERROR";
  code: string;
  message: string;
}

export interface EngineDiagnosticCheck {
  name: string;
  ok: boolean;
  detail: string;
}

export interface EngineDiagnosticResult {
  engineId: EngineId;
  code: string;
  name: string;
  status: EngineHealthStatus;
  operationalState: EngineOperationalState;
  ok: boolean;
  latencyMs: number;
  checkedAt: number;
  heartbeatAt: number;
  criticalProtected: boolean;
  summary: string;
  checks: EngineDiagnosticCheck[];
}

export interface EngineSnapshot {
  id: EngineId;
  code: string;
  name: string;
  division: BusinessDivision;
  responsibility: string;
  status: EngineHealthStatus;
  operationalState?: EngineOperationalState;
  criticalProtected?: boolean;
  dependencies?: EngineId[];
  startedAt?: number;
  lastHeartbeatAt?: number;
  lastDiagnosticAt?: number | null;
  lastDiagnosticSummary?: string | null;
  executionHistoryCount?: number;
  supportedControls?: EngineControlAction[];
  lastUpdated: number;
  invocationCount: number;
  errorCount: number;
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
  metrics: Record<string, number | string | boolean | null>;
  recentErrors: EngineErrorRecord[];
  interfaces: {
    inputs: string[];
    outputs: string[];
  };
}

export interface EngineDetailsSnapshot extends EngineSnapshot {
  operationalState: EngineOperationalState;
  criticalProtected: boolean;
  dependencies: EngineId[];
  dependentEngines: EngineId[];
  startedAt: number;
  lastHeartbeatAt: number;
  lastDiagnosticAt: number | null;
  lastDiagnosticSummary: string | null;
  lastDiagnostic: EngineDiagnosticResult | null;
  executionHistory: EngineExecutionRecord[];
  recentLogs: EngineLogEntry[];
  supportedControls: EngineControlAction[];
  safetyNotice: string | null;
}

export interface EngineContract {
  readonly id: EngineId;
  readonly code: string;
  readonly name: string;
  readonly division: BusinessDivision;
  readonly responsibility: string;
  readonly criticalProtected?: boolean;
  health(): EngineSnapshot;
  runHealthCheck?(extraChecks?: EngineDiagnosticCheck[]): EngineDiagnosticResult;
  startEngine?(actor: string): { ok: boolean; changed: boolean; message: string; snapshot: EngineSnapshot };
  stopEngine?(
    actor: string,
    reason?: string,
  ): { ok: boolean; changed: boolean; blocked?: boolean; code?: string; message: string; snapshot: EngineSnapshot };
  resetTelemetry?(actor: string): { ok: boolean; message: string; snapshot: EngineSnapshot };
  getDetails?(dependencies: EngineId[], dependentEngines: EngineId[]): EngineDetailsSnapshot;
  getRecentLogs?(limit?: number): EngineLogEntry[];
}

export interface IndicatorSnapshot {
  sma20: (number | null)[];
  sma50: (number | null)[];
  ema12: (number | null)[];
  ema26: (number | null)[];
  rsi14: (number | null)[];
  macd: {
    line: (number | null)[];
    signal: (number | null)[];
    histogram: (number | null)[];
  };
  bollinger: {
    middle: (number | null)[];
    upper: (number | null)[];
    lower: (number | null)[];
    bandwidth: (number | null)[];
  };
  atr14: (number | null)[];
  momentum10: (number | null)[];
  zScore20: (number | null)[];
}

export interface StatisticalSummary {
  sampleSize: number;
  lastClose: number;
  meanReturnPct: number;
  volatilityPct: number;
  annualizedVolatilityPct: number;
  skewness: number;
  excessKurtosis: number;
  minLow: number;
  maxHigh: number;
  totalReturnPct: number;
}

export type StrategyId =
  | "EMA_CROSSOVER"
  | "RSI_MEAN_REVERSION"
  | "BOLLINGER_BREAKOUT"
  | "MACD_MOMENTUM"
  | "DUAL_FACTOR_VOL"
  | "VOL_CONFIRMED_EMA_ATR";

export interface StrategyParamSpec {
  key: string;
  label: string;
  type: "number";
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface StrategyDefinition {
  id: StrategyId;
  version: string;
  name: string;
  category: "TREND" | "MEAN_REVERSION" | "BREAKOUT" | "MOMENTUM" | "HYBRID";
  division: BusinessDivision;
  description: string;
  entryRule: string;
  exitRule: string;
  indicators: string[];
  minBars: number;
  supportsVolumeConfirmation: boolean;
  assumptions: string[];
  params: StrategyParamSpec[];
  riskNotes: string;
}

export type MarketRegime =
  | "TRENDING_UP"
  | "TRENDING_DOWN"
  | "RANGING"
  | "HIGH_VOLATILITY"
  | "LOW_VOLATILITY"
  | "INSUFFICIENT_DATA";

export interface ResearchNote {
  id: string;
  symbol: string;
  division: BusinessDivision;
  title: string;
  summary: string;
  sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
  tags: string[];
  createdAt: number;
  author: string;
}

export interface IntelligenceReport {
  symbol: string;
  timeframe: Timeframe;
  provenance: DataProvenance;
  regime: MarketRegime;
  trendStrength: number; // 0..1
  volatilityAnnualizedPct: number;
  rsi14Latest: number | null;
  zScore20Latest: number | null;
  momentum10Latest: number | null;
  atr14Latest: number | null;
  supportLevels: number[];
  resistanceLevels: number[];
  keyObservations: string[];
  limitations: string[];
  stats: StatisticalSummary | null;
  evaluatedAt: number;
}

export interface ForecastPoint {
  step: number;
  timestamp: number;
  mean: number;
  lower68: number;
  upper68: number;
  lower95: number;
  upper95: number;
}

export interface ForecastResult {
  symbol: string;
  timeframe: Timeframe;
  provenance: DataProvenance;
  model: string;
  horizonSteps: number;
  currentPrice: number;
  slopePerBarPct: number;
  ewmaVolPerBarPct: number;
  points: ForecastPoint[];
  evaluation: {
    validationBars: number;
    directionalAccuracyPct: number | null;
    mae: number | null;
    rmse: number | null;
    band68CoveragePct: number | null;
    band95CoveragePct: number | null;
  };
  generatedAt: number;
  disclaimer: string;
}

export type BacktestExecutionTiming = "SIGNAL_CLOSE" | "NEXT_OPEN";

export interface BacktestConfig {
  symbol: string;
  timeframe: Timeframe;
  strategyId: StrategyId;
  params: Record<string, number>;
  initialCapital: number;
  positionSizePct: number;
  feeBps: number;
  slippageBps: number;
  spreadBps: number;
  outOfSamplePct: number; // 0..50
  executionTiming?: BacktestExecutionTiming;
  stopLossPct?: number; // Optional fixed stop-loss %, e.g. 3 => -3%
  takeProfitPct?: number; // Optional fixed take-profit %, e.g. 6 => +6%
  candles: Candle[];
  provenance: DataProvenance;
  source: string;
}

export interface BacktestTrade {
  entryTime: number;
  exitTime: number;
  side: "LONG";
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  grossPnl: number;
  fees: number;
  slippageCost: number;
  netPnl: number;
  returnPct: number;
  barsHeld: number;
  exitReason?: "SIGNAL" | "STOP_LOSS" | "TAKE_PROFIT" | "END_OF_DATA";
  segment: "IN_SAMPLE" | "OUT_OF_SAMPLE";
}

export interface BacktestMetrics {
  netPnl: number;
  grossPnl: number;
  grossReturnPct: number;
  totalReturnPct: number;
  winRatePct: number;
  profitFactor: number | null;
  maxDrawdownAbs: number;
  maxDrawdownPct: number;
  sharpeRatio: number | null;
  sortinoRatio: number | null;
  calmarRatio: number | null;
  volatilityAnnualizedPct: number | null;
  expectancyUsd: number;
  avgWin: number;
  avgLoss: number;
  largestWinUsd: number;
  largestLossUsd: number;
  avgHoldingBars: number;
  maxConsecutiveLosses: number;
  tradeCount: number;
  tradesPer100Bars: number;
  exposurePct: number;
  totalFees: number;
  totalSlippageCost: number;
  finalEquity: number;
}

export interface BacktestEquityPoint {
  timestamp: number;
  equity: number;
  drawdownPct: number;
  segment: "IN_SAMPLE" | "OUT_OF_SAMPLE";
}

export interface BacktestDataValidationReport {
  valid: boolean;
  totalBars: number;
  strictlyMonotonic: boolean;
  duplicateTimestamps: number;
  ohlcViolations: number;
  nonPositivePrices: number;
  negativeVolumes: number;
  gapCount: number;
  errors: string[];
  warnings: string[];
}

export interface BacktestResult {
  id: string;
  configHash: string;
  strategyVersion: string;
  symbol: string;
  timeframe: Timeframe;
  strategyId: StrategyId;
  strategyName: string;
  params: Record<string, number>;
  provenance: DataProvenance;
  source: string;
  executionTiming: BacktestExecutionTiming;
  periodStart: number;
  periodEnd: number;
  barCount: number;
  splitIndex: number;
  inSampleRange: { start: number; end: number; bars: number };
  outOfSampleRange: { start: number; end: number; bars: number } | null;
  crossSplitTrades: number;
  stopLossExits: number;
  takeProfitExits: number;
  forcedCloseAtEnd: boolean;
  cashMinObserved: number;
  initialCapital: number;
  metrics: BacktestMetrics;
  inSampleMetrics: BacktestMetrics;
  outOfSampleMetrics: BacktestMetrics;
  sampleAdequacy: "SUFFICIENT_SAMPLE" | "INSUFFICIENT_EVIDENCE";
  dataValidation?: BacktestDataValidationReport;
  equityCurve: BacktestEquityPoint[];
  trades: BacktestTrade[];
  assumptions: string[];
  limitations: string[];
  executedAt: number;
}

export interface RiskLimits {
  maxPositionExposurePct: number;
  maxPortfolioExposurePct: number;
  maxOrderNotionalUsd: number;
  dailyLossLimitUsd: number;
  maxDrawdownPct: number;
  duplicateWindowMs: number;
  allowedMarketClasses: MarketClass[];
  allowedSymbols?: string[]; // Optional explicit instrument allowlist (empty/omitted = all in allowedMarketClasses)
  maxQuoteAgeMs?: number; // Optional max quote age for LIVE execution checks
}

export interface RiskKillSwitchState {
  engaged: boolean;
  reason: string | null;
  updatedAt: number;
  updatedBy: string;
}

export interface RiskAuditEntry {
  id: string;
  timestamp: number;
  decision: "ALLOWED" | "REJECTED" | "KILL_SWITCH" | "LIMIT_UPDATE";
  code: string;
  symbol: string | null;
  side: OrderSide | null;
  notionalUsd: number | null;
  reason: string;
  prevHash?: string;
  entryHash?: string;
}

export interface RiskValidationRequest {
  symbol: string;
  marketClass: MarketClass;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  price: number;
  portfolioEquity: number;
  peakEquity: number;
  dailyRealizedPnl: number;
  currentPositionNotional: number;
  totalOpenNotional: number;
  strategyId?: string;
  isDirectlyTradable?: boolean;
  priceProvenance?: DataProvenance;
  priceTimestamp?: number | null;
  isStaleQuote?: boolean;
  allowStaleForTesting?: boolean;
}

export interface RiskValidationResult {
  allowed: boolean;
  code: string;
  reason: string;
  auditId: string;
}

export interface PaperOrderRequest {
  symbol: string;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  limitPrice?: number;
  referencePrice?: number;
  priceSource?: string;
  priceProvenance?: DataProvenance;
  priceTimestamp?: number | null;
  isStaleQuote?: boolean;
  strategyId?: string;
  clientOrderId?: string; // Optional idempotency key to prevent duplicate submissions
  mode?: string; // Explicitly checked to reject non-paper modes
}

export interface PaperOrderEstimatedCharges {
  exchange: "NSE" | "BSE";
  currency: "INR";
  brokerageInr: number;
  sttInr: number;
  exchangeTxnChargeInr: number;
  sebiFeeInr: number;
  stampDutyInr: number;
  gstInr: number;
  totalChargesInr: number;
  effectiveBps: number;
  isEstimate: true;
  disclaimer: string;
}

export interface PaperOrder {
  id: string;
  symbol: string;
  marketClass: MarketClass;
  side: OrderSide;
  type: OrderType;
  quantity: number;
  limitPrice: number | null;
  filledPrice: number | null;
  feeUsd: number;
  slippageUsd: number;
  notionalUsd: number;
  status: OrderStatus;
  strategyId: string;
  riskAuditId: string;
  priceSource?: string;
  priceProvenance?: DataProvenance;
  priceTimestamp?: number | null;
  createdAt: number;
  updatedAt: number;
  executionMode: "PAPER_ONLY";
  rejectionReason?: string;
  currency?: string;
  exchange?: string;
  warning?: string;
  estimatedCharges?: PaperOrderEstimatedCharges;
}

export interface PaperPosition {
  symbol: string;
  marketClass: MarketClass;
  quantity: number;
  avgEntryPrice: number;
  lastPrice: number;
  marketValueUsd: number;
  unrealizedPnlUsd: number;
  unrealizedPnlPct: number;
  realizedPnlUsd: number;
  priceProvenance?: DataProvenance;
  priceTimestamp?: number | null;
  currency?: string;
  exchange?: string;
  updatedAt: number;
}

export interface PaperTrade {
  id: string;
  orderId: string;
  symbol: string;
  side: OrderSide;
  quantity: number;
  price: number;
  feeUsd: number;
  slippageUsd: number;
  realizedPnlUsd: number;
  strategyId: string;
  priceSource?: string;
  priceProvenance?: DataProvenance;
  priceTimestamp?: number | null;
  executedAt: number;
  executionMode: "PAPER_ONLY";
  currency?: string;
  exchange?: string;
}

export interface JournalEntry {
  id: string;
  symbol: string;
  strategyId: string;
  title: string;
  rationale: string;
  outcome: string;
  createdAt: number;
}

export interface PersistedOmniverseState {
  version: 1;
  paper: {
    initialCashUsd: number;
    cashUsd: number;
    peakEquityUsd: number;
    realizedPnlUsd: number;
    dailyRealizedPnlUsd: number;
    dailyPnlDate: string;
    cumulativeBuyFeesUsd?: number;
    cumulativeFeesUsd?: number;
    cumulativeSlippageUsd?: number;
    orders: PaperOrder[];
    positions: Record<string, PaperPosition>;
    trades: PaperTrade[];
    equityHistory: { timestamp: number; equity: number }[];
    processedClientOrderIds?: string[];
  };
  risk: {
    limits: RiskLimits;
    killSwitch: RiskKillSwitchState;
    auditLog: RiskAuditEntry[];
  };
  researchNotes: ResearchNote[];
  journal: JournalEntry[];
  backtestHistory: BacktestResult[];
  indiaPortfolios?: Record<string, unknown>;
  indiaWatchlist?: string[];
  boardroom?: unknown;
  boardroomLiveHistory?: unknown;
  autonomousPipeline?: unknown;
  marketScheduler?: unknown;
  copyStrategies?: unknown;
  financialDocuments?: unknown;
}

export type ValidationStatus =
  | "RESEARCH_CANDIDATE"
  | "FRAGILE"
  | "OVERFIT_FLAGGED"
  | "INSUFFICIENT_EVIDENCE";

export interface SplitSegmentSummary {
  segment: "TRAIN" | "VALIDATION" | "TEST";
  startTimestamp: number;
  endTimestamp: number;
  barCount: number;
  metrics: BacktestMetrics;
  sampleAdequacy: "SUFFICIENT_SAMPLE" | "INSUFFICIENT_EVIDENCE";
}

export interface WalkForwardFoldResult {
  foldIndex: number;
  trainRange: { start: number; end: number; bars: number };
  testRange: { start: number; end: number; bars: number };
  trainReturnPct: number;
  testReturnPct: number;
  testTradeCount: number;
  testMaxDrawdownPct: number;
  testSharpeRatio: number | null;
}

export interface WalkForwardReport {
  strategyId: StrategyId;
  strategyVersion: string;
  symbol: string;
  timeframe: Timeframe;
  provenance: DataProvenance;
  folds: WalkForwardFoldResult[];
  aggregateTestReturnPct: number | null;
  meanFoldTestReturnPct: number | null;
  positiveFoldRatePct: number | null;
  status: "COMPLETED" | "INSUFFICIENT_EVIDENCE";
  limitations: string[];
}

export interface CostSensitivityRow {
  multiplier: number;
  feeBps: number;
  slippageBps: number;
  spreadBps: number;
  totalReturnPct: number;
  netPnl: number;
  tradeCount: number;
  totalFees: number;
  totalSlippageCost: number;
}

export interface ParamSensitivityRow {
  paramKey: string;
  value: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  sharpeRatio: number | null;
  tradeCount: number;
}

export interface RegimePerformanceRow {
  regime: MarketRegime;
  bars: number;
  sharePct: number;
  meanBarReturnPct: number;
  strategyMeanReturnPct: number;
}

export interface RobustnessReport {
  strategyId: StrategyId;
  strategyVersion: string;
  baselineParams: Record<string, number>;
  baselineReturnPct: number;
  oosReturnPct: number;
  overfitFlags: string[];
  costSensitivity: CostSensitivityRow[];
  paramSensitivity: ParamSensitivityRow[];
  paramReturnSpreadPct: number;
  paramSignFlips: boolean;
  regimeBreakdown: RegimePerformanceRow[];
  validationStatus: ValidationStatus;
  limitations: string[];
}

export interface StrategyComparisonEntry {
  strategyId: StrategyId;
  strategyVersion: string;
  strategyName: string;
  category: StrategyDefinition["category"];
  params: Record<string, number>;
  datasetRange: { start: number; end: number; barCount: number };
  provenance: DataProvenance;
  splits: SplitSegmentSummary[];
  fullPeriodMetrics: BacktestMetrics;
  robustness: RobustnessReport;
  validationStatus: ValidationStatus;
  limitations: string[];
}

export interface StrategyComparisonReport {
  id: string;
  symbol: string;
  timeframe: Timeframe;
  provenance: DataProvenance;
  source: string;
  datasetRange: { start: number; end: number; barCount: number };
  costAssumptions: { feeBps: number; slippageBps: number; spreadBps: number; executionTiming: BacktestExecutionTiming };
  splitPolicy: { trainPct: number; validationPct: number; testPct: number };
  strategies: StrategyComparisonEntry[];
  selectionPolicy: string;
  disclaimer: string;
  generatedAt: number;
}
