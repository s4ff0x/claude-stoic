#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { stdin, stdout } from "node:process";
import {
  intro,
  outro,
  select,
  confirm,
  cancel,
  isCancel,
  note,
  log
} from "@clack/prompts";
import { quotes, formatQuote } from "../src/quotes.js";

const PKG = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);

const HELP = `claude-stoic v${PKG.version}
Populate Claude Code spinner verbs with Stoic philosophy quotes.

Usage:
  npx claude-stoic [flags]

Flags:
  --global              Write to ~/.claude/settings.json (default)
  --project             Write to ./.claude/settings.json
  --source <csv>        Comma-separated source keys (default: all)
  --mode <replace|append>  Merge strategy when verbs already exist
  --remove              Delete spinnerVerbs from settings and exit
  --dry-run             Print would-write JSON, no file changes
  --list                List available sources and counts, exit
  --yes, -y             Skip all prompts
  --help, -h            Show this help
  --version, -v         Show version

Available sources: ${Object.keys(quotes).join(", ")}

Examples:
  npx claude-stoic
  npx claude-stoic --project --source aurelius,seneca
  npx claude-stoic --mode replace --yes
  npx claude-stoic --remove --global
`;

function parseArgs(argv) {
  const args = {
    global: false,
    project: false,
    source: null,
    mode: null,
    remove: false,
    dryRun: false,
    list: false,
    yes: false,
    help: false,
    version: false
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "--global": args.global = true; break;
      case "--project": args.project = true; break;
      case "--source": args.source = argv[++i]; break;
      case "--mode": args.mode = argv[++i]; break;
      case "--remove": args.remove = true; break;
      case "--dry-run": args.dryRun = true; break;
      case "--list": args.list = true; break;
      case "--yes":
      case "-y": args.yes = true; break;
      case "--help":
      case "-h": args.help = true; break;
      case "--version":
      case "-v": args.version = true; break;
      default:
        die(`Unknown argument: ${a}\n\n${HELP}`);
    }
  }
  return args;
}

function die(msg, code = 1) {
  stdout.write(`${msg}\n`);
  process.exit(code);
}

function bail(msg) {
  cancel(msg);
  process.exit(1);
}

function resolveSettingsPath(scope) {
  if (scope === "global") return join(homedir(), ".claude", "settings.json");
  return resolve(process.cwd(), ".claude", "settings.json");
}

function readSettings(path) {
  if (!existsSync(path)) return {};
  const raw = readFileSync(path, "utf8");
  if (/^\s*\/\//m.test(raw) || /\/\*[\s\S]*?\*\//.test(raw)) {
    die(
      `Settings file contains comments: ${path}\n` +
      `claude-stoic requires plain JSON. Remove comments and retry.`
    );
  }
  try {
    return JSON.parse(raw);
  } catch (e) {
    die(`Failed to parse ${path}: ${e.message}`);
  }
}

function writeSettings(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function collectQuotes(sourceCsv) {
  const validKeys = Object.keys(quotes);
  let keys = validKeys;
  if (sourceCsv) {
    keys = sourceCsv.split(",").map((s) => s.trim()).filter(Boolean);
    const bad = keys.filter((k) => !validKeys.includes(k));
    if (bad.length) {
      die(
        `Unknown source key(s): ${bad.join(", ")}\n` +
        `Valid keys: ${validKeys.join(", ")}`
      );
    }
  }
  const merged = [];
  const seen = new Set();
  for (const k of keys) {
    for (const q of quotes[k]) {
      const formatted = formatQuote(q);
      if (!seen.has(formatted)) {
        seen.add(formatted);
        merged.push(formatted);
      }
    }
  }
  if (merged.length === 0) die("No quotes collected from given sources.");
  return merged;
}

function isTTY() {
  return stdin.isTTY && stdout.isTTY;
}

function handleCancel(value, msg = "Aborted.") {
  if (isCancel(value)) bail(msg);
  return value;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) return die(HELP, 0);
  if (args.version) return die(PKG.version, 0);
  if (args.list) {
    stdout.write("Available sources:\n");
    for (const [k, v] of Object.entries(quotes)) {
      stdout.write(`  ${k}: ${v.length}\n`);
    }
    return;
  }

  if (args.global && args.project) die("Pass only one of --global / --project.");
  if (args.mode && !["replace", "append"].includes(args.mode)) {
    die(`--mode must be "replace" or "append", got: ${args.mode}`);
  }

  const interactive = isTTY() && !args.yes;
  if (interactive) intro(`claude-stoic v${PKG.version}`);

  let scope;
  if (args.global) scope = "global";
  else if (args.project) scope = "project";
  else if (!interactive) scope = "global";
  else {
    scope = handleCancel(
      await select({
        message: "Where should verbs be written?",
        options: [
          { value: "global", label: "Global", hint: "~/.claude/settings.json" },
          { value: "project", label: "Project", hint: "./.claude/settings.json" }
        ],
        initialValue: "global"
      })
    );
  }

  const path = resolveSettingsPath(scope);
  const settings = readSettings(path);

  if (args.remove) {
    if (!settings.spinnerVerbs) {
      if (interactive) outro(`No spinnerVerbs key in ${path}. Nothing to remove.`);
      else stdout.write(`No spinnerVerbs key in ${path}. Nothing to remove.\n`);
      return;
    }
    if (interactive) {
      const ok = handleCancel(
        await confirm({
          message: `Remove spinnerVerbs from ${path}?`,
          initialValue: false
        })
      );
      if (!ok) bail("Aborted.");
    }
    delete settings.spinnerVerbs;
    if (args.dryRun) {
      note(JSON.stringify(settings, null, 2), "[dry-run] Would write");
      if (interactive) outro("Dry-run complete.");
      return;
    }
    writeSettings(path, settings);
    const msg = `Removed spinnerVerbs from ${path}`;
    if (interactive) outro(msg); else stdout.write(msg + "\n");
    return;
  }

  const newQuotes = collectQuotes(args.source);
  const existing = settings.spinnerVerbs?.verbs ?? [];
  const hasExisting = Array.isArray(existing) && existing.length > 0;

  let mode = args.mode;
  if (!mode) {
    if (!hasExisting || args.yes) {
      mode = "append";
    } else if (interactive) {
      mode = handleCancel(
        await select({
          message: `spinnerVerbs already has ${existing.length} verbs. How to merge?`,
          options: [
            { value: "append", label: "Append", hint: "keep existing, add new ones" },
            { value: "replace", label: "Replace", hint: `overwrite all ${existing.length} existing` }
          ],
          initialValue: "append"
        })
      );
    } else {
      die("No TTY and no --mode flag. Pass --mode replace|append.");
    }
  }

  let finalVerbs;
  if (mode === "replace") {
    finalVerbs = newQuotes;
  } else {
    const seen = new Set(existing);
    finalVerbs = [...existing];
    for (const q of newQuotes) {
      if (!seen.has(q)) {
        seen.add(q);
        finalVerbs.push(q);
      }
    }
  }

  settings.spinnerVerbs = { mode: "replace", verbs: finalVerbs };

  if (args.dryRun) {
    if (interactive) {
      note(`Would write to ${path}\n${finalVerbs.length} verbs (mode: ${mode})`, "[dry-run]");
      outro("Dry-run complete.");
    } else {
      stdout.write(`[dry-run] Would write to ${path}:\n`);
      stdout.write(`${JSON.stringify(settings, null, 2)}\n`);
    }
    return;
  }

  writeSettings(path, settings);
  const msg = `Wrote ${finalVerbs.length} verbs to ${path} (mode: ${mode})`;
  if (interactive) outro(msg); else stdout.write(msg + "\n");
}

main().catch((e) => die(`Error: ${e.message}`));
