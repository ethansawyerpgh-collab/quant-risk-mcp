import test from 'node:test';
import assert from 'node:assert/strict';
import { handleMcpJsonRpc, calcBlackScholes, calcDcfWacc, calcKellyRuin, calcParametricVar, calcSaasValuation } from '../src/quant-core.mjs';

test('Black-Scholes ATM call & put obey put-call parity', () => {
  const c = calcBlackScholes({ spot: 100, strike: 100, years: 1, rate: 0.05, vol: 0.2, optionType: 'call' });
  const p = calcBlackScholes({ spot: 100, strike: 100, years: 1, rate: 0.05, vol: 0.2, optionType: 'put' });
  const lhs = c.price - p.price;
  const rhs = 100 - 100 * Math.exp(-0.05);
  assert.ok(Math.abs(lhs - rhs) < 0.01);
});

test('DCF WACC valuation computes deterministic share price', () => {
  const out = calcDcfWacc({ fcfYear0: 100, growthPct: 12, terminalGrowthPct: 2.5, netDebt: 250, shares: 50 });
  assert.ok(out.waccPct > 7 && out.waccPct < 12);
  assert.ok(out.impliedSharePrice > 30);
});

test('Kelly ruin & VaR shock return bounded risk outputs', () => {
  const k = calcKellyRuin({ winRatePct: 58, avgWinR: 1.5, avgLossR: 1.0, feeDragR: 0.04, riskPerTradePct: 2 });
  assert.equal(k.positiveEdge, true);
  assert.ok(k.halfKellyPct > 0);
  const v = calcParametricVar({ portfolioUsd: 50000, dailyVolPct: 2.0, shockMultiplier: 2.0, horizonDays: 1 });
  assert.ok(v.var99Usd > v.var95Usd);
});

test('MCP JSON-RPC initialize, tools/list, and tools/call succeed', () => {
  const init = handleMcpJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(init.result.serverInfo.name, 'quant-risk-mcp');
  const list = handleMcpJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools.length, 5);
  const call = handleMcpJsonRpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'saas_rule_of_40_valuation', arguments: { arrMillions: 5, yoyGrowthPct: 45, fcfMarginPct: 10 } } });
  assert.equal(call.result.structuredContent.ruleOf40Pct, 55);
});
