#!/usr/bin/env node
// claude-stoic statusline renderer.
// Invoked by Claude Code on every status-line tick.
//
// Quote is cached per Claude Code session so it stays stable across renders
// within a session (e.g. when toggling permission modes with Shift+Tab).
// New session → new quote. Cache key = session_id from stdin JSON.

import { readFileSync, writeFileSync, existsSync, mkdirSync, fstatSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { stdout } from "node:process";

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = join(tmpdir(), "claude-stoic-cache");

function parseArgs(argv) {
  const out = { source: null, label: null, icon: null, noPrefix: false, plain: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--source") out.source = argv[++i];
    else if (a === "--label") out.label = argv[++i];
    else if (a === "--icon") out.icon = argv[++i];
    else if (a === "--no-prefix") out.noPrefix = true;
    else if (a === "--plain") out.plain = true;
  }
  return out;
}

function loadQuotes() {
  return JSON.parse(readFileSync(join(HERE, "quotes.json"), "utf8"));
}

function pickQuote(all, sourceCsv) {
  let pool;
  if (sourceCsv) {
    const keys = sourceCsv.split(",").map((s) => s.trim()).filter(Boolean);
    pool = [];
    for (const k of keys) if (all[k]) pool.push(...all[k]);
  } else {
    pool = Object.values(all).flat();
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function format(q) {
  return q.source ? `${q.text} — ${q.author} (${q.source})` : `${q.text} — ${q.author}`;
}

function readSessionId() {
  // Claude Code pipes JSON to stdin (session_id, model, workspace, ...).
  // Skip when stdin is a TTY (manual invocation) — readFileSync(0) would block.
  try {
    const stat = fstatSync(0);
    if (stat.isFIFO() || stat.isFile() || (stat.isCharacterDevice() && !process.stdin.isTTY)) {
      // not TTY, safe to read
    } else if (process.stdin.isTTY) {
      return null;
    }
    const raw = readFileSync(0, "utf8");
    if (!raw) return null;
    const data = JSON.parse(raw);
    const sid = data?.session_id;
    if (typeof sid !== "string") return null;
    // Sanitize — only allow safe filename chars.
    return sid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128) || null;
  } catch {
    return null;
  }
}

function getOrPickQuote(all, sourceCsv, sessionId) {
  if (!sessionId) {
    return pickQuote(all, sourceCsv);
  }
  // Cache key includes sourceCsv so changing --source picks a new quote.
  const keyTail = (sourceCsv || "all").replace(/[^a-zA-Z0-9_-]/g, "_");
  const cachePath = join(CACHE_DIR, `${sessionId}__${keyTail}.json`);
  if (existsSync(cachePath)) {
    try {
      return JSON.parse(readFileSync(cachePath, "utf8"));
    } catch {
      // Corrupt cache — fall through to re-pick.
    }
  }
  const q = pickQuote(all, sourceCsv);
  if (q) {
    try {
      mkdirSync(CACHE_DIR, { recursive: true });
      writeFileSync(cachePath, JSON.stringify(q), "utf8");
    } catch {
      // Cache failures are non-fatal.
    }
  }
  return q;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  let all;
  try {
    all = loadQuotes();
  } catch {
    return;
  }
  const sessionId = readSessionId();
  const q = getOrPickQuote(all, args.source, sessionId);
  if (!q) return;
  const text = format(q);
  if (args.noPrefix) {
    if (args.plain) {
      stdout.write(text);
    } else {
      stdout.write(`\x1b[2;3m${text}\x1b[0m`);
    }
    return;
  }
  const prefixRaw = args.icon ?? `[${args.label ?? "STOIC"}]`;
  if (args.plain) {
    stdout.write(`${prefixRaw} ${text}`);
  } else {
    // 38;5;172 = orange (match caveman), 2 = dim, 3 = italic
    stdout.write(`\x1b[38;5;172m${prefixRaw}\x1b[0m \x1b[2;3m${text}\x1b[0m`);
  }
}

main();
