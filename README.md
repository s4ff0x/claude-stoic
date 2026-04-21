# claude-stoic

Populate [Claude Code](https://claude.com/claude-code) spinner verbs with quotes from Stoic philosophy. One command, zero install.

```bash
npx claude-stoic
```

That's it. The spinner that shows while Claude is thinking will now quote Marcus Aurelius, Seneca, and Epictetus instead of the defaults.

## What it does

Writes a `spinnerVerbs` block into your Claude Code `settings.json`:

```json
"spinnerVerbs": {
  "mode": "replace",
  "verbs": [
    "You have power over your mind — not outside events",
    "The impediment to action advances action. What stands in the way becomes the way",
    "We suffer more often in imagination than in reality",
    "..."
  ]
}
```

Existing settings are preserved — only the `spinnerVerbs` key is touched.

## Usage

### Interactive (recommended)

```bash
npx claude-stoic
```

Prompts for scope (global vs. project). If `spinnerVerbs` already exists, prompts for merge mode (replace vs. append).

### Scripted

```bash
# Global, all sources, overwrite any existing verbs
npx claude-stoic --global --mode replace --yes

# Project-local, only Aurelius + Seneca
npx claude-stoic --project --source aurelius,seneca

# Preview without writing
npx claude-stoic --dry-run

# Remove
npx claude-stoic --remove --global
```

## Flags

| Flag | Description |
|------|-------------|
| `--global` | Write to `~/.claude/settings.json` (default) |
| `--project` | Write to `./.claude/settings.json` |
| `--source <csv>` | Comma-separated source keys (default: all) |
| `--mode <replace\|append>` | Merge strategy when verbs already exist |
| `--remove` | Delete `spinnerVerbs` from settings and exit |
| `--dry-run` | Print would-write JSON, no file changes |
| `--list` | List available sources and counts |
| `--yes`, `-y` | Skip all prompts |
| `--help`, `-h` | Show help |
| `--version`, `-v` | Show version |

## Sources

```bash
npx claude-stoic --list
```

- `aurelius` — Marcus Aurelius, *Meditations*
- `seneca` — Seneca, *Letters* and essays
- `epictetus` — Epictetus, *Discourses* and *Enchiridion*
- `general` — Stoic maxims and Latin tags

## Want your own quotes?

This package is intentionally opinionated — only Stoic quotes ship in the bundle. If you want to mix in other verbs, edit `settings.json` directly after running `claude-stoic`. The merge behavior respects existing verbs in `append` mode.

## Requirements

- Node.js 18 or newer
- A plain JSON `settings.json` (no `//` or `/* */` comments)

## License

MIT — Anton Mendelson
