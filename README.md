# QuantRisk MCP — Zero-Dependency Financial & Risk Math MCP Server

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-ethansawyerpgh-collab-quant-risk-mcp-b64e03c1/badge.svg)](https://www.tensorblock.co/mcp/servers/github-ethansawyerpgh-collab-quant-risk-mcp-b64e03c1)

A pure ESM Node.js **Model Context Protocol (MCP)** JSON-RPC 2.0 stdio server delivering 5 deterministic institutional finance & quantitative risk tools with zero external runtime dependencies.

- **Live Browser Playground:** https://ethansawyerpgh-collab.github.io/quant-risk-mcp/
- **Companion 55-Page Finance & Engineering Tool Hub:** https://ethansawyerpgh-collab.github.io/sawyer-digital-tools/
- **License:** MIT

## Tools Included (5)
1. `black_scholes_greeks` — European call/put fair value + exact Delta, Gamma, Theta, Vega, Rho
2. `dcf_wacc_valuation` — CAPM Cost of Equity, blended WACC, 5-year FCF schedule, terminal value & implied share price
3. `kelly_drawdown_ruin` — Fee-adjusted R-expectancy, Full/Half Kelly position sizing, and 50% drawdown ruin probability
4. `parametric_var_shock` — Stressed 95% and 99% parametric Value-at-Risk and recommended cash reserve buffer
5. `saas_rule_of_40_valuation` — B2B SaaS Rule of 40 score and EV/ARR valuation multiple band

## Quick Start (Claude Desktop / Cursor / Antigravity)
```json
{
  "mcpServers": {
    "quant-risk": {
      "command": "node",
      "args": ["/path/to/quant-risk-mcp/src/server.mjs"]
    }
  }
}
```
Docker is also supported out of the box via the included `Dockerfile` and `glama.json`.

## Ready-to-Install Agent Skill & Companion Kits
- **Agensi Agent Skill (Claude Code / Cursor / Codex):** https://www.agensi.io/skills/quantrisk-options-dcf-kelly-engine
- **Direct Polar.sh Downloadable Bundles (MCP Server, DCF Excel Model & Python Walk-Forward Risk Kit):** https://ethansawyerpgh-collab.github.io/sawyer-digital-tools/
