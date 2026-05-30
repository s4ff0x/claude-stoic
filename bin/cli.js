#!/usr/bin/env node
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
  rmSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { stdin, stdout } from "node:process";
import {
  intro,
  outro,
  select,
  confirm,
  cancel,
  isCancel,
  note,
  text,
} from "@clack/prompts";
import { quotes } from "../src/quotes.js";

const PKG = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);

const HELP = `claude-stoic v${PKG.version}
Render Stoic philosophy quotes in the Claude Code status line.

Usage:
  npx claude-stoic [flags]

Flags:
  --global              Install into ~/.claude/ (default)
  --project             Install into ./.claude/
  --source <csv>        Comma-separated source keys (default: all)
  --label <text>        Bracketed text prefix (default: STOIC → "[STOIC]")
  --icon <text>         Raw prefix, no brackets (e.g. emoji 🏛️). Overrides --label
  --no-prefix           No prefix at all — quote only (default)
  --remove              Remove statusLine + installed files and exit
  --dry-run             Show what would change, no file writes
  --list                List available sources and counts, exit
  --yes, -y             Skip all prompts
  --help, -h            Show this help
  --version, -v         Show version

Available sources: ${Object.keys(quotes).join(", ")}

Examples:
  npx claude-stoic
  npx claude-stoic --project --source aurelius,seneca
  npx claude-stoic --yes
  npx claude-stoic --remove --global
`;

const INSTALL_DIRNAME = "claude-stoic";
const STATUSLINE_FILENAME = "statusline.js";
const QUOTES_FILENAME = "quotes.json";

const ICON_CHOICES = [
  { value: "🏛️", label: "🏛️  Temple" },
  { value: "📜", label: "📜  Scroll" },
  { value: "☯️", label: "☯️  Yin-yang" },
  { value: "🪨", label: "🪨  Stone" },
  { value: "🦉", label: "🦉  Owl" },
  { value: "⚖️", label: "⚖️  Scales" },
  { value: "💪", label: "💪  Strength" },
  { value: "🧠", label: "🧠  Mind" },
  { value: "✏️", label: "✏️   Pencil" },
];

function parseArgs(argv) {
  const args = {
    global: false,
    project: false,
    source: null,
    label: null,
    icon: null,
    noPrefix: false,
    remove: false,
    dryRun: false,
    list: false,
    yes: false,
    help: false,
    version: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case "--global": args.global = true; break;
      case "--project": args.project = true; break;
      case "--source": args.source = argv[++i]; break;
      case "--label": args.label = argv[++i]; break;
      case "--icon": args.icon = argv[++i]; break;
      case "--no-prefix": args.noPrefix = true; break;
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

function claudeDir(scope) {
  return scope === "global"
    ? join(homedir(), ".claude")
    : resolve(process.cwd(), ".claude");
}

function settingsPath(scope) {
  return join(claudeDir(scope), "settings.json");
}

function installDir(scope) {
  return join(claudeDir(scope), INSTALL_DIRNAME);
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

function validateSources(sourceCsv) {
  if (!sourceCsv) return null;
  const validKeys = Object.keys(quotes);
  const keys = sourceCsv.split(",").map((s) => s.trim()).filter(Boolean);
  const bad = keys.filter((k) => !validKeys.includes(k));
  if (bad.length) {
    die(
      `Unknown source key(s): ${bad.join(", ")}\n` +
        `Valid keys: ${validKeys.join(", ")}`
    );
  }
  return keys.join(",");
}

function buildCommand(scriptPath, sourceCsv, label, icon, noPrefix) {
  const parts = [`node "${scriptPath}"`];
  if (sourceCsv) parts.push(`--source ${sourceCsv}`);
  if (noPrefix) parts.push(`--no-prefix`);
  else if (icon) parts.push(`--icon "${icon}"`);
  else if (label) parts.push(`--label "${label}"`);
  return parts.join(" ");
}

function isOurStatusLine(sl) {
  return (
    sl &&
    typeof sl === "object" &&
    sl.type === "command" &&
    typeof sl.command === "string" &&
    sl.command.includes(`${INSTALL_DIRNAME}/${STATUSLINE_FILENAME}`)
  );
}

function isTTY() {
  return stdin.isTTY && stdout.isTTY;
}

function handleCancel(value, msg = "Aborted.") {
  if (isCancel(value)) bail(msg);
  return value;
}

function pkgRoot() {
  return dirname(dirname(fileURLToPath(import.meta.url)));
}

function copyAssets(destDir) {
  mkdirSync(destDir, { recursive: true });
  const root = pkgRoot();
  copyFileSync(
    join(root, "src", STATUSLINE_FILENAME),
    join(destDir, STATUSLINE_FILENAME)
  );
  // Serialize quotes module to plain JSON so the runtime script has no
  // dependency on this package after install.
  writeFileSync(
    join(destDir, QUOTES_FILENAME),
    JSON.stringify(quotes, null, 2) + "\n",
    "utf8"
  );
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

  const interactive = isTTY() && !args.yes;
  if (interactive) intro(`claude-stoic v${PKG.version}`);

  let scope;
  if (args.global) scope = "global";
  else if (args.project) scope = "project";
  else if (!interactive) scope = "global";
  else {
    scope = handleCancel(
      await select({
        message: "Where should the status line be installed?",
        options: [
          { value: "global", label: "Global", hint: "~/.claude/" },
          { value: "project", label: "Project", hint: "./.claude/" },
        ],
        initialValue: "global",
      })
    );
  }

  const setPath = settingsPath(scope);
  const instDir = installDir(scope);
  const scriptPath = join(instDir, STATUSLINE_FILENAME);
  const settings = readSettings(setPath);

  if (args.remove) {
    const hadOurs = isOurStatusLine(settings.statusLine);
    const hadInstall = existsSync(instDir);
    if (!hadOurs && !hadInstall) {
      const msg = `Nothing to remove for scope=${scope}.`;
      if (interactive) outro(msg);
      else stdout.write(msg + "\n");
      return;
    }
    if (interactive) {
      const ok = handleCancel(
        await confirm({
          message: `Remove claude-stoic from ${claudeDir(scope)}?`,
          initialValue: true,
        })
      );
      if (!ok) bail("Aborted.");
    }
    if (args.dryRun) {
      const next = { ...settings };
      if (hadOurs) delete next.statusLine;
      note(
        `Would delete: ${instDir}\nWould write: ${setPath}\n${JSON.stringify(next, null, 2)}`,
        "[dry-run]"
      );
      if (interactive) outro("Dry-run complete.");
      return;
    }
    if (hadOurs) {
      delete settings.statusLine;
      writeSettings(setPath, settings);
    }
    if (hadInstall) {
      rmSync(instDir, { recursive: true, force: true });
    }
    const msg = `Removed claude-stoic from ${claudeDir(scope)}`;
    if (interactive) outro(msg);
    else stdout.write(msg + "\n");
    return;
  }

  const sourceCsv = validateSources(args.source);
  let label = args.label || null;
  let icon = args.icon || null;
  let noPrefix = args.noPrefix;

  // Interactive prefix picker — only if user passed no prefix-related flags.
  if (interactive && !icon && !label && !noPrefix) {
    const pick = handleCancel(
      await select({
        message: "Choose a prefix for the status line:",
        options: [
          { value: "__none__", label: "(none)  No prefix (default)" },
          ...ICON_CHOICES,
          { value: "__custom__", label: "⌨️   Custom emoji or text" },
          { value: "__label__", label: "[STOIC]  Bracketed text" },
        ],
        initialValue: "__none__",
      })
    );
    if (pick === "__none__") {
      noPrefix = true;
    } else if (pick === "__custom__") {
      const custom = handleCancel(
        await text({
          message: "Enter prefix (emoji or short text):",
          placeholder: "🏛️",
          validate: (v) => (v && v.trim() ? undefined : "Cannot be empty."),
        })
      );
      icon = custom.trim();
    } else if (pick === "__label__") {
      // Leave both null → renderer falls back to "[STOIC]".
    } else {
      icon = pick;
    }
  }

  // No prefix chosen anywhere (incl. non-interactive --yes) → default to none.
  if (!icon && !label && !noPrefix) noPrefix = true;

  // Handle pre-existing foreign statusLine.
  if (
    settings.statusLine &&
    !isOurStatusLine(settings.statusLine) &&
    !args.dryRun
  ) {
    if (interactive) {
      const ok = handleCancel(
        await confirm({
          message: `An existing statusLine is set in ${setPath}. Overwrite?`,
          initialValue: false,
        })
      );
      if (!ok) bail("Aborted. Existing statusLine preserved.");
    } else if (!args.yes) {
      die(
        `Existing statusLine in ${setPath}. Pass --yes to overwrite, or --remove first.`
      );
    }
  }

  const command = buildCommand(scriptPath, sourceCsv, label, icon, noPrefix);
  settings.statusLine = { type: "command", command };

  if (args.dryRun) {
    if (interactive) {
      note(
        `Would install assets: ${instDir}\nWould write: ${setPath}\n` +
          `statusLine.command: ${command}`,
        "[dry-run]"
      );
      outro("Dry-run complete.");
    } else {
      stdout.write(`[dry-run] Would install assets: ${instDir}\n`);
      stdout.write(`[dry-run] Would write: ${setPath}\n`);
      stdout.write(`${JSON.stringify(settings, null, 2)}\n`);
    }
    return;
  }

  copyAssets(instDir);
  writeSettings(setPath, settings);

  const msg =
    `Installed claude-stoic status line.\n` +
    `  assets:   ${instDir}\n` +
    `  settings: ${setPath}\n` +
    `Restart Claude Code (or open a new session) to see quotes below the prompt.`;
  if (interactive) outro(msg);
  else stdout.write(msg + "\n");
}

main().catch((e) => die(`Error: ${e.message}`));
