# Forgehand

A small command-line coding agent. Give it a task such as "make the failing test pass": it reads files, edits code, runs commands, looks at the result and repeats until the task is done.

## Setup

```
npm install
cp .env.example .env   # then fill in ANTHROPIC_API_KEY and/or GROQ_API_KEY
```

## Usage

```
# one-shot
npm run dev -- -p "add a divide-by-zero check to calc.js" --cwd path/to/project

# interactive (remembers the conversation, /exit to quit)
npm run dev

# pick a provider or model
npm run dev -- --provider anthropic
npm run dev -- --provider groq --model <model-id>
```

Flags: `-p/--prompt`, `--provider` (`groq` or `anthropic`, default `groq`), `--model`, `--cwd` (default: current folder).

> `bash` runs on your real machine. A sandbox is planned for Phase 2.

## How it works

```
user task
   │
   ▼
┌──────────────┐   asks for a tool   ┌──────────────┐
│  LLM (brain) │ ──────────────────▶ │ Tool (hands) │
└──────────────┘ ◀────────────────── └──────────────┘
        ▲            tool result
        └── repeat until the model says it is done
```

The loop lives in `src/agent.ts`. Providers in `src/providers/` translate between our message format and each API, so the loop never changes.

## Tools

| Tool    | What it does                                              |
|---------|-----------------------------------------------------------|
| `read`  | Read a file with line numbers (`offset`, `limit`)         |
| `write` | Create or overwrite a file                                |
| `edit`  | Replace exactly one match of some text in a file          |
| `ls`    | List one folder                                           |
| `bash`  | Run a shell command (timeout, output truncated)           |

File tools are restricted to the workspace folder (`--cwd`).

## Try it

`examples/broken-calc` is a tiny project with a failing test:

```
npm run dev -- --cwd examples/broken-calc -p "The tests are failing. Fix the bug."
cd examples/broken-calc && npm test
```

## Development

```
npm test           # offline, uses a fake provider
npm run typecheck
```
