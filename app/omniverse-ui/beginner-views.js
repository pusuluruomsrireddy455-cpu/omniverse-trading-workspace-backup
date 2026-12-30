/**
 * OMNIVERSE TRADING — Beginner-Friendly Home, Interactive Learn Trading,
 * Simple Paper Trading Ticket, and Admin Live Trading Access Control UI.
 */

const LEARN_STORAGE_KEY = "omniverse_learn_completed_v1";

const LEARN_LESSONS = [
  {
    id: "trading",
    icon: "🌐",
    title: "What is Trading?",
    plain: "Trading simply means buying a financial asset at one price and selling it later — hoping to sell higher than you bought (or buy back lower).",
    example: "Just like buying fruit at ₹100 in the morning and selling it for ₹110 in the afternoon, traders buy and sell shares, currencies, or crypto on regulated markets.",
  },
  {
    id: "stock",
    icon: "🏢",
    title: "What is a Stock (Share)?",
    plain: "A stock represents a tiny piece of ownership in a real company such as Reliance, TCS, Infosys, or Apple.",
    example: "When a company grows its profits, more people want to own its shares, which can push the share price up. If profits shrink, the share price can fall.",
  },
  {
    id: "crypto",
    icon: "₿",
    title: "What is Cryptocurrency?",
    plain: "Cryptocurrency (like Bitcoin or Ethereum) is digital money secured on a blockchain network that trades 24 hours a day, 7 days a week.",
    example: "Crypto prices can move up or down much faster than stocks — sometimes 5% to 15% in a single day — so position sizes should stay small.",
  },
  {
    id: "forex",
    icon: "💱",
    title: "What is Forex?",
    plain: "Forex (Foreign Exchange) is trading one country's currency against another, such as US Dollars vs Indian Rupees (USD/INR) or Euro vs Dollar (EUR/USD).",
    example: "If USD/INR moves from ₹84.00 to ₹85.00, the US Dollar became stronger compared to the Indian Rupee.",
  },
  {
    id: "buying",
    icon: "🟢",
    title: "What is Buying (Going Long)?",
    plain: "Buying means purchasing shares because you believe the price will rise in the future.",
    example: "You buy 10 shares at ₹100 each (total ₹1,000). You now own 10 shares.",
  },
  {
    id: "selling",
    icon: "🔴",
    title: "What is Selling?",
    plain: "Selling means closing your shares back into cash — either to lock in a profit or to limit a loss.",
    example: "You sell your 10 shares at ₹110 each (total ₹1,100). Your shares turn back into ₹1,100 cash (before small exchange/statutory charges).",
  },
  {
    id: "profit",
    icon: "📈",
    title: "What is Profit?",
    plain: "Profit is the positive money left when your selling price is higher than your buying price (after deducting brokerage & taxes).",
    example: "Buy at ₹100 → Sell at ₹110 = ₹10 gross profit per share before charges (+10%).",
  },
  {
    id: "loss",
    icon: "📉",
    title: "What is Loss?",
    plain: "Loss happens when you sell an asset for less than you paid for it. Every trader experiences losses — managing them is the #1 skill.",
    example: "Buy at ₹100 → Sell at ₹95 = ₹5 gross loss per share (-5%) before charges.",
  },
  {
    id: "risk",
    icon: "⚠️",
    title: "What is Risk?",
    plain: "Risk is the maximum amount of money you could lose if the market moves against your trade. No AI or human can guarantee profits.",
    example: "Never risk money you need for rent, bills, or emergencies. Good traders decide their maximum acceptable loss BEFORE clicking Buy.",
  },
  {
    id: "stop-loss",
    icon: "🛡️",
    title: "What is a Stop-Loss?",
    plain: "A Stop-Loss is a pre-planned safety exit price. If the asset drops to that price, you exit automatically so a small loss never becomes a disaster.",
    example: "Buy 10 shares at ₹100 with a Stop-Loss at ₹95 → maximum planned loss is capped near ₹50 (₹5 × 10 shares).",
  },
  {
    id: "paper-trading",
    icon: "🎮",
    title: "What is Paper Trading?",
    plain: "Paper Trading is 100% real-feeling practice trading using virtual play money (₹10,00,000 virtual INR in OMNIVERSE TRADING). Zero real money is ever spent.",
    example: "Practice placing Buy, Sell, and Stop-Loss orders here until you feel completely confident before an Admin ever considers Live Trading.",
  },
];

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtInr(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "—";
  return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getCompletedLessons() {
  try {
    const raw = localStorage.getItem(LEARN_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function toggleLessonComplete(id) {
  const set = getCompletedLessons();
  if (set.has(id)) set.delete(id);
  else set.add(id);
  try {
    localStorage.setItem(LEARN_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage quota errors
  }
}

/* ==========================================================================
   1. BEGINNER HOME SECTION (ANSWERS THE 5 KEY QUESTIONS IN PLAIN ENGLISH)
   ========================================================================== */

export async function loadBeginnerHomeData(state, api) {
  if (!state.adminAuthenticated) {
    state.beginnerHome = null;
    return;
  }
  const res = await api("/api/omniverse/beginner/home");
  state.beginnerHome = res.ok ? res.data : null;
}

export function renderBeginnerHomeSection(state) {
  const bh = state.beginnerHome;
  const q = bh?.questions;
  const completedCount = getCompletedLessons().size;

  return `
    <div class="bp-wrap">
      <section class="bp-hero">
        <div>
          <span class="bp-badge">WELCOME TO OMNIVERSE TRADING · BEGINNER-FRIENDLY HOME</span>
          <h1 class="bp-hero-title" style="margin-top:8px">Simple, Clear Market Guidance Powered by 8 AI Agents</h1>
          <p class="bp-hero-sub">
            You are safely in <strong>Paper Trading (Practice Mode)</strong> by default — no real money is at risk.
            Every answer below comes from live backend checks, never guesswork.
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="bra-btn bra-btn-primary" type="button" data-bp-nav="boardroom">👥 Open AI Boardroom</button>
          <button class="bra-btn" type="button" data-bp-nav="paper">🎮 Practice Paper Trade</button>
          <button class="bra-btn" type="button" data-bp-nav="learn">📘 Learn Trading (${completedCount}/${LEARN_LESSONS.length})</button>
        </div>
      </section>

      <div class="bp-q-grid">
        <!-- Q1: What is happening in the market? -->
        <article class="bp-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h2 class="bp-card-title">1. What is happening in the market?</h2>
              <span class="bp-badge ${q?.market?.nseSession === "OPEN" ? "" : "warn"}">${esc(q?.market?.nseSession || "CHECKING")}</span>
            </div>
            <div class="bp-card-big">${esc(q?.market?.dataFeedType === "LIVE_BROKER_FEED" ? "Live Broker Quotes" : "Delayed Public Quotes")}</div>
            <p class="bp-card-body">${esc(q?.market?.summary || "Loading real NSE/BSE session and market quote status...")}</p>
          </div>
          <button class="bra-btn" type="button" data-bp-nav="india">View Markets →</button>
        </article>

        <!-- Q2: What are the 8 AI agents analysing? -->
        <article class="bp-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h2 class="bp-card-title">2. What are the 8 AI agents analysing?</h2>
              <span class="bp-badge">${esc(q?.aiAgents?.onlineCount ?? 8)}/${esc(q?.aiAgents?.totalCount ?? 8)} Online</span>
            </div>
            <div class="bp-card-big">${q?.aiAgents?.activeMeetingId ? `Meeting Active (${q.aiAgents.activeMeetingJoined}/8 Joined)` : "8 AI Engines Ready"}</div>
            <p class="bp-card-body">${esc(q?.aiAgents?.summary || "Start an AI Boardroom meeting to watch all 8 bots join and explain today's market.")}</p>
          </div>
          <button class="bra-btn bra-btn-primary" type="button" data-bp-nav="boardroom">Join AI Boardroom →</button>
        </article>

        <!-- Q3: Is my portfolio safe? -->
        <article class="bp-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h2 class="bp-card-title">3. Is my portfolio safe?</h2>
              <span class="bp-badge ${q?.portfolioSafety?.safe === false ? "danger" : ""}">
                ${q?.portfolioSafety?.safe === false ? "ALERT ACTIVE" : "OMNI GUARD ON"}
              </span>
            </div>
            <div class="bp-card-big">${q ? fmtInr(q.portfolioSafety.equityInr) : "Virtual INR Ready"}</div>
            <p class="bp-card-body">${esc(q?.portfolioSafety?.summary || "OMNI GUARD risk protection is permanently active and cannot be disabled.")}</p>
          </div>
          <button class="bra-btn" type="button" data-bp-nav="risk">Open Risk Centre →</button>
        </article>

        <!-- Q4: What is my current trading mode? -->
        <article class="bp-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h2 class="bp-card-title">4. What is my current trading mode?</h2>
              <span class="bp-badge ${q?.tradingMode?.mode === "LIVE" ? "danger" : ""}">${esc(q?.tradingMode?.accessState || "PAPER_TRADING")}</span>
            </div>
            <div class="bp-card-big">${q?.tradingMode?.mode === "LIVE" ? "Live Trading Authorised" : "Paper Trading (Safe Practice)"}</div>
            <p class="bp-card-body">${esc(q?.tradingMode?.summary || "Virtual practice funds only. Live real-money trading is strictly LOCKED by default.")}</p>
          </div>
          <button class="bra-btn" type="button" data-bp-nav="admin_control">Admin Live Access →</button>
        </article>

        <!-- Q5: What should I learn next? -->
        <article class="bp-card">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h2 class="bp-card-title">5. What should I learn next?</h2>
              <span class="bp-badge">${completedCount}/${LEARN_LESSONS.length} Done</span>
            </div>
            <div class="bp-card-big">${esc(q?.nextLearningStep?.recommendedLessonTitle || "Stocks, Profit & Stop-Loss")}</div>
            <p class="bp-card-body">${esc(q?.nextLearningStep?.summary || "Learn the basics in plain English with interactive profit & loss examples.")}</p>
          </div>
          <button class="bra-btn" type="button" data-bp-nav="learn">Start Interactive Lesson →</button>
        </article>
      </div>
    </div>
  `;
}

export function bindBeginnerHomeEvents(navigate) {
  document.querySelectorAll("[data-bp-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-bp-nav");
      if (target && typeof navigate === "function") navigate(target);
    });
  });
}

/* ==========================================================================
   2. INTERACTIVE LEARN TRADING VIEW
   ========================================================================== */

export function renderLearnTradingView(state) {
  const completed = getCompletedLessons();
  const buyP = Number(state.learnCalcBuy ?? 100);
  const sellP = Number(state.learnCalcSell ?? 110);
  const qty = Number(state.learnCalcQty ?? 10);
  const stopP = Number(state.learnCalcStop ?? 95);
  const grossDiff = (sellP - buyP) * qty;
  const pctDiff = buyP > 0 ? ((sellP - buyP) / buyP) * 100 : 0;
  const maxLossAtStop = Math.max(0, (buyP - stopP) * qty);
  const pctComplete = Math.round((completed.size / LEARN_LESSONS.length) * 100);

  return `
    <div class="bp-wrap">
      <section class="bp-hero">
        <div>
          <span class="bp-badge">INTERACTIVE BEGINNER ACADEMY · ZERO JARGON</span>
          <h1 class="bp-hero-title" style="margin-top:8px">📘 Learn Trading in Plain English</h1>
          <p class="bp-hero-sub">
            Master every essential concept — Stocks, Crypto, Forex, Profit, Loss, Risk, Stop-Loss, and Paper Trading —
            before ever placing a trade. Progress: <strong>${completed.size}/${LEARN_LESSONS.length} lessons (${pctComplete}%)</strong>.
          </p>
        </div>
        <button class="bra-btn bra-btn-primary" type="button" data-bp-nav="paper">
          🎮 Practice in Paper Trading →
        </button>
      </section>

      <!-- Interactive Profit/Loss & Stop-Loss Visual Calculators -->
      <div class="bp-calc-grid">
        <section class="bp-card">
          <div>
            <h2 class="bp-card-title">🧮 Interactive Profit &amp; Loss Example</h2>
            <p class="bp-card-body">Adjust Buy Price, Sell Price, and Quantity to see how Profit and Loss work before small broker/exchange charges:</p>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
            <label style="font-size:0.74rem;color:#94a3b8">Buy Price (₹)
              <input id="learn-buy" class="bp-input" type="number" min="1" step="1" value="${buyP}" />
            </label>
            <label style="font-size:0.74rem;color:#94a3b8">Sell Price (₹)
              <input id="learn-sell" class="bp-input" type="number" min="1" step="1" value="${sellP}" />
            </label>
            <label style="font-size:0.74rem;color:#94a3b8">Shares (Qty)
              <input id="learn-qty" class="bp-input" type="number" min="1" step="1" value="${qty}" />
            </label>
          </div>
          <div class="bp-example-box" style="border-color:${grossDiff >= 0 ? "rgba(52,211,153,0.45)" : "rgba(248,113,113,0.5)"};background:${grossDiff >= 0 ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.14)"}">
            <div><strong>Buy ${qty} × ₹${buyP} = ${fmtInr(buyP * qty)}</strong> → <strong>Sell ${qty} × ₹${sellP} = ${fmtInr(sellP * qty)}</strong></div>
            <div style="font-size:1.05rem;font-weight:800;margin-top:4px;color:${grossDiff >= 0 ? "#34d399" : "#f87171"}">
              ${grossDiff >= 0 ? "GROSS PROFIT" : "GROSS LOSS"}: ${fmtInr(Math.abs(grossDiff))} (${pctDiff >= 0 ? "+" : ""}${pctDiff.toFixed(1)}% before charges)
            </div>
          </div>
        </section>

        <section class="bp-card">
          <div>
            <h2 class="bp-card-title">🛡️ Interactive Stop-Loss Protection Visual</h2>
            <p class="bp-card-body">A Stop-Loss caps your planned loss if price falls. Move the Stop-Loss price below your ₹${buyP} Buy Price:</p>
          </div>
          <label style="font-size:0.74rem;color:#94a3b8">Stop-Loss Trigger Price (₹)
            <input id="learn-stop" class="bp-input" type="number" min="1" step="1" value="${stopP}" />
          </label>
          <div class="bp-example-box">
            <div>If price falls from <strong>₹${buyP}</strong> to your Stop-Loss at <strong>₹${stopP}</strong>:</div>
            <div style="font-size:1.05rem;font-weight:800;margin-top:4px;color:#fbbf24">
              Planned Maximum Loss: ${fmtInr(maxLossAtStop)} on ${qty} shares (${buyP > 0 ? ((maxLossAtStop / (buyP * qty)) * 100).toFixed(1) : "0.0"}% of trade)
            </div>
            <div style="font-size:0.72rem;color:#94a3b8;margin-top:4px">
              Note: Sudden market gaps can cause slightly different fill prices, which is why position sizing matters.
            </div>
          </div>
        </section>
      </div>

      <!-- 11 Plain-English Lesson Cards -->
      <div class="bp-lesson-grid">
        ${LEARN_LESSONS.map((lesson) => {
          const isDone = completed.has(lesson.id);
          return `
            <article class="bp-lesson-card ${isDone ? "done" : ""}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <strong style="color:#ecfdf5;font-size:0.94rem">${lesson.icon} ${esc(lesson.title)}</strong>
                <button class="bra-btn" type="button" data-learn-toggle="${esc(lesson.id)}" style="padding:4px 9px;font-size:0.7rem">
                  ${isDone ? "✓ Learned" : "Mark Learned"}
                </button>
              </div>
              <div class="bp-card-body">${esc(lesson.plain)}</div>
              <div class="bp-example-box"><strong>Simple Example:</strong> ${esc(lesson.example)}</div>
            </article>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

export function bindLearnTradingEvents(state, render, navigate) {
  bindBeginnerHomeEvents(navigate);
  ["learn-buy", "learn-sell", "learn-qty", "learn-stop"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      if (!Number.isFinite(val) || val <= 0) return;
      if (id === "learn-buy") state.learnCalcBuy = val;
      if (id === "learn-sell") state.learnCalcSell = val;
      if (id === "learn-qty") state.learnCalcQty = Math.max(1, Math.floor(val));
      if (id === "learn-stop") state.learnCalcStop = val;
      render();
    });
  });

  document.querySelectorAll("[data-learn-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      toggleLessonComplete(btn.getAttribute("data-learn-toggle"));
      render();
    });
  });
}

/* ==========================================================================
   3. SIMPLE BEGINNER PAPER TRADING TICKET (2-STEP REVIEW & CONFIRM)
   ========================================================================== */

export async function loadBeginnerPaperData(state, api) {
  const res = await api("/api/omniverse/india/overview");
  state.beginnerIndiaOverview = res.ok ? res.data : null;
}

export function renderBeginnerPaperTicket(state) {
  const ov = state.beginnerIndiaOverview || {};
  const quotes = (ov.quotes || []).filter((q) => Number.isFinite(q.priceInr ?? q.price) && (q.priceInr ?? q.price) > 0);
  const symbol = state.simpleTradeSymbol || (quotes[0]?.symbol ?? "RELIANCE.NS");
  const selected = quotes.find((q) => q.symbol === symbol) || quotes[0] || null;
  const price = Number(selected?.priceInr ?? selected?.price ?? 0);
  const side = state.simpleTradeSide || "BUY";
  const amountInr = Number(state.simpleTradeAmountInr ?? 10000);
  const qty = price > 0 ? Math.max(1, Math.floor(amountInr / price)) : 1;
  const estOrderValue = price > 0 ? qty * price : amountInr;
  const defaultStop = price > 0 ? Number((price * (side === "BUY" ? 0.96 : 1.04)).toFixed(2)) : 0;
  const stopLoss = Number(state.simpleTradeStopLoss ?? defaultStop);
  const estCharges = estOrderValue * 0.0012; // Indicative India CNC statutory charges estimate (~0.12%)
  const loss2Pct = estOrderValue * 0.02;
  const loss5Pct = estOrderValue * 0.05;
  const lossAtStop = price > 0 ? Math.abs(price - stopLoss) * qty : 0;
  const reviewing = Boolean(state.simpleTradeReviewing);

  return `
    <section class="bp-card" style="margin-bottom:14px;border-color:rgba(52,211,153,0.45)">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
        <div>
          <span class="bp-badge">PRACTICE MODE · PAPER TRADING ONLY (₹0 REAL MONEY AT RISK)</span>
          <h2 style="margin:6px 0 2px;font-size:1.1rem;color:#ecfdf5">Simple Beginner Practice Trade</h2>
          <p style="margin:0;font-size:0.78rem;color:#94a3b8">
            Choose a stock, enter how much virtual INR to practice with, review potential loss scenarios, then confirm.
          </p>
        </div>
        <div style="text-align:right">
          <div style="font-size:0.72rem;color:#94a3b8">Virtual Cash Available</div>
          <div style="font-size:1.05rem;font-weight:800;color:#34d399">${ov.portfolio ? fmtInr(ov.portfolio.cashInr) : "₹10,00,000.00"}</div>
        </div>
      </div>

      <div class="bp-trade-grid">
        <div style="display:flex;flex-direction:column;gap:10px">
          <div>
            <label style="font-size:0.75rem;color:#94a3b8;display:block;margin-bottom:4px">1. Choose Asset (NSE India)</label>
            <select id="bp-trade-symbol" class="bp-input">
              ${
                quotes.length > 0
                  ? quotes
                      .map(
                        (q) =>
                          `<option value="${esc(q.symbol)}" ${q.symbol === symbol ? "selected" : ""}>${esc(q.displayName || q.symbol)} (${esc(q.symbol)}) — ${fmtInr(q.priceInr ?? q.price)} [${esc(q.provenance || "DELAYED")}]</option>`,
                      )
                      .join("")
                  : `<option value="RELIANCE.NS">RELIANCE.NS (Loading market quote...)</option>`
              }
            </select>
          </div>

          <div>
            <label style="font-size:0.75rem;color:#94a3b8;display:block;margin-bottom:4px">2. Buy or Sell</label>
            <div class="bp-side-toggle">
              <button type="button" class="bp-side-btn ${side === "BUY" ? "active-buy" : ""}" data-bp-side="BUY">🟢 BUY (Go Long)</button>
              <button type="button" class="bp-side-btn ${side === "SELL" ? "active-sell" : ""}" data-bp-side="SELL">🔴 SELL</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <label style="font-size:0.75rem;color:#94a3b8">3. Practice Amount (₹ INR)
              <input id="bp-trade-amount" class="bp-input" type="number" min="500" step="500" value="${amountInr}" />
            </label>
            <label style="font-size:0.75rem;color:#94a3b8">4. Planned Stop-Loss Price (₹)
              <input id="bp-trade-stop" class="bp-input" type="number" min="1" step="0.5" value="${stopLoss || ""}" placeholder="Optional safety exit" />
            </label>
          </div>
        </div>

        <div class="bp-example-box" style="display:flex;flex-direction:column;justify-content:space-between;gap:8px">
          <div>
            <div style="font-weight:800;color:#ecfdf5;margin-bottom:6px">📋 Clear Risk &amp; Cost Preview</div>
            <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Current Quote (${esc(selected?.provenance || "DELAYED")}):</span><strong>${price > 0 ? fmtInr(price) : "Unavailable"}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Calculated Shares (Qty):</span><strong>${qty} share(s)</strong></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Estimated Order Value:</span><strong>${fmtInr(estOrderValue)}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:3px 0"><span>Indicative Statutory Charges:</span><strong>~${fmtInr(estCharges)}</strong></div>
            <hr style="border:0;border-top:1px solid rgba(52,211,153,0.22);margin:6px 0"/>
            <div style="font-size:0.73rem;color:#fde68a"><strong>What could I lose? (Practice awareness)</strong></div>
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:#fecaca"><span>If price moves -2%:</span><span>-${fmtInr(loss2Pct)}</span></div>
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:#fecaca"><span>If price moves -5%:</span><span>-${fmtInr(loss5Pct)}</span></div>
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;color:#fbbf24"><span>At your Stop-Loss (${fmtInr(stopLoss)}):</span><span>-${fmtInr(lossAtStop)}</span></div>
          </div>

          ${
            !reviewing
              ? `<button id="bp-trade-review-btn" class="bra-btn bra-btn-primary" type="button" style="justify-content:center" ${price <= 0 ? "disabled" : ""}>
                   Step 1: Review Practice Order →
                 </button>`
              : `<div style="padding:9px;border-radius:8px;background:rgba(4,16,20,0.92);border:1px solid #34d399">
                   <div style="font-size:0.76rem;color:#ecfdf5;margin-bottom:8px">
                     <strong>Confirm Paper Order:</strong> ${esc(side)} ${qty} × ${esc(symbol)} (~${fmtInr(estOrderValue)}) using <strong>VIRTUAL PAPER FUNDS</strong>.
                   </div>
                   <div style="display:flex;gap:8px">
                     <button id="bp-trade-confirm-btn" class="bra-btn bra-btn-primary" type="button" style="flex:1;justify-content:center">✓ Confirm Paper Order</button>
                     <button id="bp-trade-cancel-btn" class="bra-btn" type="button">Edit</button>
                   </div>
                 </div>`
          }
        </div>
      </div>
    </section>
  `;
}

export function bindBeginnerPaperEvents(state, api, toast, render, reload) {
  document.getElementById("bp-trade-symbol")?.addEventListener("change", (e) => {
    state.simpleTradeSymbol = e.target.value;
    state.simpleTradeStopLoss = undefined;
    state.simpleTradeReviewing = false;
    render();
  });
  document.querySelectorAll("[data-bp-side]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.simpleTradeSide = btn.getAttribute("data-bp-side") || "BUY";
      state.simpleTradeStopLoss = undefined;
      state.simpleTradeReviewing = false;
      render();
    });
  });
  document.getElementById("bp-trade-amount")?.addEventListener("change", (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val >= 100) {
      state.simpleTradeAmountInr = val;
      state.simpleTradeReviewing = false;
      render();
    }
  });
  document.getElementById("bp-trade-stop")?.addEventListener("change", (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val) && val > 0) state.simpleTradeStopLoss = val;
  });
  document.getElementById("bp-trade-review-btn")?.addEventListener("click", () => {
    state.simpleTradeReviewing = true;
    render();
  });
  document.getElementById("bp-trade-cancel-btn")?.addEventListener("click", () => {
    state.simpleTradeReviewing = false;
    render();
  });
  document.getElementById("bp-trade-confirm-btn")?.addEventListener("click", async () => {
    const ov = state.beginnerIndiaOverview || {};
    const quotes = ov.quotes || [];
    const symbol = state.simpleTradeSymbol || (quotes[0]?.symbol ?? "RELIANCE.NS");
    const selected = quotes.find((q) => q.symbol === symbol);
    const price = Number(selected?.priceInr ?? selected?.price ?? 0);
    const side = state.simpleTradeSide || "BUY";
    const amountInr = Number(state.simpleTradeAmountInr ?? 10000);
    const qty = price > 0 ? Math.max(1, Math.floor(amountInr / price)) : 1;

    const btn = document.getElementById("bp-trade-confirm-btn");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Placing Paper Order...";
    }

    const res = await api("/api/omniverse/india/orders", {
      method: "POST",
      body: JSON.stringify({
        symbol,
        side,
        quantity: qty,
        orderType: "MARKET",
        product: "CNC",
        clientOrderId: `bp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      }),
    });
    state.simpleTradeReviewing = false;
    if (!res.ok) {
      toast(res.error || "Paper order rejected by OMNI GUARD or market check.", "error");
      render();
      return;
    }
    toast(`Paper ${side} order executed for ${qty} × ${symbol} (Virtual INR only).`, "success");
    await reload();
  });
}

/* ==========================================================================
   4. ADMIN CONTROL — LIVE TRADING ACCESS (11-STEP MULTI-CHECK UNLOCK)
   ========================================================================== */

export async function loadAdminControlData(state, api) {
  if (!state.adminAuthenticated) {
    state.adminControl = { locked: true };
    return;
  }
  const [statusRes, checklistRes] = await Promise.all([
    api("/api/omniverse/trading-mode/status"),
    api("/api/omniverse/trading-mode/unlock-checklist"),
  ]);
  state.adminControl = {
    locked: !checklistRes.ok,
    status: statusRes.ok ? statusRes.data : null,
    checklist: checklistRes.ok ? checklistRes.data : null,
    lastResult: state.adminControl?.lastResult ?? null,
  };
}

export function renderAdminControlView(state) {
  const ac = state.adminControl || {};
  if (!state.adminAuthenticated || ac.locked) {
    return `
      <div class="bp-card" style="max-width:640px;margin:24px auto;text-align:center;padding:28px">
        <h2 style="margin:0 0 8px;color:#fecaca">🔒 Admin Control — Live Trading Access</h2>
        <p class="bp-card-body">Administrator login is required to view live trading safety checks, run broker/risk tests, or manage live access.</p>
        <button class="bra-btn bra-btn-primary" type="button" onclick="document.getElementById('auth-btn')?.click()">Sign In as Administrator</button>
      </div>
    `;
  }

  const cl = ac.checklist || {};
  const st = ac.status || {};
  const checks = cl.checks || [];
  const accessState = cl.accessState || st.accessState || "PAPER_TRADING";
  const auditLog = cl.auditLog || st.auditLog || [];

  return `
    <div class="bp-wrap">
      <section class="bp-hero" style="border-color:rgba(248,113,113,0.45)">
        <div>
          <span class="bp-badge danger">ADMINISTRATOR ONLY · LIVE TRADING ACCESS CONTROL</span>
          <h1 class="bp-hero-title" style="margin-top:8px">🔐 Live Money Trading Unlock &amp; Safety Controls</h1>
          <p class="bp-hero-sub">
            By default, <strong>PAPER_TRADING_ONLY=true</strong> and <strong>LIVE_TRADING_ENABLED=false</strong>.
            Live execution stays strictly locked unless ALL 11 backend security, broker, risk, and compliance checks pass.
            <strong>OMNI GUARD (E6) can never be disabled.</strong>
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="ac-lock-live-btn" class="bra-btn" type="button">🔒 Lock Live (Paper Mode)</button>
          <button id="ac-emergency-stop-btn" class="bra-btn bra-btn-danger" type="button">🛑 Emergency Stop (Kill Switch)</button>
        </div>
      </section>

      <!-- 3 CLEARLY DISTINGUISHABLE MODES -->
      <div class="bp-mode-strip">
        <div class="bp-mode-pill ${accessState === "PAPER_TRADING" ? "active" : ""}">
          <div style="font-weight:800;color:#6ee7b7">1. PAPER TRADING</div>
          <div style="font-size:0.75rem;color:#cbd5e1;margin-top:4px">Simulated virtual funds &amp; safe practice mode (Default).</div>
        </div>
        <div class="bp-mode-pill ${accessState === "LIVE_TRADING_LOCKED" ? "active locked" : ""}">
          <div style="font-weight:800;color:#fde68a">2. LIVE TRADING LOCKED</div>
          <div style="font-size:0.75rem;color:#cbd5e1;margin-top:4px">Real-money execution blocked until all 11 checks succeed.</div>
        </div>
        <div class="bp-mode-pill ${accessState === "LIVE_TRADING_AUTHORISED" ? "active live" : ""}">
          <div style="font-weight:800;color:#fca5a5">3. LIVE TRADING AUTHORISED</div>
          <div style="font-size:0.75rem;color:#cbd5e1;margin-top:4px">Permitted ONLY after verified broker, password, risk &amp; policy checks.</div>
        </div>
      </div>

      <!-- EXPLICIT FINANCIAL LOSS WARNING -->
      <div class="bra-panel bra-panel-danger" style="font-size:0.82rem;color:#fecaca;line-height:1.5">
        <strong>⚠ REAL-MONEY FINANCIAL LOSS WARNING:</strong>
        ${esc(cl.riskWarning || "Live trading uses real capital and can result in rapid financial loss. AI Boardroom agents only recommend ideas and NEVER execute live money orders automatically.")}
      </div>

      <div class="bp-trade-grid">
        <!-- LEFT: ALL 11 INDIVIDUAL REQUIREMENTS -->
        <section class="bp-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <h2 class="bp-card-title" style="font-size:0.95rem">11 Mandatory Live Trading Requirements (${cl.passedCount ?? 0}/${cl.totalCount ?? 11} Passed)</h2>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button id="ac-test-broker-btn" class="bra-btn" type="button">🔌 Run Broker Test</button>
              <button id="ac-test-risk-btn" class="bra-btn" type="button">🛡 Run OMNI GUARD Test</button>
            </div>
          </div>

          <div class="bp-check-list">
            ${checks
              .map(
                (c) => `
                <div class="bp-check-row ${c.passed ? "pass" : "fail"}">
                  <div>
                    <div style="font-size:0.8rem;font-weight:700;color:#ecfdf5">${esc(c.label)}</div>
                    <div style="font-size:0.73rem;color:#94a3b8;margin-top:2px">${esc(c.detail)}</div>
                  </div>
                  <span class="bp-badge ${c.passed ? "" : "danger"}">${c.passed ? "PASS" : "LOCKED"}</span>
                </div>`,
              )
              .join("")}
          </div>
        </section>

        <!-- RIGHT: MULTI-STEP AUTHENTICATED UNLOCK FORM + AUDIT TRAIL -->
        <div style="display:flex;flex-direction:column;gap:12px">
          <section class="bra-panel bra-panel-danger">
            <h3 style="margin:0 0 8px;color:#fef2f2;font-size:0.94rem">Multi-Step Admin Live Unlock Verification</h3>
            <form id="ac-unlock-form" style="display:flex;flex-direction:column;gap:10px">
              <label style="font-size:0.76rem;color:#fecaca">
                Re-enter Administrator Password (Server scrypt verified)
                <input id="ac-admin-password" class="bp-input" type="password" autocomplete="off" placeholder="Enter ADMIN_PASSWORD" required style="margin-top:4px" />
              </label>

              <label style="display:flex;gap:8px;align-items:flex-start;font-size:0.76rem;color:#e2e8f0;cursor:pointer">
                <input id="ac-confirm-loss" type="checkbox" />
                <span>I explicitly understand that Live Money Trading involves real capital and can cause financial loss.</span>
              </label>
              <label style="display:flex;gap:8px;align-items:flex-start;font-size:0.76rem;color:#e2e8f0;cursor:pointer">
                <input id="ac-confirm-ownership" type="checkbox" />
                <span>I confirm broker account ownership, valid non-expired authorization, and trading permissions.</span>
              </label>
              <label style="display:flex;gap:8px;align-items:flex-start;font-size:0.76rem;color:#e2e8f0;cursor:pointer">
                <input id="ac-confirm-compliance" type="checkbox" />
                <span>I confirm regulatory compliance and accept that OMNI GUARD remains mandatory and cannot be disabled.</span>
              </label>

              ${
                ac.lastResult
                  ? `<div style="padding:9px;border-radius:8px;font-size:0.75rem;background:rgba(0,0,0,0.45);border:1px solid ${
                      ac.lastResult.ok ? "#34d399" : "#f87171"
                    };color:${ac.lastResult.ok ? "#a7f3d0" : "#fecaca"}">
                      <strong>${ac.lastResult.ok ? "AUTHORISED:" : "BLOCKED:"}</strong> ${esc(ac.lastResult.message)}
                     </div>`
                  : ""
              }

              <button id="ac-unlock-submit-btn" class="bra-btn bra-btn-danger" type="submit" style="justify-content:center;padding:10px">
                🔐 Verify All 11 Checks &amp; Request Live Unlock
              </button>
            </form>
          </section>

          <section class="bp-card">
            <h3 class="bp-card-title">📜 Immutable Live-Access Audit Trail</h3>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto">
              ${
                auditLog.length > 0
                  ? auditLog
                      .slice(0, 15)
                      .map(
                        (a) => `
                        <div style="padding:7px 9px;border-radius:7px;background:rgba(4,14,18,0.8);border-left:2px solid ${
                          a.allowed ? "#34d399" : "#f87171"
                        };font-size:0.72rem">
                          <div style="display:flex;justify-content:space-between;color:#ecfdf5">
                            <strong>${esc(a.action)}</strong>
                            <span style="color:#64748b;font-family:'JetBrains Mono',monospace">${new Date(a.timestamp).toLocaleTimeString("en-IN", { hour12: false })}</span>
                          </div>
                          <div style="color:#94a3b8;margin-top:2px">${esc(a.reason)}</div>
                        </div>`,
                      )
                      .join("")
                  : `<div style="font-size:0.76rem;color:#94a3b8">No live-access events logged yet. Every test, denial, and lock action is recorded permanently.</div>`
              }
            </div>
          </section>
        </div>
      </div>
    </div>
  `;
}

export function bindAdminControlEvents(state, api, toast, reload) {
  document.getElementById("ac-test-broker-btn")?.addEventListener("click", async () => {
    const res = await api("/api/omniverse/trading-mode/test-broker", { method: "POST", body: JSON.stringify({}) });
    const msg = res.data?.test?.message || res.error || "Broker test completed.";
    toast(msg, res.data?.test?.passed ? "success" : "warning");
    await reload();
  });

  document.getElementById("ac-test-risk-btn")?.addEventListener("click", async () => {
    const res = await api("/api/omniverse/trading-mode/test-risk", { method: "POST", body: JSON.stringify({}) });
    const msg = res.data?.test?.message || res.error || "OMNI GUARD test completed.";
    toast(msg, res.data?.test?.passed ? "success" : "error");
    await reload();
  });

  document.getElementById("ac-lock-live-btn")?.addEventListener("click", async () => {
    const res = await api("/api/omniverse/trading-mode/lock-live", {
      method: "POST",
      body: JSON.stringify({ reason: "Locked by Administrator from Admin Control" }),
    });
    if (res.ok) {
      state.adminControl.lastResult = { ok: true, message: res.data.message };
      toast(res.data.message, "info");
      await reload();
    }
  });

  document.getElementById("ac-emergency-stop-btn")?.addEventListener("click", async () => {
    const res = await api("/api/omniverse/trading-mode/emergency-stop", {
      method: "POST",
      body: JSON.stringify({ reason: "Emergency Stop triggered from Admin Control" }),
    });
    if (res.ok) {
      state.adminControl.lastResult = { ok: false, message: res.data.message };
      toast(res.data.message, "warning");
      await reload();
    }
  });

  document.getElementById("ac-unlock-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const adminPassword = document.getElementById("ac-admin-password")?.value || "";
    const confirmRealMoneyLossRisk = Boolean(document.getElementById("ac-confirm-loss")?.checked);
    const confirmAccountOwnership = Boolean(document.getElementById("ac-confirm-ownership")?.checked);
    const confirmRegulatoryCompliance = Boolean(document.getElementById("ac-confirm-compliance")?.checked);

    const res = await api("/api/omniverse/trading-mode/unlock-live", {
      method: "POST",
      body: JSON.stringify({
        adminPassword,
        confirmRealMoneyLossRisk,
        confirmAccountOwnership,
        confirmRegulatoryCompliance,
      }),
    });

    const msg = res.data?.message || res.error || "Live trading unlock denied.";
    state.adminControl = state.adminControl || {};
    state.adminControl.lastResult = { ok: Boolean(res.ok && res.data?.ok), message: msg };
    toast(msg, res.ok && res.data?.ok ? "success" : "warning");
    await reload();
  });
}
