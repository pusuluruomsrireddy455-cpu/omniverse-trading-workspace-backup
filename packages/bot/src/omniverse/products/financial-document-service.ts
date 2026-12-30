import crypto from "node:crypto";

export interface ExtractedFinancialMetric {
  key: string;
  label: string;
  rawMatch: string;
  numericValue: number | null;
  unit: string | null;
  lineNumber: number;
  evidenceQuote: string;
}

export interface DerivedFinancialRatio {
  name: string;
  valuePct: number | null;
  formula: string;
  status: "COMPUTED" | "UNAVAILABLE_IN_DOCUMENT";
  note: string;
}

export interface FinancialDocumentAnalysisReport {
  id: string;
  title: string;
  ticker: string | null;
  documentType: "EARNINGS_RELEASE" | "ANNUAL_REPORT" | "QUARTERLY_FILING" | "RESEARCH_NOTE" | "OTHER";
  analysisMode: "DETERMINISTIC_EXTRACTION";
  charCount: number;
  lineCount: number;
  wordCount: number;
  extractedMetrics: ExtractedFinancialMetric[];
  missingMetrics: string[];
  derivedRatios: DerivedFinancialRatio[];
  riskClauses: Array<{ lineNumber: number; excerpt: string; matchedTerms: string[] }>;
  guidanceClauses: Array<{ lineNumber: number; excerpt: string }>;
  toneBreakdown: {
    positiveCueCount: number;
    riskCueCount: number;
    label: "CONSTRUCTIVE" | "CAUTIOUS" | "BALANCED" | "INSUFFICIENT_CUES";
    positiveCues: string[];
    riskCues: string[];
  };
  summary: string;
  limitations: string[];
  analyzedAt: number;
}

export interface PersistedFinancialDocumentsState {
  reports: FinancialDocumentAnalysisReport[];
}

const METRIC_PATTERNS: Array<{
  key: string;
  label: string;
  regex: RegExp;
}> = [
  {
    key: "revenue",
    label: "Revenue / Total Sales",
    regex: /\b(?:total\s+)?(?:revenue|net\s+sales|turnover|income\s+from\s+operations)\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k|%)?/i,
  },
  {
    key: "netIncome",
    label: "Net Income / Profit After Tax (PAT)",
    regex: /\b(?:net\s+(?:income|profit)|profit\s+after\s+tax|pat)\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k|%)?/i,
  },
  {
    key: "ebitda",
    label: "EBITDA",
    regex: /\b(?:adjusted\s+)?ebitda\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k|%)?/i,
  },
  {
    key: "operatingIncome",
    label: "Operating Income / EBIT",
    regex: /\b(?:operating\s+(?:income|profit)|ebit)\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k|%)?/i,
  },
  {
    key: "eps",
    label: "Earnings Per Share (EPS)",
    regex: /\b(?:diluted\s+|basic\s+)?(?:eps|earnings\s+per\s+share)\b[^\n\r0-9₹$€£-]{0,25}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i,
  },
  {
    key: "cash",
    label: "Cash & Equivalents",
    regex: /\b(?:cash\s+and\s+(?:cash\s+)?equivalents|cash\s+balance)\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k)?/i,
  },
  {
    key: "totalDebt",
    label: "Total Debt / Borrowings",
    regex: /\b(?:total\s+debt|gross\s+debt|total\s+borrowings)\b[^\n\r0-9₹$€£-]{0,35}(₹|\$|€|£|INR|USD)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(crores?|cr\.?|lakhs?|billion|bn|million|mn|thousand|k)?/i,
  },
];

const POSITIVE_CUES = [
  "growth",
  "record",
  "expanded",
  "improved",
  "outperformed",
  "strong demand",
  "margin expansion",
  "debt reduction",
  "cash flow positive",
  "dividend increase",
  "beat estimates",
];

const RISK_CUES = [
  "headwind",
  "margin compression",
  "regulatory risk",
  "litigation",
  "impairment",
  "downturn",
  "volatility",
  "supply chain",
  "inflationary pressure",
  "decline",
  "default",
  "liquidity risk",
  "uncertainty",
  "write-down",
];

const GUIDANCE_REGEX = /\b(?:guidance|outlook|expects?\s+to|forecast|target(?:ing)?|fy\d{2,4}|next\s+quarter)\b/i;

function normalizeScaleMultiplier(unit: string | null): number {
  const u = (unit || "").toLowerCase().replace(/\.$/, "");
  if (u === "billion" || u === "bn") return 1e9;
  if (u === "million" || u === "mn") return 1e6;
  if (u === "crore" || u === "crores" || u === "cr") return 1e7;
  if (u === "lakh" || u === "lakhs") return 1e5;
  if (u === "thousand" || u === "k") return 1e3;
  return 1;
}

export class FinancialDocumentAnalysisService {
  private reports: FinancialDocumentAnalysisReport[] = [];

  constructor(private readonly onStateChange?: () => void) {}

  analyzeDocument(input: {
    title: string;
    ticker?: string | null;
    documentType?: FinancialDocumentAnalysisReport["documentType"];
    content: string;
  }): { ok: boolean; report?: FinancialDocumentAnalysisReport; error?: string } {
    const content = String(input.content ?? "").trim();
    if (content.length < 30) {
      return { ok: false, error: "Document content must be at least 30 characters of financial text." };
    }
    if (content.length > 150_000) {
      return { ok: false, error: "Document content exceeds 150,000-character limit." };
    }

    const title = String(input.title ?? "").trim().slice(0, 140) || "Untitled Financial Document";
    const ticker = typeof input.ticker === "string" && input.ticker.trim() ? input.ticker.trim().toUpperCase().slice(0, 24) : null;
    const documentType = input.documentType ?? "OTHER";
    const lines = content.split(/\r?\n/);
    const words = content.split(/\s+/).filter(Boolean);

    const extractedMetrics: ExtractedFinancialMetric[] = [];
    const missingMetrics: string[] = [];
    const metricMap = new Map<string, ExtractedFinancialMetric>();

    for (const spec of METRIC_PATTERNS) {
      let found: ExtractedFinancialMetric | null = null;
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const m = spec.regex.exec(line);
        if (m) {
          const currency = m[1] ? m[1].trim() : "";
          const rawNum = m[2] ? Number(m[2].replace(/,/g, "")) : NaN;
          const unitToken = m[3] ? m[3].trim() : "";
          const unit = [currency, unitToken].filter(Boolean).join(" ") || null;
          found = {
            key: spec.key,
            label: spec.label,
            rawMatch: m[0].trim().slice(0, 120),
            numericValue: Number.isFinite(rawNum) ? rawNum : null,
            unit,
            lineNumber: i + 1,
            evidenceQuote: line.trim().slice(0, 200),
          };
          break;
        }
      }
      if (found) {
        extractedMetrics.push(found);
        metricMap.set(spec.key, found);
      } else {
        missingMetrics.push(spec.label);
      }
    }

    // Derive ratios strictly from extracted metrics with compatible units
    const derivedRatios: DerivedFinancialRatio[] = [];
    const rev = metricMap.get("revenue");
    const pat = metricMap.get("netIncome");
    const ebitda = metricMap.get("ebitda");
    const cash = metricMap.get("cash");
    const debt = metricMap.get("totalDebt");

    const revNormalized =
      rev?.numericValue && rev.numericValue > 0
        ? rev.numericValue * normalizeScaleMultiplier(rev.unit?.split(/\s+/).pop() ?? null)
        : null;

    if (rev && revNormalized && pat?.numericValue !== null && pat?.numericValue !== undefined) {
      const patNormalized = pat.numericValue * normalizeScaleMultiplier(pat.unit?.split(/\s+/).pop() ?? null);
      derivedRatios.push({
        name: "Net Profit Margin",
        valuePct: Number(((patNormalized / revNormalized) * 100).toFixed(2)),
        formula: "Net Income / Revenue × 100",
        status: "COMPUTED",
        note: `Computed from lines ${pat.lineNumber} and ${rev.lineNumber}.`,
      });
    } else {
      derivedRatios.push({
        name: "Net Profit Margin",
        valuePct: null,
        formula: "Net Income / Revenue × 100",
        status: "UNAVAILABLE_IN_DOCUMENT",
        note: "Requires both Revenue and Net Income/PAT figures in the source document.",
      });
    }

    if (rev && revNormalized && ebitda?.numericValue !== null && ebitda?.numericValue !== undefined) {
      const ebitdaNormalized = ebitda.numericValue * normalizeScaleMultiplier(ebitda.unit?.split(/\s+/).pop() ?? null);
      derivedRatios.push({
        name: "EBITDA Margin",
        valuePct: Number(((ebitdaNormalized / revNormalized) * 100).toFixed(2)),
        formula: "EBITDA / Revenue × 100",
        status: "COMPUTED",
        note: `Computed from lines ${ebitda.lineNumber} and ${rev.lineNumber}.`,
      });
    } else {
      derivedRatios.push({
        name: "EBITDA Margin",
        valuePct: null,
        formula: "EBITDA / Revenue × 100",
        status: "UNAVAILABLE_IN_DOCUMENT",
        note: "Requires both Revenue and EBITDA figures in the source document.",
      });
    }

    if (cash?.numericValue && cash.numericValue > 0 && debt?.numericValue !== null && debt?.numericValue !== undefined) {
      const cashNorm = cash.numericValue * normalizeScaleMultiplier(cash.unit?.split(/\s+/).pop() ?? null);
      const debtNorm = debt.numericValue * normalizeScaleMultiplier(debt.unit?.split(/\s+/).pop() ?? null);
      derivedRatios.push({
        name: "Debt-to-Cash Coverage (%)",
        valuePct: Number(((debtNorm / cashNorm) * 100).toFixed(2)),
        formula: "Total Debt / Cash & Equivalents × 100",
        status: "COMPUTED",
        note: `Computed from lines ${debt.lineNumber} and ${cash.lineNumber}.`,
      });
    }

    // Extract grounded risk & guidance clauses directly from document lines
    const riskClauses: FinancialDocumentAnalysisReport["riskClauses"] = [];
    const guidanceClauses: FinancialDocumentAnalysisReport["guidanceClauses"] = [];
    const lowerFull = content.toLowerCase();
    const matchedPositive = POSITIVE_CUES.filter((cue) => lowerFull.includes(cue));
    const matchedRisk = RISK_CUES.filter((cue) => lowerFull.includes(cue));

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      const lineRisks = RISK_CUES.filter((cue) => lower.includes(cue));
      if (lineRisks.length > 0 && riskClauses.length < 10) {
        riskClauses.push({ lineNumber: i + 1, excerpt: line.slice(0, 220), matchedTerms: lineRisks });
      }
      if (GUIDANCE_REGEX.test(line) && guidanceClauses.length < 8) {
        guidanceClauses.push({ lineNumber: i + 1, excerpt: line.slice(0, 220) });
      }
    }

    let toneLabel: FinancialDocumentAnalysisReport["toneBreakdown"]["label"] = "INSUFFICIENT_CUES";
    if (matchedPositive.length + matchedRisk.length > 0) {
      if (matchedPositive.length > matchedRisk.length + 1) toneLabel = "CONSTRUCTIVE";
      else if (matchedRisk.length > matchedPositive.length + 1) toneLabel = "CAUTIOUS";
      else toneLabel = "BALANCED";
    }

    const summary =
      `Deterministic extraction completed on "${title}"${ticker ? ` (${ticker})` : ""}: ` +
      `extracted ${extractedMetrics.length}/${METRIC_PATTERNS.length} structured financial metrics, ` +
      `${derivedRatios.filter((r) => r.status === "COMPUTED").length} derived ratio(s), ` +
      `${riskClauses.length} risk clause(s), and ${guidanceClauses.length} guidance statement(s). ` +
      `Cue balance: ${toneLabel} (+${matchedPositive.length} positive / ${matchedRisk.length} risk cues).`;

    const report: FinancialDocumentAnalysisReport = {
      id: `doc_${crypto.randomUUID().slice(0, 8)}`,
      title,
      ticker,
      documentType,
      analysisMode: "DETERMINISTIC_EXTRACTION",
      charCount: content.length,
      lineCount: lines.length,
      wordCount: words.length,
      extractedMetrics,
      missingMetrics,
      derivedRatios,
      riskClauses,
      guidanceClauses,
      toneBreakdown: {
        positiveCueCount: matchedPositive.length,
        riskCueCount: matchedRisk.length,
        label: toneLabel,
        positiveCues: matchedPositive,
        riskCues: matchedRisk,
      },
      summary,
      limitations: [
        "Extraction is strictly deterministic and limited to figures explicitly written in the submitted document text.",
        "Always cross-verify extracted numbers against audited exchange filings (NSE/BSE/SEBI or SEC EDGAR) before making financial decisions.",
        "This tool provides informational analysis only and is not investment advice.",
      ],
      analyzedAt: Date.now(),
    };

    this.reports.unshift(report);
    if (this.reports.length > 40) this.reports.length = 40;
    this.onStateChange?.();
    return { ok: true, report };
  }

  listReports(limit = 30): FinancialDocumentAnalysisReport[] {
    return this.reports.slice(0, Math.min(40, Math.max(1, limit)));
  }

  getReport(id: string): FinancialDocumentAnalysisReport | undefined {
    return this.reports.find((r) => r.id === id);
  }

  exportState(): PersistedFinancialDocumentsState {
    return { reports: this.reports.slice(0, 40) };
  }

  hydrate(state?: Partial<PersistedFinancialDocumentsState>) {
    if (!state || typeof state !== "object") return;
    if (Array.isArray(state.reports)) {
      this.reports = state.reports.filter((r) => r && typeof r.id === "string").slice(0, 40);
    }
  }
}
