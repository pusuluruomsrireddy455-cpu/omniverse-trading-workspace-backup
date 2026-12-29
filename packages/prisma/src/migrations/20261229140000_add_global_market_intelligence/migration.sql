-- CreateTable
CREATE TABLE "MarketInstrument" (
    "instrumentId" TEXT NOT NULL PRIMARY KEY,
    "symbol" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "assetClass" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "baseCurrency" TEXT NOT NULL,
    "providerSymbol" TEXT NOT NULL,
    "tickSize" REAL NOT NULL,
    "minQty" REAL NOT NULL,
    "tradable" BOOLEAN NOT NULL DEFAULT true,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MarketProviderRecord" (
    "providerId" TEXT NOT NULL PRIMARY KEY,
    "displayName" TEXT NOT NULL,
    "tier" TEXT NOT NULL DEFAULT 'FREE',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "configured" BOOLEAN NOT NULL DEFAULT false,
    "minuteQuotaLimit" INTEGER,
    "dailyQuotaLimit" INTEGER,
    "monthlyQuotaLimit" INTEGER,
    "priority" INTEGER NOT NULL DEFAULT 50,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MarketQuoteRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "instrumentId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "assetClass" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "currency" TEXT NOT NULL,
    "volume" REAL,
    "marketCap" REAL,
    "eventTimestamp" DATETIME,
    "retrievedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT NOT NULL,
    "dataSource" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "validationStatus" TEXT NOT NULL,
    "qualityScore" INTEGER NOT NULL DEFAULT 100,
    "issuesJson" TEXT NOT NULL DEFAULT '[]'
);

-- CreateTable
CREATE TABLE "HistoricalCandleRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "instrumentId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "timestamp" DATETIME NOT NULL,
    "open" REAL NOT NULL,
    "high" REAL NOT NULL,
    "low" REAL NOT NULL,
    "close" REAL NOT NULL,
    "volume" REAL NOT NULL,
    "currency" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "retrievedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ProviderApiUsage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "providerId" TEXT NOT NULL,
    "periodType" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "cachedCount" INTEGER NOT NULL DEFAULT 0,
    "throttledCount" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "quotaLimit" INTEGER,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ProviderHealthLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "providerId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "circuitState" TEXT NOT NULL,
    "latencyMs" REAL,
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "errorClass" TEXT,
    "message" TEXT,
    "checkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "DataQualityEvent" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "symbol" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "detectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MarketScanResultRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "scanId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "assetClass" TEXT NOT NULL,
    "exchange" TEXT NOT NULL,
    "marketStatus" TEXT NOT NULL,
    "price" REAL NOT NULL,
    "currency" TEXT NOT NULL,
    "changePct" REAL,
    "volatilityPct" REAL,
    "volumeRatio" REAL,
    "trend" TEXT,
    "unusualVolume" BOOLEAN NOT NULL DEFAULT false,
    "provider" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "scannedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "HistoricalStrategyResult" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "runId" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "netReturnPct" REAL NOT NULL,
    "maxDrawdownPct" REAL NOT NULL,
    "sharpeRatio" REAL NOT NULL,
    "winRatePct" REAL NOT NULL,
    "tradeCount" INTEGER NOT NULL,
    "validationStatus" TEXT NOT NULL,
    "metricsJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "MarketInstrument_symbol_key" ON "MarketInstrument"("symbol");

-- CreateIndex
CREATE INDEX "MarketInstrument_assetClass_exchange_idx" ON "MarketInstrument"("assetClass", "exchange");

-- CreateIndex
CREATE INDEX "MarketQuoteRecord_symbol_retrievedAt_idx" ON "MarketQuoteRecord"("symbol", "retrievedAt");

-- CreateIndex
CREATE INDEX "MarketQuoteRecord_provider_retrievedAt_idx" ON "MarketQuoteRecord"("provider", "retrievedAt");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalCandleRecord_symbol_timeframe_timestamp_provider_key" ON "HistoricalCandleRecord"("symbol", "timeframe", "timestamp", "provider");

-- CreateIndex
CREATE INDEX "HistoricalCandleRecord_symbol_timeframe_timestamp_idx" ON "HistoricalCandleRecord"("symbol", "timeframe", "timestamp");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderApiUsage_providerId_periodType_periodKey_key" ON "ProviderApiUsage"("providerId", "periodType", "periodKey");

-- CreateIndex
CREATE INDEX "ProviderApiUsage_providerId_periodKey_idx" ON "ProviderApiUsage"("providerId", "periodKey");

-- CreateIndex
CREATE INDEX "ProviderHealthLog_providerId_checkedAt_idx" ON "ProviderHealthLog"("providerId", "checkedAt");

-- CreateIndex
CREATE INDEX "DataQualityEvent_symbol_detectedAt_idx" ON "DataQualityEvent"("symbol", "detectedAt");

-- CreateIndex
CREATE INDEX "DataQualityEvent_eventType_detectedAt_idx" ON "DataQualityEvent"("eventType", "detectedAt");

-- CreateIndex
CREATE INDEX "MarketScanResultRecord_symbol_scannedAt_idx" ON "MarketScanResultRecord"("symbol", "scannedAt");

-- CreateIndex
CREATE INDEX "MarketScanResultRecord_scannedAt_idx" ON "MarketScanResultRecord"("scannedAt");

-- CreateIndex
CREATE UNIQUE INDEX "HistoricalStrategyResult_runId_key" ON "HistoricalStrategyResult"("runId");

-- CreateIndex
CREATE INDEX "HistoricalStrategyResult_strategyId_symbol_createdAt_idx" ON "HistoricalStrategyResult"("strategyId", "symbol", "createdAt");
