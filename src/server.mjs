#!/usr/bin/env node
import readline from 'node:readline';
import { handleMcpJsonRpc } from './quant-core.mjs';

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const s = String(line || '').trim();
  if (!s) return;
  try {
    const res = handleMcpJsonRpc(JSON.parse(s));
    process.stdout.write(JSON.stringify(res) + '\n');
  } catch (err) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: String(err?.message || err) } }) + '\n');
  }
});
