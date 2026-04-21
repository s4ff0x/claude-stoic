# claude-stoic

[![npm version](https://img.shields.io/npm/v/claude-stoic.svg)](https://www.npmjs.com/package/claude-stoic)
[![npm downloads](https://img.shields.io/npm/dm/claude-stoic.svg)](https://www.npmjs.com/package/claude-stoic)
[![license](https://img.shields.io/npm/l/claude-stoic.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/claude-stoic.svg)](https://nodejs.org)

Replaces Claude Code's default spinner verbs with curated quotes from Stoic philosophers — Marcus Aurelius, Seneca, Epictetus, Zeno, Chrysippus, Musonius Rufus, and more. One command, zero install.

![claude-stoic example](./assets/example.png)

```bash
npx claude-stoic
```

## Why

Coding can feel like firefighting. The Stoics spent 500 years writing about how to stay calm under pressure. Pair the two. Every spinner tick becomes a small reminder:

> _The obstacle becomes the way_ — Marcus Aurelius (Meditations, 5.20)

## What it does

Writes a `spinnerVerbs` block into your Claude Code `settings.json`:

```json
"spinnerVerbs": {
  "mode": "replace",
  "verbs": [
    "Power over mind, not events — there lies your strength — Marcus Aurelius (Meditations)",
    "We suffer more in imagination than in reality — Seneca (Letters, 13.4)",
    "Not events disturb us, but our opinions of them — Epictetus (Enchiridion, 5)"
  ]
}
```

Existing settings are preserved. Only the `spinnerVerbs` key is touched.

## Usage

### Interactive

```bash
npx claude-stoic
```

Prompts for scope (global vs. project). If `spinnerVerbs` already exists, prompts for merge mode (replace vs. append).

### Scripted

```bash
# Global, all sources, overwrite existing verbs
npx claude-stoic --global --mode replace --yes

# Project-local, only Aurelius + Seneca
npx claude-stoic --project --source aurelius,seneca

# Preview without writing
npx claude-stoic --dry-run

# Remove
npx claude-stoic --remove --global
```

## Flags

| Flag                       | Description                                  |
| -------------------------- | -------------------------------------------- |
| `--global`                 | Write to `~/.claude/settings.json` (default) |
| `--project`                | Write to `./.claude/settings.json`           |
| `--source <csv>`           | Comma-separated source keys (default: all)   |
| `--mode <replace\|append>` | Merge strategy when verbs already exist      |
| `--remove`                 | Delete `spinnerVerbs` from settings and exit |
| `--dry-run`                | Print would-write JSON, no file changes      |
| `--list`                   | List available sources and counts            |
| `--yes`, `-y`              | Skip all prompts                             |
| `--help`, `-h`             | Show help                                    |
| `--version`, `-v`          | Show version                                 |

## Sources

```bash
npx claude-stoic --list
```

| Key          | Author                 | Works                                                              |
| ------------ | ---------------------- | ------------------------------------------------------------------ |
| `aurelius`   | Marcus Aurelius        | _Meditations_                                                      |
| `seneca`     | Seneca                 | _Letters_, _On the Shortness of Life_, _On Anger_, _On Providence_ |
| `epictetus`  | Epictetus              | _Discourses_, _Enchiridion_, _Fragments_                           |
| `zeno`       | Zeno of Citium         | via Diogenes Laertius, Stobaeus                                    |
| `cleanthes`  | Cleanthes              | _Hymn to Zeus_, via Seneca                                         |
| `chrysippus` | Chrysippus             | via Diogenes Laertius                                              |
| `musonius`   | Musonius Rufus         | _Lectures_                                                         |
| `cato`       | Cato (Elder & Younger) | via Plutarch                                                       |
| `hecato`     | Hecato of Rhodes       | via Seneca                                                         |
| `general`    | Mixed                  | Stoic maxims, Latin tags (memento mori, amor fati, etc.)           |

Each quote ships with primary source citation where known.

## Want your own quotes?

Opinionated on purpose — only Stoic quotes ship in the bundle. To mix in others, edit `settings.json` directly after running `claude-stoic`. `append` mode respects existing verbs.

## Requirements

- Node.js 18+
- Plain JSON `settings.json` (no `//` or `/* */` comments)

## Contributing

PRs welcome. Guidelines for new quotes:

- Prefer primary-source citations (_Meditations, 5.20_ beats "attributed")
- Keep quotes short — spinner has one line to render
- Translate for clarity without losing meaning

## License

MIT © [Anton Mendelson](https://github.com/s4ff0x)
