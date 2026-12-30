import { BaseOmniverseEngine } from "./engine-base.js";
import { MultiProviderMarketRouter } from "./global/multi-provider-router.js";
import { detectGlobalMarketSession, normalizeSymbolInput } from "./global/normalizer.js";
import { getIndianMarketSession } from "./india-market.js";
import type {
  Candle,
  DataProvenance,
  DataQualityReport,
  Instrument,
  MarketClass,
  MarketSeriesResult,
  MarketSessionState,
  Timeframe,
  VerifiedQuote,
} from "./types.js";

const TIMEFRAME_MS: Record<Timeframe, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

const BINANCE_INTERVAL: Record<Timeframe, string> = {
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

const YAHOO_INTERVAL: Record<Timeframe, { interval: string; range: string }> = {
  "5m": { interval: "5m", range: "5d" },
  "15m": { interval: "15m", range: "1mo" },
  "1h": { interval: "60m", range: "1mo" },
  "4h": { interval: "60m", range: "3mo" },
  "1d": { interval: "1d", range: "1y" },
};

export const OMNIVERSE_INSTRUMENTS: Instrument[] = [
  // Crypto (public 24/7 read-only market data via Binance Public + CoinGecko fallback)
  {
    symbol: "BTC/USDT", displayName: "Bitcoin / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "BTC", quoteCurrency: "USDT", providerSymbol: "BTCUSDT",
    providerMappings: { coingeckoId: "bitcoin", binance: "BTCUSDT" },
    minQty: 0.0001, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "ETH/USDT", displayName: "Ethereum / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "ETH", quoteCurrency: "USDT", providerSymbol: "ETHUSDT",
    providerMappings: { coingeckoId: "ethereum", binance: "ETHUSDT" },
    minQty: 0.001, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "SOL/USDT", displayName: "Solana / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "SOL", quoteCurrency: "USDT", providerSymbol: "SOLUSDT",
    providerMappings: { coingeckoId: "solana", binance: "SOLUSDT" },
    minQty: 0.01, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "XRP/USDT", displayName: "XRP / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "XRP", quoteCurrency: "USDT", providerSymbol: "XRPUSDT",
    providerMappings: { coingeckoId: "ripple", binance: "XRPUSDT" },
    minQty: 1, tickSize: 0.0001, tradable: true,
  },
  {
    symbol: "BNB/USDT", displayName: "BNB / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "BNB", quoteCurrency: "USDT", providerSymbol: "BNBUSDT",
    providerMappings: { coingeckoId: "binancecoin", binance: "BNBUSDT" },
    minQty: 0.01, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "ADA/USDT", displayName: "Cardano / Tether", marketClass: "CRYPTO", venue: "Public Crypto Feed",
    exchange: "CRYPTO", segment: "SPOT", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "ADA", quoteCurrency: "USDT", providerSymbol: "ADAUSDT",
    providerMappings: { coingeckoId: "cardano", binance: "ADAUSDT" },
    minQty: 1, tickSize: 0.0001, tradable: true,
  },

  // Indian Benchmark & Sector Indices (non-tradable in cash segment; use ETFs for cash paper trading)
  {
    symbol: "NIFTY50", displayName: "NIFTY 50 Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY 50", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^NSEI", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY 50", upstox: "NSE_INDEX|Nifty 50", dhan: { securityId: "13", exchangeSegment: "IDX_I" } },
  },
  {
    symbol: "BANKNIFTY", displayName: "NIFTY Bank Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY BANK", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^NSEBANK", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY BANK", upstox: "NSE_INDEX|Nifty Bank", dhan: { securityId: "25", exchangeSegment: "IDX_I" } },
  },
  {
    symbol: "NIFTYNEXT50", displayName: "NIFTY Next 50 Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY NEXT 50", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^NSMIDCP", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY NEXT 50", upstox: "NSE_INDEX|Nifty Next 50" },
  },
  {
    symbol: "SENSEX", displayName: "BSE SENSEX Index", marketClass: "NSE_BSE", venue: "BSE India",
    exchange: "BSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "SENSEX", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^BSESN", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "BSE:SENSEX", upstox: "BSE_INDEX|SENSEX", dhan: { securityId: "51", exchangeSegment: "IDX_I" } },
  },
  {
    symbol: "NIFTYIT", displayName: "NIFTY IT Sector Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY IT", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^CNXIT", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY IT", upstox: "NSE_INDEX|Nifty IT" },
  },
  {
    symbol: "NIFTYPHARMA", displayName: "NIFTY Pharma Sector Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY PHARMA", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^CNXPHARMA", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY PHARMA", upstox: "NSE_INDEX|Nifty Pharma" },
  },
  {
    symbol: "NIFTYAUTO", displayName: "NIFTY Auto Sector Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY AUTO", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^CNXAUTO", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY AUTO", upstox: "NSE_INDEX|Nifty Auto" },
  },
  {
    symbol: "NIFTYFMCG", displayName: "NIFTY FMCG Sector Index", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "INDEX", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTY FMCG", baseCurrency: "INR", quoteCurrency: "INR",
    providerSymbol: "^CNXFMCG", minQty: 1, qtyStep: 1, tickSize: 0.05, tradable: false,
    brokerSymbols: { kite: "NSE:NIFTY FMCG", upstox: "NSE_INDEX|Nifty FMCG" },
  },

  // Liquid NSE Equities (INR cash segment)
  {
    symbol: "RELIANCE.NS", displayName: "Reliance Industries Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "RELIANCE", baseCurrency: "RELIANCE", quoteCurrency: "INR",
    providerSymbol: "RELIANCE.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:RELIANCE", upstox: "NSE_EQ|INE002A01018", dhan: { securityId: "2885", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "TCS.NS", displayName: "Tata Consultancy Services Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "TCS", baseCurrency: "TCS", quoteCurrency: "INR",
    providerSymbol: "TCS.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:TCS", upstox: "NSE_EQ|INE467B01029", dhan: { securityId: "11536", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "HDFCBANK.NS", displayName: "HDFC Bank Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "HDFCBANK", baseCurrency: "HDFCBANK", quoteCurrency: "INR",
    providerSymbol: "HDFCBANK.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:HDFCBANK", upstox: "NSE_EQ|INE040A01034", dhan: { securityId: "1333", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "INFY.NS", displayName: "Infosys Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "INFY", baseCurrency: "INFY", quoteCurrency: "INR",
    providerSymbol: "INFY.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:INFY", upstox: "NSE_EQ|INE009A01021", dhan: { securityId: "1594", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "ICICIBANK.NS", displayName: "ICICI Bank Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "ICICIBANK", baseCurrency: "ICICIBANK", quoteCurrency: "INR",
    providerSymbol: "ICICIBANK.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:ICICIBANK", upstox: "NSE_EQ|INE090A01021", dhan: { securityId: "4963", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "SBIN.NS", displayName: "State Bank of India", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "SBIN", baseCurrency: "SBIN", quoteCurrency: "INR",
    providerSymbol: "SBIN.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:SBIN", upstox: "NSE_EQ|INE062A01020", dhan: { securityId: "3045", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "BHARTIARTL.NS", displayName: "Bharti Airtel Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "BHARTIARTL", baseCurrency: "BHARTIARTL", quoteCurrency: "INR",
    providerSymbol: "BHARTIARTL.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:BHARTIARTL", upstox: "NSE_EQ|INE397D01024", dhan: { securityId: "10604", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "ITC.NS", displayName: "ITC Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "ITC", baseCurrency: "ITC", quoteCurrency: "INR",
    providerSymbol: "ITC.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:ITC", upstox: "NSE_EQ|INE154A01025", dhan: { securityId: "1660", exchangeSegment: "NSE_EQ" } },
  },
  {
    symbol: "LT.NS", displayName: "Larsen & Toubro Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "LT", baseCurrency: "LT", quoteCurrency: "INR",
    providerSymbol: "LT.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:LT", upstox: "NSE_EQ|INE018A01030" },
  },
  {
    symbol: "KOTAKBANK.NS", displayName: "Kotak Mahindra Bank Ltd", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "KOTAKBANK", baseCurrency: "KOTAKBANK", quoteCurrency: "INR",
    providerSymbol: "KOTAKBANK.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "NSE:KOTAKBANK", upstox: "NSE_EQ|INE237A01028" },
  },

  // Liquid BSE Equities (INR cash segment)
  {
    symbol: "RELIANCE.BO", displayName: "Reliance Industries Ltd (BSE)", marketClass: "NSE_BSE", venue: "BSE India",
    exchange: "BSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "RELIANCE", baseCurrency: "RELIANCE", quoteCurrency: "INR",
    providerSymbol: "RELIANCE.BO", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "BSE:RELIANCE", upstox: "BSE_EQ|INE002A01018" },
  },
  {
    symbol: "TCS.BO", displayName: "Tata Consultancy Services (BSE)", marketClass: "NSE_BSE", venue: "BSE India",
    exchange: "BSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "TCS", baseCurrency: "TCS", quoteCurrency: "INR",
    providerSymbol: "TCS.BO", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "BSE:TCS", upstox: "BSE_EQ|INE467B01029" },
  },
  {
    symbol: "HDFCBANK.BO", displayName: "HDFC Bank Ltd (BSE)", marketClass: "NSE_BSE", venue: "BSE India",
    exchange: "BSE", segment: "EQUITY", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "HDFCBANK", baseCurrency: "HDFCBANK", quoteCurrency: "INR",
    providerSymbol: "HDFCBANK.BO", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.05, tradable: true,
    brokerSymbols: { kite: "BSE:HDFCBANK", upstox: "BSE_EQ|INE040A01034" },
  },

  // Indian ETFs (liquid cash-tradable index & gold ETFs)
  {
    symbol: "NIFTYBEES.NS", displayName: "Nippon India ETF Nifty 50 BeES", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "ETF", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "NIFTYBEES", baseCurrency: "NIFTYBEES", quoteCurrency: "INR",
    providerSymbol: "NIFTYBEES.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.01, tradable: true,
    brokerSymbols: { kite: "NSE:NIFTYBEES", upstox: "NSE_EQ|INF204KB14I2" },
  },
  {
    symbol: "BANKBEES.NS", displayName: "Nippon India ETF Bank BeES", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "ETF", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "BANKBEES", baseCurrency: "BANKBEES", quoteCurrency: "INR",
    providerSymbol: "BANKBEES.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.01, tradable: true,
    brokerSymbols: { kite: "NSE:BANKBEES", upstox: "NSE_EQ|INF204KB15I9" },
  },
  {
    symbol: "JUNIORBEES.NS", displayName: "Nippon India ETF Nifty Next 50 BeES", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "ETF", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "JUNIORBEES", baseCurrency: "JUNIORBEES", quoteCurrency: "INR",
    providerSymbol: "JUNIORBEES.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.01, tradable: true,
    brokerSymbols: { kite: "NSE:JUNIORBEES", upstox: "NSE_EQ|INF204KB16I7" },
  },
  {
    symbol: "GOLDBEES.NS", displayName: "Nippon India ETF Gold BeES", marketClass: "NSE_BSE", venue: "NSE India",
    exchange: "NSE", segment: "ETF", region: "INDIA", timezone: "Asia/Kolkata",
    tradingsymbol: "GOLDBEES", baseCurrency: "GOLDBEES", quoteCurrency: "INR",
    providerSymbol: "GOLDBEES.NS", minQty: 1, qtyStep: 1, lotSize: 1, tickSize: 0.01, tradable: true,
    brokerSymbols: { kite: "NSE:GOLDBEES", upstox: "NSE_EQ|INF204KB17I5" },
  },

  // International Equities & Indices — United States, United Kingdom, Europe, Asia
  {
    symbol: "AAPL", displayName: "Apple Inc.", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "EQUITY", region: "US", timezone: "America/New_York",
    baseCurrency: "AAPL", quoteCurrency: "USD", providerSymbol: "AAPL",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "MSFT", displayName: "Microsoft Corporation", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "EQUITY", region: "US", timezone: "America/New_York",
    baseCurrency: "MSFT", quoteCurrency: "USD", providerSymbol: "MSFT",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "NVDA", displayName: "NVIDIA Corporation", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "EQUITY", region: "US", timezone: "America/New_York",
    baseCurrency: "NVDA", quoteCurrency: "USD", providerSymbol: "NVDA",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "GOOGL", displayName: "Alphabet Inc. Class A", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "EQUITY", region: "US", timezone: "America/New_York",
    baseCurrency: "GOOGL", quoteCurrency: "USD", providerSymbol: "GOOGL",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "AMZN", displayName: "Amazon.com Inc.", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "EQUITY", region: "US", timezone: "America/New_York",
    baseCurrency: "AMZN", quoteCurrency: "USD", providerSymbol: "AMZN",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "SPY", displayName: "SPDR S&P 500 ETF", marketClass: "INTL_EQUITIES", venue: "NYSE Arca",
    exchange: "NYSE_ARCA", segment: "ETF", region: "US", timezone: "America/New_York",
    baseCurrency: "SPY", quoteCurrency: "USD", providerSymbol: "SPY",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "QQQ", displayName: "Invesco QQQ Trust (NASDAQ-100 ETF)", marketClass: "INTL_EQUITIES", venue: "NASDAQ",
    exchange: "NASDAQ", segment: "ETF", region: "US", timezone: "America/New_York",
    baseCurrency: "QQQ", quoteCurrency: "USD", providerSymbol: "QQQ",
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "SPX500", displayName: "S&P 500 Index", marketClass: "INTL_EQUITIES", venue: "S&P US",
    exchange: "NYSE", segment: "INDEX", region: "US", timezone: "America/New_York",
    baseCurrency: "USD", quoteCurrency: "USD", providerSymbol: "^GSPC",
    minQty: 1, tickSize: 0.01, tradable: false,
  },
  {
    symbol: "SHEL.L", displayName: "Shell plc (London)", marketClass: "INTL_EQUITIES", venue: "London Stock Exchange",
    exchange: "LSE", segment: "EQUITY", region: "UK", timezone: "Europe/London",
    baseCurrency: "SHEL", quoteCurrency: "GBP", providerSymbol: "SHEL.L",
    providerMappings: { alphaVantage: "SHEL.LON", twelveData: "SHEL:LSE", yahoo: "SHEL.L" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "AZN.L", displayName: "AstraZeneca plc (London)", marketClass: "INTL_EQUITIES", venue: "London Stock Exchange",
    exchange: "LSE", segment: "EQUITY", region: "UK", timezone: "Europe/London",
    baseCurrency: "AZN", quoteCurrency: "GBP", providerSymbol: "AZN.L",
    providerMappings: { alphaVantage: "AZN.LON", twelveData: "AZN:LSE", yahoo: "AZN.L" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "FTSE100", displayName: "FTSE 100 Index (UK)", marketClass: "INTL_EQUITIES", venue: "London Stock Exchange",
    exchange: "LSE", segment: "INDEX", region: "UK", timezone: "Europe/London",
    baseCurrency: "GBP", quoteCurrency: "GBP", providerSymbol: "^FTSE",
    minQty: 1, tickSize: 0.01, tradable: false,
  },
  {
    symbol: "SAP.DE", displayName: "SAP SE (XETRA Frankfurt)", marketClass: "INTL_EQUITIES", venue: "Deutsche Börse XETRA",
    exchange: "XETRA", segment: "EQUITY", region: "EUROPE", timezone: "Europe/Berlin",
    baseCurrency: "SAP", quoteCurrency: "EUR", providerSymbol: "SAP.DE",
    providerMappings: { alphaVantage: "SAP.DEX", twelveData: "SAP:XETR", yahoo: "SAP.DE" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "SIE.DE", displayName: "Siemens AG (XETRA Frankfurt)", marketClass: "INTL_EQUITIES", venue: "Deutsche Börse XETRA",
    exchange: "XETRA", segment: "EQUITY", region: "EUROPE", timezone: "Europe/Berlin",
    baseCurrency: "SIE", quoteCurrency: "EUR", providerSymbol: "SIE.DE",
    providerMappings: { alphaVantage: "SIE.DEX", twelveData: "SIE:XETR", yahoo: "SIE.DE" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "DAX40", displayName: "DAX 40 Performance Index (Germany)", marketClass: "INTL_EQUITIES", venue: "Deutsche Börse XETRA",
    exchange: "XETRA", segment: "INDEX", region: "EUROPE", timezone: "Europe/Berlin",
    baseCurrency: "EUR", quoteCurrency: "EUR", providerSymbol: "^GDAXI",
    minQty: 1, tickSize: 0.01, tradable: false,
  },
  {
    symbol: "7203.T", displayName: "Toyota Motor Corp (Tokyo)", marketClass: "INTL_EQUITIES", venue: "Tokyo Stock Exchange",
    exchange: "TSE", segment: "EQUITY", region: "ASIA", timezone: "Asia/Tokyo",
    baseCurrency: "7203", quoteCurrency: "JPY", providerSymbol: "7203.T",
    providerMappings: { yahoo: "7203.T", twelveData: "7203:JPX" },
    minQty: 100, tickSize: 0.5, tradable: true,
  },
  {
    symbol: "6758.T", displayName: "Sony Group Corp (Tokyo)", marketClass: "INTL_EQUITIES", venue: "Tokyo Stock Exchange",
    exchange: "TSE", segment: "EQUITY", region: "ASIA", timezone: "Asia/Tokyo",
    baseCurrency: "6758", quoteCurrency: "JPY", providerSymbol: "6758.T",
    providerMappings: { yahoo: "6758.T", twelveData: "6758:JPX" },
    minQty: 100, tickSize: 0.5, tradable: true,
  },
  {
    symbol: "NIKKEI225", displayName: "Nikkei 225 Index (Japan)", marketClass: "INTL_EQUITIES", venue: "Tokyo Stock Exchange",
    exchange: "TSE", segment: "INDEX", region: "ASIA", timezone: "Asia/Tokyo",
    baseCurrency: "JPY", quoteCurrency: "JPY", providerSymbol: "^N225",
    minQty: 1, tickSize: 1, tradable: false,
  },

  // Forex (Major, Minor & INR Currency Pairs)
  {
    symbol: "EUR/USD", displayName: "Euro / US Dollar", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "EUR", quoteCurrency: "USD", providerSymbol: "EURUSD=X",
    minQty: 100, tickSize: 0.0001, tradable: true,
  },
  {
    symbol: "GBP/USD", displayName: "British Pound / US Dollar", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "GBP", quoteCurrency: "USD", providerSymbol: "GBPUSD=X",
    minQty: 100, tickSize: 0.0001, tradable: true,
  },
  {
    symbol: "USD/JPY", displayName: "US Dollar / Japanese Yen", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "USD", quoteCurrency: "JPY", providerSymbol: "USDJPY=X",
    minQty: 100, tickSize: 0.001, tradable: true,
  },
  {
    symbol: "AUD/USD", displayName: "Australian Dollar / US Dollar", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "AUD", quoteCurrency: "USD", providerSymbol: "AUDUSD=X",
    minQty: 100, tickSize: 0.0001, tradable: true,
  },
  {
    symbol: "USD/INR", displayName: "US Dollar / Indian Rupee", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "USD", quoteCurrency: "INR", providerSymbol: "USDINR=X",
    minQty: 100, tickSize: 0.001, tradable: true,
  },
  {
    symbol: "EUR/INR", displayName: "Euro / Indian Rupee", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "EUR", quoteCurrency: "INR", providerSymbol: "EURINR=X",
    minQty: 100, tickSize: 0.001, tradable: true,
  },
  {
    symbol: "GBP/INR", displayName: "British Pound / Indian Rupee", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "GBP", quoteCurrency: "INR", providerSymbol: "GBPINR=X",
    minQty: 100, tickSize: 0.001, tradable: true,
  },
  {
    symbol: "EUR/GBP", displayName: "Euro / British Pound", marketClass: "FOREX", venue: "Spot FX Reference",
    exchange: "FX", segment: "FOREX", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "EUR", quoteCurrency: "GBP", providerSymbol: "EURGBP=X",
    minQty: 100, tickSize: 0.0001, tradable: true,
  },

  // Commodities (Precious Metals & Energy Benchmarks)
  {
    symbol: "XAU/USD", displayName: "Gold Spot / Futures (USD/oz)", marketClass: "COMMODITIES", venue: "Global Commodities Reference",
    exchange: "COMMODITY", segment: "COMMODITY", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "XAU", quoteCurrency: "USD", providerSymbol: "GC=F",
    providerMappings: { yahoo: "GC=F", twelveData: "XAU/USD" },
    minQty: 1, tickSize: 0.1, tradable: true,
  },
  {
    symbol: "XAG/USD", displayName: "Silver Spot / Futures (USD/oz)", marketClass: "COMMODITIES", venue: "Global Commodities Reference",
    exchange: "COMMODITY", segment: "COMMODITY", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "XAG", quoteCurrency: "USD", providerSymbol: "SI=F",
    providerMappings: { yahoo: "SI=F", twelveData: "XAG/USD" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "WTI/USD", displayName: "WTI Crude Oil (USD/bbl)", marketClass: "COMMODITIES", venue: "Global Energy Reference",
    exchange: "COMMODITY", segment: "COMMODITY", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "WTI", quoteCurrency: "USD", providerSymbol: "CL=F",
    providerMappings: { yahoo: "CL=F", twelveData: "WTI/USD" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "BRENT/USD", displayName: "Brent Crude Oil (USD/bbl)", marketClass: "COMMODITIES", venue: "Global Energy Reference",
    exchange: "COMMODITY", segment: "COMMODITY", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "BRENT", quoteCurrency: "USD", providerSymbol: "BZ=F",
    providerMappings: { yahoo: "BZ=F", twelveData: "BRENT/USD" },
    minQty: 1, tickSize: 0.01, tradable: true,
  },
  {
    symbol: "NATGAS/USD", displayName: "Henry Hub Natural Gas (USD/MMBtu)", marketClass: "COMMODITIES", venue: "Global Energy Reference",
    exchange: "COMMODITY", segment: "COMMODITY", region: "GLOBAL", timezone: "UTC",
    baseCurrency: "NATGAS", quoteCurrency: "USD", providerSymbol: "NG=F",
    providerMappings: { yahoo: "NG=F", twelveData: "NG/USD" },
    minQty: 10, tickSize: 0.001, tradable: true,
  },
];

// Deterministic seed prices used ONLY for explicit offline SIMULATED mode (never labeled LIVE/DELAYED).
const SIMULATED_SEED_PRICE: Record<string, number> = {
  "BTC/USDT": 84200,
  "ETH/USDT": 2180,
  "SOL/USDT": 148,
  "XRP/USDT": 2.32,
  "BNB/USDT": 612,
  "ADA/USDT": 0.74,
  NIFTY50: 23450,
  BANKNIFTY: 50120,
  NIFTYNEXT50: 66800,
  SENSEX: 77400,
  NIFTYIT: 39250,
  NIFTYPHARMA: 21480,
  NIFTYAUTO: 23100,
  NIFTYFMCG: 56200,
  "RELIANCE.NS": 1285,
  "TCS.NS": 3560,
  "HDFCBANK.NS": 1720,
  "INFY.NS": 1615,
  "ICICIBANK.NS": 1265,
  "SBIN.NS": 785,
  "BHARTIARTL.NS": 1640,
  "ITC.NS": 438,
  "LT.NS": 3490,
  "KOTAKBANK.NS": 1890,
  "RELIANCE.BO": 1284.5,
  "TCS.BO": 3558.5,
  "HDFCBANK.BO": 1719.5,
  "NIFTYBEES.NS": 268.4,
  "BANKBEES.NS": 518.2,
  "JUNIORBEES.NS": 684.5,
  "GOLDBEES.NS": 64.25,
  AAPL: 221,
  MSFT: 408,
  NVDA: 134,
  GOOGL: 178,
  AMZN: 204,
  SPY: 572,
  QQQ: 492,
  SPX500: 5740,
  "SHEL.L": 26.8,
  "AZN.L": 114.5,
  FTSE100: 8560,
  "SAP.DE": 248.4,
  "SIE.DE": 212.1,
  DAX40: 22450,
  "7203.T": 2840,
  "6758.T": 3420,
  NIKKEI225: 38600,
  "EUR/USD": 1.084,
  "GBP/USD": 1.292,
  "USD/JPY": 149.8,
  "AUD/USD": 0.635,
  "USD/INR": 86.25,
  "EUR/INR": 93.49,
  "GBP/INR": 111.43,
  "EUR/GBP": 0.839,
  "XAU/USD": 2910.5,
  "XAG/USD": 32.4,
  "WTI/USD": 68.4,
  "BRENT/USD": 72.1,
  "NATGAS/USD": 3.85,
};

export interface MarketDataProvider {
  readonly id: string;
  supports(instrument: Instrument): boolean;
  fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number): Promise<{
    candles: Candle[];
    provenance: DataProvenance;
    source: string;
    marketStatus?: "OPEN" | "CLOSED" | "UNKNOWN";
  }>;
}

class BinancePublicCryptoProvider implements MarketDataProvider {
  readonly id = "binance-public-rest";

  supports(instrument: Instrument): boolean {
    return instrument.marketClass === "CRYPTO";
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number) {
    const safeLimit = Math.min(Math.max(limit, 20), 500);
    const url = `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(instrument.providerSymbol)}&interval=${encodeURIComponent(BINANCE_INTERVAL[timeframe])}&limit=${safeLimit}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: "application/json", "User-Agent": "OmniverseTrading/1.0" },
    });
    if (!res.ok) {
      throw new Error(`Public crypto feed returned HTTP ${res.status}`);
    }
    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows)) {
      throw new Error("Malformed klines response");
    }
    const candles: Candle[] = rows
      .filter((r): r is (string | number)[] => Array.isArray(r) && r.length >= 6)
      .map((r) => ({
        timestamp: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }));
    return {
      candles,
      provenance: "LIVE" as const,
      source: "Binance Public Market Data API (read-only)",
      marketStatus: "OPEN" as const,
    };
  }
}

class YahooPublicChartProvider implements MarketDataProvider {
  readonly id = "yahoo-public-chart";

  supports(instrument: Instrument): boolean {
    return (
      instrument.marketClass === "NSE_BSE" ||
      instrument.marketClass === "INTL_EQUITIES" ||
      instrument.marketClass === "FOREX"
    );
  }

  async fetchCandles(instrument: Instrument, timeframe: Timeframe, limit: number) {
    const cfg = YAHOO_INTERVAL[timeframe];
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(instrument.providerSymbol)}?interval=${encodeURIComponent(cfg.interval)}&range=${encodeURIComponent(cfg.range)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 OmniverseTrading/1.0" },
    });
    if (!res.ok) {
      throw new Error(`Public chart feed returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            marketState?: string;
            regularMarketTime?: number;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              open?: (number | null)[];
              high?: (number | null)[];
              low?: (number | null)[];
              close?: (number | null)[];
              volume?: (number | null)[];
            }>;
          };
        }>;
      };
    };
    const result = data.chart?.result?.[0];
    const timestamps = result?.timestamp ?? [];
    const quote = result?.indicators?.quote?.[0];
    if (!quote || timestamps.length === 0) {
      throw new Error("No OHLCV data returned by public chart feed");
    }
    const rawMarketState = result?.meta?.marketState?.toUpperCase();
    const marketStatus: "OPEN" | "CLOSED" | "UNKNOWN" =
      rawMarketState === "REGULAR"
        ? "OPEN"
        : rawMarketState === "CLOSED" || rawMarketState === "PRE" || rawMarketState === "POST" || rawMarketState === "POSTPOST" || rawMarketState === "PREPRE"
        ? "CLOSED"
        : "UNKNOWN";
    const candles: Candle[] = [];
    for (let i = 0; i < timestamps.length; i += 1) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        timestamp: timestamps[i] * 1000,
        open: Number(o),
        high: Number(h),
        low: Number(l),
        close: Number(c),
        volume: Number(v),
      });
    }
    const normalizedCandles = timeframe === "4h" ? aggregateCandlesByBucket(candles, TIMEFRAME_MS["4h"]) : candles;
    return {
      candles: normalizedCandles.slice(-Math.min(Math.max(limit, 20), 500)),
      provenance: "DELAYED" as const,
      source: "Yahoo Finance Public Chart Feed (delayed, read-only)",
      marketStatus,
    };
  }
}

function aggregateCandlesByBucket(candles: Candle[], bucketMs: number): Candle[] {
  const buckets = new Map<number, Candle>();
  for (const c of candles) {
    const key = Math.floor(c.timestamp / bucketMs) * bucketMs;
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        timestamp: key,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      });
    } else {
      existing.high = Math.max(existing.high, c.high);
      existing.low = Math.min(existing.low, c.low);
      existing.close = c.close;
      existing.volume += c.volume;
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Deterministic seeded PRNG (Mulberry32) used solely for explicit SIMULATED offline series.
 */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateSimulatedCandles(
  symbol: string,
  timeframe: Timeframe,
  limit: number,
  nowMs = Date.now(),
): Candle[] {
  const count = Math.min(Math.max(limit, 30), 500);
  const stepMs = TIMEFRAME_MS[timeframe];
  const normalizedSymbol = symbol.trim().toUpperCase();
  const basePrice = SIMULATED_SEED_PRICE[normalizedSymbol] ?? 100;
  const rng = seededRandom(hashString(`${normalizedSymbol}:${timeframe}`));
  const endTs = Math.floor(nowMs / stepMs) * stepMs;
  const candles: Candle[] = [];
  let price = basePrice * 0.92;
  const volScale = normalizedSymbol.includes("/") && !normalizedSymbol.includes("USDT") ? 0.004 : 0.016;

  for (let i = count - 1; i >= 0; i -= 1) {
    const timestamp = endTs - i * stepMs;
    // Slight deterministic wave + mean-reverting noise so indicators/backtests exercise real regimes
    const cycle = Math.sin((count - i) / 14) * volScale * 0.35;
    const shock = (rng() - 0.495) * volScale * 2;
    const open = price;
    const close = Math.max(basePrice * 0.25, open * (1 + cycle + shock));
    const wickUp = rng() * volScale * 0.7;
    const wickDown = rng() * volScale * 0.7;
    const high = Math.max(open, close) * (1 + wickUp);
    const low = Math.max(basePrice * 0.1, Math.min(open, close) * (1 - wickDown));
    const volume = Math.round((1000 + rng() * 9000) * (basePrice > 1000 ? 1 : 25));
    candles.push({
      timestamp,
      open: Number(open.toFixed(6)),
      high: Number(high.toFixed(6)),
      low: Number(low.toFixed(6)),
      close: Number(close.toFixed(6)),
      volume,
    });
    price = close;
  }

  return candles;
}

export function validateAndNormalizeCandles(
  rawCandles: Candle[],
  timeframe: Timeframe,
  nowMs = Date.now(),
): { candles: Candle[]; quality: DataQualityReport } {
  const issues: string[] = [];
  let invalidDropped = 0;

  const valid: Candle[] = [];
  for (const c of rawCandles) {
    if (
      !c ||
      !Number.isFinite(c.timestamp) ||
      c.timestamp <= 0 ||
      !Number.isFinite(c.open) ||
      !Number.isFinite(c.high) ||
      !Number.isFinite(c.low) ||
      !Number.isFinite(c.close) ||
      !Number.isFinite(c.volume) ||
      c.open <= 0 ||
      c.high <= 0 ||
      c.low <= 0 ||
      c.close <= 0 ||
      c.volume < 0 ||
      c.high < c.low
    ) {
      invalidDropped += 1;
      continue;
    }
    const fixedHigh = Math.max(c.high, c.open, c.close);
    const fixedLow = Math.min(c.low, c.open, c.close);
    valid.push({
      timestamp: Math.round(c.timestamp),
      open: c.open,
      high: fixedHigh,
      low: fixedLow,
      close: c.close,
      volume: c.volume,
    });
  }

  valid.sort((a, b) => a.timestamp - b.timestamp);

  const deduped: Candle[] = [];
  let duplicatesRemoved = 0;
  for (const c of valid) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.timestamp === c.timestamp) {
      duplicatesRemoved += 1;
      deduped[deduped.length - 1] = c;
    } else {
      deduped.push(c);
    }
  }

  const expectedStep = TIMEFRAME_MS[timeframe];
  let gapsDetected = 0;
  for (let i = 1; i < deduped.length; i += 1) {
    const delta = deduped[i].timestamp - deduped[i - 1].timestamp;
    if (delta > expectedStep * 1.6) {
      gapsDetected += 1;
    }
  }

  const lastTs = deduped[deduped.length - 1]?.timestamp;
  const stalenessMs = lastTs ? Math.max(0, nowMs - lastTs) : null;

  if (invalidDropped > 0) issues.push(`Dropped ${invalidDropped} invalid candle(s)`);
  if (duplicatesRemoved > 0) issues.push(`Deduplicated ${duplicatesRemoved} overlapping timestamp(s)`);
  if (gapsDetected > 0) issues.push(`Detected ${gapsDetected} timestamp gap(s)`);
  if (stalenessMs !== null && stalenessMs > expectedStep * 6) {
    issues.push(`Latest candle is stale by ${Math.round(stalenessMs / 60_000)} minute(s)`);
  }
  if (deduped.length === 0) issues.push("No valid candles available");

  let score = 100;
  score -= Math.min(40, invalidDropped * 5);
  score -= Math.min(20, duplicatesRemoved * 3);
  score -= Math.min(25, gapsDetected * 2);
  if (deduped.length === 0) score = 0;

  return {
    candles: deduped,
    quality: {
      rawCount: rawCandles.length,
      validCount: deduped.length,
      duplicatesRemoved,
      invalidDropped,
      gapsDetected,
      stalenessMs,
      qualityScore: Math.max(0, Math.round(score)),
      issues,
    },
  };
}

interface CacheEntry {
  result: MarketSeriesResult;
  expiresAt: number;
}

export class OmniDataEngine extends BaseOmniverseEngine {
  readonly id = "OMNI_DATA" as const;
  readonly code = "E1";
  readonly name = "OMNI DATA";
  readonly division = "FINANCIAL_TECHNOLOGY" as const;
  readonly responsibility =
    "Multi-market OHLCV ingestion, validation, timestamp normalization, caching, gap detection, and data-provenance tracking.";
  protected readonly inputs = [
    "Symbol & timeframe",
    "MultiProviderMarketRouter (Alpha Vantage, Twelve Data, CoinGecko, Binance, Yahoo, Upstox Boundary)",
  ];
  protected readonly outputs = ["Validated Candle[]", "DataProvenance tag", "DataQualityReport"];

  readonly globalRouter: MultiProviderMarketRouter;
  private providers: MarketDataProvider[] = [
    new BinancePublicCryptoProvider(),
    new YahooPublicChartProvider(),
  ];

  constructor(options?: { envGetter?: () => NodeJS.ProcessEnv }) {
    super();
    this.globalRouter = new MultiProviderMarketRouter({ envGetter: options?.envGetter });
  }
  private cache = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<MarketSeriesResult>>();
  private cacheTtlMs = 60_000;
  private maxCacheEntries = 200;
  private maxRequestsPerMinute = 60;
  private cacheHits = 0;
  private cacheMisses = 0;
  private inFlightCoalesced = 0;
  private rateLimitedCount = 0;
  private lastProviderStatus: Record<string, string> = {};
  private requestTimestamps: number[] = [];
  private brokerQuoteHook: ((instrument: Instrument) => Promise<VerifiedQuote | null>) | null = null;

  setBrokerQuoteHook(hook: (instrument: Instrument) => Promise<VerifiedQuote | null>) {
    this.brokerQuoteHook = hook;
    this.globalRouter.setBrokerQuoteHook(hook);
  }

  /**
   * Fetch a verified quote with explicit provider, exchange, timestamp, dataAgeMs,
   * provenance (LIVE/DELAYED/HISTORICAL/CACHED/SIMULATED/UNAVAILABLE), and global market status.
   */
  async getVerifiedQuote(
    symbol: string,
    options?: { mode?: "auto" | "live" | "simulated"; maxAgeMs?: number; backgroundScan?: boolean },
  ): Promise<VerifiedQuote> {
    const fetchedAt = Date.now();
    const maxAgeMs = options?.maxAgeMs ?? 180_000;
    const mode = options?.mode ?? "auto";
    const instrument = this.getInstrument(symbol);

    if (!instrument) {
      return {
        provider: "none",
        symbol,
        exchange: "UNKNOWN",
        currency: "USD",
        price: 0,
        timestamp: null,
        dataAgeMs: null,
        isStale: true,
        provenance: "UNAVAILABLE",
        marketStatus: "UNKNOWN",
        fetchedAt,
        disclaimer: "Unsupported instrument symbol.",
        error: `Unsupported symbol: ${symbol}`,
      };
    }

    const exchange = instrument.exchange ?? instrument.venue;
    const currency = instrument.quoteCurrency;
    const marketStatus: MarketSessionState =
      instrument.marketClass === "NSE_BSE"
        ? getIndianMarketSession(instrument.exchange === "BSE" ? "BSE" : "NSE", fetchedAt).session
        : detectGlobalMarketSession(instrument, fetchedAt).session;

    if (mode === "simulated") {
      const px = this.getSimulatedReferencePrice(instrument.symbol);
      return {
        provider: "deterministic-sim",
        symbol: instrument.symbol,
        exchange,
        currency,
        price: px,
        timestamp: fetchedAt,
        dataAgeMs: 0,
        isStale: false,
        provenance: "SIMULATED",
        marketStatus,
        fetchedAt,
        disclaimer: "SIMULATED deterministic offline seed price for testing only. NOT live market data.",
      };
    }

    // 1. Prefer connected read-only Indian broker adapter when available
    if (instrument.marketClass === "NSE_BSE" && this.brokerQuoteHook) {
      try {
        const brokerQuote = await this.brokerQuoteHook(instrument);
        if (brokerQuote && Number.isFinite(brokerQuote.price) && brokerQuote.price > 0) {
          this.lastProviderStatus[brokerQuote.provider] = "OK";
          return brokerQuote;
        }
      } catch (err) {
        this.recordError("BROKER_QUOTE_FAILED", err, false);
      }
    }

    // 2. Priority multi-provider router (Alpha Vantage -> Twelve Data -> Binance/CoinGecko -> Yahoo)
    const canonical = await this.globalRouter.fetchCanonicalQuote(instrument, {
      backgroundScan: options?.backgroundScan,
      now: fetchedAt,
    });
    if (canonical.validationStatus === "REJECTED" || canonical.classification === "UNAVAILABLE" || canonical.price <= 0) {
      return {
        provider: canonical.dataSource || "none",
        symbol: instrument.symbol,
        exchange,
        currency,
        price: 0,
        timestamp: null,
        dataAgeMs: null,
        isStale: true,
        provenance: "UNAVAILABLE",
        marketStatus,
        fetchedAt,
        disclaimer: "No verified live or delayed quote available. Configure a provider key or use explicit SIMULATED mode.",
        error: canonical.quality.issues[0] || "Upstream feed unreachable.",
      };
    }

    this.lastProviderStatus[String(canonical.provider)] = "OK";
    const dataAgeMs = canonical.eventTimestamp !== null ? Math.max(0, fetchedAt - canonical.eventTimestamp) : null;
    const isStale = dataAgeMs === null ? true : dataAgeMs > maxAgeMs;
    const isClosed = marketStatus === "CLOSED";
    const provenance: DataProvenance =
      canonical.classification === "CACHED"
        ? "CACHED"
        : isClosed && instrument.marketClass === "NSE_BSE"
          ? "HISTORICAL"
          : canonical.classification;

    return {
      provider: canonical.dataSource,
      symbol: instrument.symbol,
      exchange,
      currency: canonical.currency,
      price: canonical.price,
      open: canonical.open,
      high: canonical.high,
      low: canonical.low,
      previousClose: canonical.previousClose,
      volume: canonical.volume,
      timestamp: canonical.eventTimestamp,
      dataAgeMs,
      isStale,
      provenance,
      marketStatus: canonical.marketStatus || marketStatus,
      fetchedAt,
      disclaimer:
        provenance === "LIVE"
          ? "Read-only public market quote. PAPER_TRADING_ONLY enforced."
          : provenance === "DELAYED"
            ? "Delayed market data (NOT real-time exchange feed). Connect a licensed feed for real-time quotes."
            : provenance === "HISTORICAL"
              ? "Market is currently closed; showing last traded historical session price."
              : "Served from cache; verify freshness before order execution.",
    };
  }

  private pruneCache(now: number) {
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
    while (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.cache.delete(oldestKey);
    }
  }

  listInstruments(marketClass?: MarketClass): Instrument[] {
    if (!marketClass) return OMNIVERSE_INSTRUMENTS;
    return OMNIVERSE_INSTRUMENTS.filter((i) => i.marketClass === marketClass);
  }

  getInstrument(symbol: string): Instrument | undefined {
    const normalized = normalizeSymbolInput(symbol);
    return OMNIVERSE_INSTRUMENTS.find((i) => i.symbol.toUpperCase() === normalized);
  }

  getSimulatedReferencePrice(symbol: string): number {
    const normalized = normalizeSymbolInput(symbol);
    return SIMULATED_SEED_PRICE[normalized] ?? 100;
  }

  async getMarketSeries(options: {
    symbol: string;
    timeframe?: Timeframe;
    limit?: number;
    mode?: "auto" | "live" | "simulated";
    bypassCache?: boolean;
    backgroundScan?: boolean;
  }): Promise<MarketSeriesResult> {
    const started = performance.now();
    const timeframe: Timeframe = options.timeframe ?? "1h";
    const limit = Math.min(Math.max(Math.round(options.limit ?? 120), 30), 500);
    const mode = options.mode ?? "auto";
    const instrument = this.getInstrument(options.symbol);

    if (!instrument) {
      this.recordError("UNKNOWN_INSTRUMENT", new Error(`Unsupported symbol: ${options.symbol}`), false);
      return {
        symbol: options.symbol,
        marketClass: "CRYPTO",
        timeframe,
        source: "none",
        provenance: "UNAVAILABLE",
        candles: [],
        quality: validateAndNormalizeCandles([], timeframe).quality,
        fetchedAt: Date.now(),
        disclaimer: "Instrument not found in the Omniverse catalog.",
        error: `Unsupported symbol: ${options.symbol}`,
      };
    }

    const now = Date.now();
    this.requestTimestamps = this.requestTimestamps.filter((ts) => now - ts < 60_000);

    if (mode === "simulated") {
      const raw = generateSimulatedCandles(instrument.symbol, timeframe, limit, now);
      const { candles, quality } = validateAndNormalizeCandles(raw, timeframe, now);
      this.recordSuccess(performance.now() - started, "SIMULATED");
      return {
        symbol: instrument.symbol,
        marketClass: instrument.marketClass,
        exchange: instrument.exchange ?? instrument.venue,
        currency: instrument.quoteCurrency,
        timeframe,
        source: "Deterministic Offline Simulation Generator",
        provenance: "SIMULATED",
        candles,
        quality,
        fetchedAt: now,
        lastCandleTimestamp: candles[candles.length - 1]?.timestamp ?? null,
        marketStatus: "UNKNOWN",
        disclaimer:
          "SIMULATED dataset generated mathematically for offline research and backtesting. NOT live market prices.",
      };
    }

    const cacheKey = `${instrument.symbol}:${timeframe}:${limit}`;
    if (!options.bypassCache) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        this.cache.delete(cacheKey);
        this.cache.set(cacheKey, cached);
        this.cacheHits += 1;
        this.recordSuccess(performance.now() - started);
        return {
          ...cached.result,
          provenance: "CACHED",
          disclaimer: `${cached.result.disclaimer} (Served from in-memory TTL cache.)`,
        };
      }
      const pending = this.inFlight.get(cacheKey);
      if (pending) {
        this.inFlightCoalesced += 1;
        const shared = await pending;
        return { ...shared };
      }
    }
    this.cacheMisses += 1;

    if (this.requestTimestamps.length >= this.maxRequestsPerMinute) {
      this.rateLimitedCount += 1;
      const stale = this.cache.get(cacheKey);
      if (stale && stale.result.candles.length > 0) {
        this.recordSuccess(performance.now() - started, "DEGRADED");
        return {
          ...stale.result,
          provenance: "CACHED",
          disclaimer: "Rate limit active; returning CACHED market data.",
        };
      }
      this.recordError("RATE_LIMIT_EXCEEDED", new Error("Upstream market data rate limit exceeded"), true);
      return {
        symbol: instrument.symbol,
        marketClass: instrument.marketClass,
        timeframe,
        source: "rate-limiter",
        provenance: "UNAVAILABLE",
        candles: [],
        quality: validateAndNormalizeCandles([], timeframe, now).quality,
        fetchedAt: now,
        disclaimer: "Per-minute market-data quota reached. Retry shortly or switch explicitly to SIMULATED mode.",
        error: "Rate limit exceeded.",
      };
    }
    this.requestTimestamps.push(now);

    const fetchTask = (async (): Promise<MarketSeriesResult | null> => {
      try {
        const canonical = await this.globalRouter.fetchCanonicalCandles(instrument, timeframe, limit, {
          bypassCache: options.bypassCache,
          backgroundScan: options.backgroundScan,
          now,
        });
        if (canonical.candles.length === 0 || canonical.classification === "UNAVAILABLE") {
          return null;
        }
        const { candles, quality } = validateAndNormalizeCandles(canonical.candles, timeframe, now);
        if (candles.length === 0) return null;
        this.lastProviderStatus[String(canonical.provider)] = "OK";
        const lastCandleTs = candles[candles.length - 1]!.timestamp;
        const isStaleLive =
          canonical.classification === "LIVE" &&
          quality.stalenessMs !== null &&
          quality.stalenessMs > TIMEFRAME_MS[timeframe] * 6;
        const effectiveProvenance: DataProvenance = isStaleLive ? "DELAYED" : canonical.classification;
        const result: MarketSeriesResult = {
          symbol: instrument.symbol,
          marketClass: instrument.marketClass,
          exchange: canonical.exchange,
          currency: canonical.currency,
          timeframe,
          source: canonical.dataSource,
          provenance: effectiveProvenance,
          candles,
          quality,
          fetchedAt: now,
          lastCandleTimestamp: lastCandleTs,
          marketStatus: canonical.marketStatus,
          disclaimer:
            effectiveProvenance === "LIVE"
              ? "Public read-only market data. Informational only; paper execution enforced."
              : "Delayed public market data feed. Verify exchange prices before any real-world decision.",
        };
        this.pruneCache(now);
        this.cache.set(cacheKey, { result, expiresAt: now + this.cacheTtlMs });
        this.recordSuccess(performance.now() - started, "HEALTHY");
        return result;
      } catch (err) {
        this.recordError("PROVIDER_FETCH_FAILED", err, true);
        return null;
      }
    })();

    const wrapped: Promise<MarketSeriesResult> = fetchTask.then((res) => {
      if (res) return res;
      const staleFallback = this.cache.get(cacheKey);
      if (staleFallback && staleFallback.result.candles.length > 0) {
        this.recordSuccess(performance.now() - started, "DEGRADED");
        return {
          ...staleFallback.result,
          provenance: "CACHED",
          disclaimer: "Upstream feed unreachable; returning stale CACHED market data.",
        };
      }
      this.recordSuccess(performance.now() - started, "DEGRADED");
      return {
        symbol: instrument.symbol,
        marketClass: instrument.marketClass,
        timeframe,
        source: "multi-provider-router",
        provenance: "UNAVAILABLE",
        candles: [],
        quality: validateAndNormalizeCandles([], timeframe, now).quality,
        fetchedAt: now,
        disclaimer:
          "Live/delayed public market feed is currently unavailable in this environment. Switch explicitly to SIMULATED mode for offline testing.",
        error: "Upstream market data provider unreachable.",
      };
    });

    this.inFlight.set(cacheKey, wrapped);
    try {
      return await wrapped;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  protected getMetrics() {
    const tel = this.globalRouter.getAllTelemetry();
    const statusOf = (id: string) => {
      const t = tel.find((x) => x.providerId === id);
      if (!t) return "UNKNOWN";
      if (!t.enabled) return "DISABLED";
      if (!t.configured) return "NOT_CONFIGURED";
      if (t.circuitState === "OPEN") return "CIRCUIT_OPEN";
      return this.lastProviderStatus[id] ?? (t.lastSuccessAt ? "OK" : "READY");
    };
    return {
      instruments: OMNIVERSE_INSTRUMENTS.length,
      providers: tel.length,
      cacheEntries: this.cache.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      inFlightCoalesced: this.inFlightCoalesced,
      requestsLastMinute: this.requestTimestamps.length,
      rateLimitPerMinute: this.maxRequestsPerMinute,
      rateLimitedCount: this.rateLimitedCount,
      alphaVantageStatus: statusOf("alphavantage"),
      twelveDataStatus: statusOf("twelvedata"),
      coinGeckoStatus: statusOf("coingecko"),
      binanceStatus: this.lastProviderStatus["binance"] ?? statusOf("binance"),
      yahooStatus: this.lastProviderStatus["yahoo"] ?? statusOf("yahoo"),
      upstoxStatus: statusOf("upstox"),
    };
  }
}
