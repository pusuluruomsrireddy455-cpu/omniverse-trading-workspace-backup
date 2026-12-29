import { getIndianMarketSession } from "../india-market.js";
import type { OmniDataEngine } from "../omni-data.js";
import type {
  Instrument,
  MarketClass,
  MarketSeriesResult,
  MarketSessionState,
  Timeframe,
  VerifiedQuote,
} from "../types.js";

/**
 * Standard modular MarketDataProvider contract (Section 4).
 * Separates licensed machine-readable feeds from external research websites
 * (Google Finance, NSE India, BSE India) which must NEVER be scraped or
 * misrepresented as public real-time APIs.
 */
export interface ProviderCompanyInfo {
  symbol: string;
  displayName: string;
  exchange: string;
  segment: string;
  currency: string;
  source: string;
  available: boolean;
  note: string;
}

export interface ProviderAnnouncement {
  title: string;
  date: string | null;
  url: string;
  source: string;
}

export interface ProviderNewsItem {
  title: string;
  publishedAt: string | null;
  url: string;
  source: string;
}

export interface ProviderHealthStatus {
  providerName: string;
  status: "HEALTHY" | "DEGRADED" | "NOT_CONFIGURED" | "UNAVAILABLE";
  delayClass: "LIVE" | "DELAYED" | "SIMULATED" | "RESEARCH_ONLY" | "UNKNOWN";
  licenseScope: "PERSONAL_INTERNAL_ONLY" | "EXCHANGE_LICENSE_REQUIRED" | "OFFLINE_SIMULATION";
  freeTierAvailable: boolean;
  requiresCredentials: boolean;
  lastCheckedAt: number;
  note: string;
}

export interface MarketDataProvider {
  readonly providerName: string;
  readonly supportedMarkets: MarketClass[];
  readonly supportedSymbols: () => string[];
  getQuote(symbol: string, mode?: "auto" | "simulated"): Promise<VerifiedQuote>;
  getHistoricalCandles(
    symbol: string,
    timeframe: Timeframe,
    limit: number,
    mode?: "auto" | "simulated",
  ): Promise<MarketSeriesResult>;
  getMarketStatus(symbol?: string): { marketStatus: MarketSessionState; timezone: string; exchange: string };
  getCompanyInformation(symbol: string): ProviderCompanyInfo;
  getAnnouncements(symbol: string): Promise<{ available: boolean; items: ProviderAnnouncement[]; note: string }>;
  getNews(symbol: string): Promise<{ available: boolean; items: ProviderNewsItem[]; note: string }>;
  healthCheck(): Promise<ProviderHealthStatus>;
}

/**
 * External financial website research link generator.
 * STRICT POLICY: Website links are provided for human research navigation only.
 * OMNIVERSE does NOT scrape Google Finance, NSE, or BSE HTML endpoints, and
 * does NOT redistribute Google financial data.
 */
export interface ExternalResearchLink {
  site: "GOOGLE_FINANCE" | "NSE_INDIA" | "BSE_INDIA" | "YAHOO_FINANCE";
  label: string;
  url: string;
  kind: "EXTERNAL_RESEARCH_WEBSITE";
  warning: string;
}

export function buildExternalResearchLinks(instrument: Pick<Instrument, "symbol" | "displayName" | "marketClass" | "exchange" | "tradingsymbol" | "providerSymbol">): ExternalResearchLink[] {
  const links: ExternalResearchLink[] = [];
  const rawSym = instrument.tradingsymbol || instrument.symbol.replace(/\.(NS|BO)$/i, "");
  const encodedSym = encodeURIComponent(rawSym);

  if (instrument.marketClass === "NSE_BSE") {
    const gfExchange = instrument.exchange === "BSE" ? "BOM" : "NSE";
    links.push(
      {
        site: "GOOGLE_FINANCE",
        label: `Google Finance (${gfExchange}:${rawSym})`,
        url: `https://www.google.com/finance/quote/${encodeURIComponent(rawSym)}:${gfExchange}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Research website only — no official public API, never scraped or stored.",
      },
      {
        site: "NSE_INDIA",
        label: `NSE India (${rawSym})`,
        url: `https://www.nseindia.com/get-quotes/equity?symbol=${encodedSym}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Official NSE web page — respect exchange rate limits and licensing terms.",
      },
      {
        site: "BSE_INDIA",
        label: "BSE India Market Research",
        url: `https://www.bseindia.com/stock-share-price/search/?search=${encodedSym}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Official BSE research link — announcements/reports subject to BSE usage terms.",
      },
      {
        site: "YAHOO_FINANCE",
        label: `Yahoo Finance (${instrument.providerSymbol})`,
        url: `https://finance.yahoo.com/quote/${encodeURIComponent(instrument.providerSymbol)}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Public reference page; machine-readable chart feed is DELAYED.",
      },
    );
  } else if (instrument.marketClass === "INTL_EQUITIES") {
    links.push(
      {
        site: "GOOGLE_FINANCE",
        label: `Google Finance (${rawSym})`,
        url: `https://www.google.com/finance/?q=${encodedSym}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Research website only — no official public API, never scraped or stored.",
      },
      {
        site: "YAHOO_FINANCE",
        label: `Yahoo Finance (${instrument.providerSymbol})`,
        url: `https://finance.yahoo.com/quote/${encodeURIComponent(instrument.providerSymbol)}`,
        kind: "EXTERNAL_RESEARCH_WEBSITE",
        warning: "Public reference page; quotes may be delayed.",
      },
    );
  } else {
    links.push({
      site: "GOOGLE_FINANCE",
      label: `Google Finance (${rawSym})`,
      url: `https://www.google.com/finance/?q=${encodedSym}`,
      kind: "EXTERNAL_RESEARCH_WEBSITE",
      warning: "Research website only — no official public API.",
    });
  }

  return links;
}

/**
 * Authorized Data Provider Evaluation Matrix (Section 4E).
 * Zero paid subscriptions activated; clearly separates personal internal use
 * from commercial / client-facing redistribution licensing.
 */
export interface ProviderEvaluationEntry {
  id: string;
  name: string;
  category: "PUBLIC_DELAYED" | "BROKER_READ_ONLY" | "AUTHORIZED_VENDOR" | "EXTERNAL_WEBSITE" | "OFFLINE_SIM";
  markets: string[];
  delayClass: "LIVE" | "DELAYED" | "SIMULATED" | "RESEARCH_ONLY";
  freePlanAvailable: boolean;
  indicativePricingNote: string;
  sandboxAvailable: string;
  redistributionAllowed: "NO_INTERNAL_ONLY" | "REQUIRES_EXCHANGE_LICENSE" | "NO_RESEARCH_LINK_ONLY";
  statusInOmniverse: "ACTIVE_DELAYED" | "ADAPTER_READY_NOT_CONFIGURED" | "EVALUATED_NOT_ACTIVATED" | "RESEARCH_LINKS_ONLY" | "ACTIVE_OFFLINE";
  requiredEnvVars: string[];
  notes: string;
}

export const AUTHORIZED_PROVIDER_CATALOG: ProviderEvaluationEntry[] = [
  {
    id: "YAHOO_PUBLIC_CHART",
    name: "Yahoo Finance Public Chart Feed",
    category: "PUBLIC_DELAYED",
    markets: ["NSE", "BSE", "INTL_EQUITIES", "FOREX"],
    delayClass: "DELAYED",
    freePlanAvailable: true,
    indicativePricingNote: "Free public endpoint (unofficial SLA; rate-limited)",
    sandboxAvailable: "N/A (read-only)",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ACTIVE_DELAYED",
    requiredEnvVars: [],
    notes: "Active read-only delayed feed for Indian equities/indices & USD/INR FX. Never labeled LIVE.",
  },
  {
    id: "ZERODHA_KITE",
    name: "Zerodha Kite Connect v3",
    category: "BROKER_READ_ONLY",
    markets: ["NSE", "BSE"],
    delayClass: "LIVE",
    freePlanAvailable: false,
    indicativePricingNote: "Personal API free (no market data); Connect ~₹500/month",
    sandboxAvailable: "No official broker paper sandbox",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ADAPTER_READY_NOT_CONFIGURED",
    requiredEnvVars: ["ZERODHA_KITE_API_KEY", "ZERODHA_KITE_API_SECRET", "ZERODHA_KITE_REDIRECT_URI", "BROKER_VAULT_SECRET"],
    notes: "Read-only market-data adapter implemented. Zero real-money order placement methods exist.",
  },
  {
    id: "UPSTOX_API",
    name: "Upstox API v2/v3",
    category: "BROKER_READ_ONLY",
    markets: ["NSE", "BSE"],
    delayClass: "LIVE",
    freePlanAvailable: true,
    indicativePricingNote: "Free API for account holders (exchange/plan limits apply)",
    sandboxAvailable: "Sandbox available for select APIs",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ADAPTER_READY_NOT_CONFIGURED",
    requiredEnvVars: ["UPSTOX_CLIENT_ID", "UPSTOX_CLIENT_SECRET", "UPSTOX_REDIRECT_URI", "BROKER_VAULT_SECRET"],
    notes: "Read-only market-data adapter implemented. Encrypted server-side OAuth token vault.",
  },
  {
    id: "DHANHQ_API",
    name: "DhanHQ API v2",
    category: "BROKER_READ_ONLY",
    markets: ["NSE", "BSE"],
    delayClass: "LIVE",
    freePlanAvailable: false,
    indicativePricingNote: "Trading API free; Data API ~₹499 + taxes / 30 days",
    sandboxAvailable: "Sandbox available",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ADAPTER_READY_NOT_CONFIGURED",
    requiredEnvVars: ["DHAN_CLIENT_ID", "DHAN_APP_ID", "DHAN_APP_SECRET", "DHAN_REDIRECT_URI", "BROKER_VAULT_SECRET"],
    notes: "Read-only market-data adapter implemented. Never exposes tokens to frontend JavaScript.",
  },
  {
    id: "TRUEDATA_AUTHORIZED",
    name: "TrueData (Authorized NSE/BSE Vendor)",
    category: "AUTHORIZED_VENDOR",
    markets: ["NSE", "BSE", "MCX"],
    delayClass: "LIVE",
    freePlanAvailable: false,
    indicativePricingNote: "Paid vendor subscription required (not activated)",
    sandboxAvailable: "Trial subject to vendor approval",
    redistributionAllowed: "REQUIRES_EXCHANGE_LICENSE",
    statusInOmniverse: "EVALUATED_NOT_ACTIVATED",
    requiredEnvVars: ["TRUEDATA_USERNAME", "TRUEDATA_PASSWORD"],
    notes: "Evaluated for future licensed real-time feed. Client-facing redistribution requires explicit NSE/BSE exchange licensing.",
  },
  {
    id: "GOOGLE_FINANCE_WEB",
    name: "Google Finance (Research Website)",
    category: "EXTERNAL_WEBSITE",
    markets: ["NSE", "BSE", "INTL_EQUITIES", "CRYPTO"],
    delayClass: "RESEARCH_ONLY",
    freePlanAvailable: true,
    indicativePricingNote: "Free web browsing for human research",
    sandboxAvailable: "N/A",
    redistributionAllowed: "NO_RESEARCH_LINK_ONLY",
    statusInOmniverse: "RESEARCH_LINKS_ONLY",
    requiredEnvVars: [],
    notes: "External research links only. Google Finance has no general-purpose public API; never scraped or redistributed.",
  },
  {
    id: "ALPHAVANTAGE_FREE",
    name: "Alpha Vantage (Priority #1 Free Tier)",
    category: "PUBLIC_DELAYED",
    markets: ["INTL_EQUITIES", "FOREX", "COMMODITIES", "CRYPTO", "BSE"],
    delayClass: "DELAYED",
    freePlanAvailable: true,
    indicativePricingNote: "Free API key (25 requests/day, max 5 req/min burst)",
    sandboxAvailable: "N/A (read-only)",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ADAPTER_READY_NOT_CONFIGURED",
    requiredEnvVars: ["ALPHAVANTAGE_API_KEY"],
    notes: "First-priority global equity, FX & commodity adapter when ALPHAVANTAGE_API_KEY is configured.",
  },
  {
    id: "TWELVEDATA_FREE",
    name: "Twelve Data (Basic Free Tier)",
    category: "PUBLIC_DELAYED",
    markets: ["INTL_EQUITIES", "FOREX", "COMMODITIES", "CRYPTO", "NSE", "BSE"],
    delayClass: "DELAYED",
    freePlanAvailable: true,
    indicativePricingNote: "Free Basic API key (800 credits/day, 8 credits/min)",
    sandboxAvailable: "N/A (read-only)",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ADAPTER_READY_NOT_CONFIGURED",
    requiredEnvVars: ["TWELVEDATA_API_KEY"],
    notes: "Secondary multi-asset adapter using Authorization header credentials.",
  },
  {
    id: "COINGECKO_FREE",
    name: "CoinGecko API v3 (Public / Demo)",
    category: "PUBLIC_DELAYED",
    markets: ["CRYPTO"],
    delayClass: "LIVE",
    freePlanAvailable: true,
    indicativePricingNote: "Free public / Demo tier (10–30 calls/min, 10,000 calls/month)",
    sandboxAvailable: "N/A (read-only)",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ACTIVE_DELAYED",
    requiredEnvVars: ["COINGECKO_API_KEY"],
    notes: "Provides 24/7 crypto quotes, market cap, 24h liquidity volume, and OHLC candles (keyless or Demo key).",
  },
  {
    id: "BINANCE_PUBLIC",
    name: "Binance Public Market Data (Keyless)",
    category: "PUBLIC_DELAYED",
    markets: ["CRYPTO"],
    delayClass: "LIVE",
    freePlanAvailable: true,
    indicativePricingNote: "Free public REST (no API key; regional HTTP 451 falls back to CoinGecko)",
    sandboxAvailable: "N/A (read-only)",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ACTIVE_DELAYED",
    requiredEnvVars: [],
    notes: "Keyless 24/7 spot klines & 24hr ticker; automatic circuit-breaker fallback to CoinGecko.",
  },
  {
    id: "OFFLINE_SIMULATOR",
    name: "OMNIVERSE Deterministic Simulator",
    category: "OFFLINE_SIM",
    markets: ["NSE", "BSE", "INTL_EQUITIES", "CRYPTO", "FOREX", "COMMODITIES"],
    delayClass: "SIMULATED",
    freePlanAvailable: true,
    indicativePricingNote: "Built-in offline research & QA simulator",
    sandboxAvailable: "Always available",
    redistributionAllowed: "NO_INTERNAL_ONLY",
    statusInOmniverse: "ACTIVE_OFFLINE",
    requiredEnvVars: [],
    notes: "Explicitly labeled SIMULATED. Never masquerades as LIVE or real exchange prices.",
  },
];

/**
 * Default modular MarketDataProvider wrapper over the existing OmniDataEngine.
 * Preserves existing caching, validation, and broker hook while exposing the
 * standardized Section 4 contract.
 */
export class OmniDataProviderAdapter implements MarketDataProvider {
  readonly providerName = "OMNIVERSE_COMPOSITE_DATA_ADAPTER";
  readonly supportedMarkets: MarketClass[] = ["NSE_BSE", "INTL_EQUITIES", "CRYPTO", "FOREX", "COMMODITIES"];

  constructor(private readonly dataEngine: OmniDataEngine) {}

  supportedSymbols(): string[] {
    return this.dataEngine.listInstruments().map((i) => i.symbol);
  }

  getQuote(symbol: string, mode: "auto" | "simulated" = "auto"): Promise<VerifiedQuote> {
    return this.dataEngine.getVerifiedQuote(symbol, { mode });
  }

  getHistoricalCandles(
    symbol: string,
    timeframe: Timeframe,
    limit: number,
    mode: "auto" | "simulated" = "auto",
  ): Promise<MarketSeriesResult> {
    return this.dataEngine.getMarketSeries({ symbol, timeframe, limit, mode });
  }

  getMarketStatus(symbol?: string): { marketStatus: MarketSessionState; timezone: string; exchange: string } {
    const inst = symbol ? this.dataEngine.getInstrument(symbol) : undefined;
    if (!inst || inst.marketClass === "NSE_BSE") {
      const ex = inst?.exchange === "BSE" ? "BSE" : "NSE";
      const s = getIndianMarketSession(ex);
      return { marketStatus: s.session, timezone: "Asia/Kolkata", exchange: ex };
    }
    if (inst.marketClass === "CRYPTO") {
      return { marketStatus: "OPEN", timezone: "UTC", exchange: "CRYPTO_24_7" };
    }
    return { marketStatus: "UNKNOWN", timezone: "UTC", exchange: inst.exchange || "GLOBAL" };
  }

  getCompanyInformation(symbol: string): ProviderCompanyInfo {
    const inst = this.dataEngine.getInstrument(symbol);
    if (!inst) {
      return {
        symbol,
        displayName: symbol,
        exchange: "UNKNOWN",
        segment: "UNKNOWN",
        currency: "INR",
        source: this.providerName,
        available: false,
        note: "Symbol is not registered in the OMNIVERSE instrument registry.",
      };
    }
    return {
      symbol: inst.symbol,
      displayName: inst.displayName,
      exchange: inst.exchange || inst.venue,
      segment: inst.segment || inst.marketClass,
      currency: inst.quoteCurrency,
      source: "OMNIVERSE_INSTRUMENT_REGISTRY",
      available: true,
      note: "Static registry metadata. Fundamental ratios & financial statements require a licensed fundamentals provider.",
    };
  }

  async getAnnouncements(symbol: string): Promise<{ available: boolean; items: ProviderAnnouncement[]; note: string }> {
    const inst = this.dataEngine.getInstrument(symbol);
    const links = inst ? buildExternalResearchLinks(inst).filter((l) => l.site === "NSE_INDIA" || l.site === "BSE_INDIA") : [];
    return {
      available: false,
      items: links.map((l) => ({
        title: `View official corporate announcements on ${l.label}`,
        date: null,
        url: l.url,
        source: l.site,
      })),
      note: "Automated machine-readable announcements feed not connected; official NSE/BSE research links provided instead.",
    };
  }

  async getNews(symbol: string): Promise<{ available: boolean; items: ProviderNewsItem[]; note: string }> {
    const inst = this.dataEngine.getInstrument(symbol);
    const links = inst ? buildExternalResearchLinks(inst).filter((l) => l.site === "GOOGLE_FINANCE" || l.site === "YAHOO_FINANCE") : [];
    return {
      available: false,
      items: links.map((l) => ({
        title: `Open external market news for ${inst?.displayName || symbol} on ${l.label}`,
        publishedAt: null,
        url: l.url,
        source: l.site,
      })),
      note: "No licensed news API configured; external research links provided without scraping or redistribution.",
    };
  }

  async healthCheck(): Promise<ProviderHealthStatus> {
    const q = await this.dataEngine.getVerifiedQuote("RELIANCE.NS", { mode: "auto" }).catch(() => null);
    if (!q || q.provenance === "UNAVAILABLE") {
      return {
        providerName: this.providerName,
        status: "UNAVAILABLE",
        delayClass: "UNKNOWN",
        licenseScope: "PERSONAL_INTERNAL_ONLY",
        freeTierAvailable: true,
        requiresCredentials: false,
        lastCheckedAt: Date.now(),
        note: q?.error || "Upstream feed unreachable; simulator remains available for offline testing.",
      };
    }
    return {
      providerName: this.providerName,
      status: q.isStale ? "DEGRADED" : "HEALTHY",
      delayClass: q.provenance === "LIVE" ? "LIVE" : q.provenance === "SIMULATED" ? "SIMULATED" : "DELAYED",
      licenseScope: "PERSONAL_INTERNAL_ONLY",
      freeTierAvailable: true,
      requiresCredentials: false,
      lastCheckedAt: Date.now(),
      note: `Verified via ${q.provider} (${q.provenance}). Delayed feeds are never labeled LIVE.`,
    };
  }
}
