/**
 * QuantRisk MCP — Zero-Dependency Financial & Quantitative Math Engine (`src/quant-core.mjs`)
 * Implements exact Black-Scholes Greeks, 5-year DCF/WACC valuation, Kelly & drawdown risk-of-ruin,
 * parametric VaR volatility shock, and SaaS Rule of 40 exit multiples over MCP JSON-RPC 2.0.
 */

export const MCP_PROTOCOL_VERSION = '2025-03-26';

function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}
function normCdf(x) { return 0.5 * (1 + erf(x / Math.SQRT2)); }
function normPdf(x) { return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI); }

export function calcBlackScholes({ spot = 100, strike = 100, years = 0.5, rate = 0.045, vol = 0.25, optionType = 'call' } = {}) {
  const S = Math.max(1e-6, Number(spot));
  const K = Math.max(1e-6, Number(strike));
  const T = Math.max(1e-6, Number(years));
  const r = Number(rate);
  const sigma = Math.max(1e-6, Number(vol));
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const isPut = String(optionType).toLowerCase() === 'put';
  const disc = Math.exp(-r * T);

  const price = isPut ? (K * disc * normCdf(-d2) - S * normCdf(-d1)) : (S * normCdf(d1) - K * disc * normCdf(d2));
  const delta = isPut ? normCdf(d1) - 1 : normCdf(d1);
  const gamma = normPdf(d1) / (S * sigma * sqrtT);
  const vega = (S * normPdf(d1) * sqrtT) / 100;
  const theta = isPut
    ? (-(S * normPdf(d1) * sigma) / (2 * sqrtT) + r * K * disc * normCdf(-d2)) / 365
    : (-(S * normPdf(d1) * sigma) / (2 * sqrtT) - r * K * disc * normCdf(d2)) / 365;
  const rho = (isPut ? -K * T * disc * normCdf(-d2) : K * T * disc * normCdf(d2)) / 100;

  return {
    optionType: isPut ? 'put' : 'call',
    price: +price.toFixed(4),
    delta: +delta.toFixed(4),
    gamma: +gamma.toFixed(6),
    thetaPerDay: +theta.toFixed(4),
    vegaPer1PctVol: +vega.toFixed(4),
    rhoPer1PctRate: +rho.toFixed(4),
  };
}

export function calcDcfWacc({
  fcfYear0 = 100,
  growthPct = 12,
  terminalGrowthPct = 2.5,
  riskFreePct = 4.2,
  beta = 1.15,
  erpPct = 5.2,
  debtCostPct = 5.8,
  taxRatePct = 21,
  debtWeightPct = 25,
  netDebt = 250,
  shares = 50,
} = {}) {
  const ke = (Number(riskFreePct) + Number(beta) * Number(erpPct)) / 100;
  const kdAfterTax = (Number(debtCostPct) / 100) * (1 - Number(taxRatePct) / 100);
  const wd = Math.max(0, Math.min(1, Number(debtWeightPct) / 100));
  const wacc = (1 - wd) * ke + wd * kdAfterTax;
  const g = Number(growthPct) / 100;
  const tg = Number(terminalGrowthPct) / 100;
  if (wacc <= tg + 0.002) throw new Error('WACC must exceed terminal growth rate by at least 0.2%.');

  let pvFcf = 0;
  let fcf = Number(fcfYear0);
  const schedule = [];
  for (let yr = 1; yr <= 5; yr += 1) {
    fcf *= (1 + g);
    const pv = fcf / Math.pow(1 + wacc, yr);
    pvFcf += pv;
    schedule.push({ year: yr, fcf: +fcf.toFixed(2), pv: +pv.toFixed(2) });
  }
  const terminalValue = (fcf * (1 + tg)) / (wacc - tg);
  const pvTerminal = terminalValue / Math.pow(1 + wacc, 5);
  const enterpriseValue = pvFcf + pvTerminal;
  const equityValue = enterpriseValue - Number(netDebt);
  const impliedSharePrice = equityValue / Math.max(1e-6, Number(shares));

  return {
    costOfEquityPct: +(ke * 100).toFixed(2),
    waccPct: +(wacc * 100).toFixed(2),
    pvExplicitFcf: +pvFcf.toFixed(2),
    pvTerminalValue: +pvTerminal.toFixed(2),
    enterpriseValue: +enterpriseValue.toFixed(2),
    equityValue: +equityValue.toFixed(2),
    impliedSharePrice: +impliedSharePrice.toFixed(2),
    schedule,
  };
}

export function calcKellyRuin({ winRatePct = 55, avgWinR = 1.6, avgLossR = 1.0, feeDragR = 0.05, riskPerTradePct = 2.0 } = {}) {
  const p = Math.max(0.01, Math.min(0.99, Number(winRatePct) / 100));
  const q = 1 - p;
  const b = Math.max(0.05, (Number(avgWinR) - Number(feeDragR)) / Math.max(0.05, Number(avgLossR) + Number(feeDragR)));
  const expectancyR = p * (Number(avgWinR) - Number(feeDragR)) - q * (Number(avgLossR) + Number(feeDragR));
  const fullKellyPct = Math.max(0, ((p * b - q) / b) * 100);
  const halfKellyPct = fullKellyPct / 2;
  const edge = p - q / b;
  const unitsToRuin = Math.max(1, Math.round(50 / Math.max(0.2, Number(riskPerTradePct)))); // 50% drawdown ruin boundary
  const ruinProbPct = edge <= 0 ? 100 : +(Math.pow(Math.max(0, (1 - edge) / (1 + edge)), unitsToRuin) * 100).toFixed(3);
  return {
    expectancyR: +expectancyR.toFixed(4),
    fullKellyPct: +fullKellyPct.toFixed(2),
    halfKellyPct: +halfKellyPct.toFixed(2),
    drawdown50RuinProbPct: Math.min(100, ruinProbPct),
    positiveEdge: expectancyR > 0,
  };
}

export function calcParametricVar({ portfolioUsd = 50000, dailyVolPct = 2.1, shockMultiplier = 1.8, horizonDays = 1 } = {}) {
  const vol = (Math.max(0.01, Number(dailyVolPct)) / 100) * Math.max(1, Number(shockMultiplier)) * Math.sqrt(Math.max(1, Number(horizonDays)));
  const var95Pct = +(vol * 1.6449 * 100).toFixed(2);
  const var99Pct = +(vol * 2.3263 * 100).toFixed(2);
  return {
    shockedPeriodVolPct: +(vol * 100).toFixed(2),
    var95Pct,
    var95Usd: +((Number(portfolioUsd) * var95Pct) / 100).toFixed(2),
    var99Pct,
    var99Usd: +((Number(portfolioUsd) * var99Pct) / 100).toFixed(2),
    recommendedCashBufferPct: Math.min(65, Math.max(10, +(var99Pct * 2.0).toFixed(1))),
  };
}

export function calcSaasValuation({ arrMillions = 4.5, yoyGrowthPct = 42, fcfMarginPct = 8, grossMarginPct = 78, ndrPct = 112 } = {}) {
  const r40 = Number(yoyGrowthPct) + Number(fcfMarginPct);
  const mult = Math.max(1.2, Math.min(18, 2.2 + Math.max(0, r40) * 0.085 + (Number(grossMarginPct) - 70) * 0.05 + (Number(ndrPct) - 100) * 0.045));
  const ev = Number(arrMillions) * mult;
  return {
    ruleOf40Pct: +r40.toFixed(1),
    impliedEvArrMultiple: +mult.toFixed(2),
    midpointEvMillions: +ev.toFixed(2),
    evRangeLowMillions: +(ev * 0.85).toFixed(2),
    evRangeHighMillions: +(ev * 1.15).toFixed(2),
  };
}

export const TOOLS = [
  { name: 'black_scholes_greeks', description: 'Compute exact European Black-Scholes option fair value and Delta, Gamma, Theta, Vega, Rho.', inputSchema: { type: 'object', properties: { spot: { type: 'number' }, strike: { type: 'number' }, years: { type: 'number' }, rate: { type: 'number' }, vol: { type: 'number' }, optionType: { type: 'string' } } } },
  { name: 'dcf_wacc_valuation', description: 'Run a deterministic 5-year DCF and CAPM/WACC valuation with implied per-share price.', inputSchema: { type: 'object', properties: { fcfYear0: { type: 'number' }, growthPct: { type: 'number' }, terminalGrowthPct: { type: 'number' }, riskFreePct: { type: 'number' }, beta: { type: 'number' }, erpPct: { type: 'number' }, netDebt: { type: 'number' }, shares: { type: 'number' } } } },
  { name: 'kelly_drawdown_ruin', description: 'Calculate fee-adjusted expectancy, Full/Half Kelly fraction, and 50% drawdown risk-of-ruin.', inputSchema: { type: 'object', properties: { winRatePct: { type: 'number' }, avgWinR: { type: 'number' }, avgLossR: { type: 'number' }, feeDragR: { type: 'number' }, riskPerTradePct: { type: 'number' } } } },
  { name: 'parametric_var_shock', description: 'Compute stressed 95% and 99% parametric Value-at-Risk and recommended cash buffer.', inputSchema: { type: 'object', properties: { portfolioUsd: { type: 'number' }, dailyVolPct: { type: 'number' }, shockMultiplier: { type: 'number' }, horizonDays: { type: 'number' } } } },
  { name: 'saas_rule_of_40_valuation', description: 'Estimate B2B SaaS Rule of 40 score and EV/ARR enterprise valuation band.', inputSchema: { type: 'object', properties: { arrMillions: { type: 'number' }, yoyGrowthPct: { type: 'number' }, fcfMarginPct: { type: 'number' }, grossMarginPct: { type: 'number' }, ndrPct: { type: 'number' } } } },
];

export function handleMcpJsonRpc(req = {}) {
  const id = req.id ?? null;
  if (req.method === 'initialize') {
    return { jsonrpc: '2.0', id, result: { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'quant-risk-mcp', version: '1.0.0' } } };
  }
  if (req.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (req.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  if (req.method === 'tools/call') {
    const name = req.params?.name;
    const args = req.params?.arguments || {};
    try {
      let out;
      if (name === 'black_scholes_greeks') out = calcBlackScholes(args);
      else if (name === 'dcf_wacc_valuation') out = calcDcfWacc(args);
      else if (name === 'kelly_drawdown_ruin') out = calcKellyRuin(args);
      else if (name === 'parametric_var_shock') out = calcParametricVar(args);
      else if (name === 'saas_rule_of_40_valuation') out = calcSaasValuation(args);
      else return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } };
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out } };
    } catch (err) {
      return { jsonrpc: '2.0', id, error: { code: -32602, message: err?.message || String(err) } };
    }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${req.method}` } };
}
