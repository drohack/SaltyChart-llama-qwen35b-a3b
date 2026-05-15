# Claude Code — Local LLM (Qwen3.6-35B)

This workspace runs Claude Code via a local Qwen3.6-35B-A3B model through clawgate.
All tool calls work the same as the standard Claude API.

**Use Auto mode** (Shift+Tab in the Claude Code panel) for best results — it avoids
permission prompts on every tool call.

## Before making changes

**Always read `project-implementation.md`** — it tracks milestone status, file structure,
and verification checklist. Update it whenever you complete a milestone, add/remove files,
change the test count, or discover something non-obvious about the codebase.

The plan file is the single source of truth for project state. If it conflicts with
git history or code, the plan should reflect the *current* reality — fix it, don't
assume the plan is correct.

## Rules

- **Read before Edit**: always call `Read` on a file before `Edit`, even if you already read it via serena tools — the native Edit tool requires a native Read first.
- **Use serena for edits on known symbols**: prefer the serena `replace` tool (action: `replace_symbol_body`) and `insert` tool (action: `insert_after_symbol`) over `Edit` for function-level changes — they operate on AST nodes and avoid stale-string failures. Use serena `read` (action: `read_file`) for initial file exploration instead of the native Read tool.
- **Always run from project root**: never run Node.js scripts from `/tmp` or any directory outside the project — `node_modules` resolution requires being inside the project directory.
- **TypeScript errors are shown automatically** after every file write via a post-hook. Read the output and fix errors before moving on — do not skip past them.

## Code search

**ast-grep (`sg`) is available** for structural code search — prefer it over grep when
searching for code patterns. It understands syntax, not just text.

```bash
# Find all Express route definitions
sg -p 'app.$METHOD($PATH, $HANDLER)' src/

# Find all usages of a function
sg -p '$FN($$ARGS)' --lang ts -e 'createUser'

# Find all async functions
sg -p 'async function $NAME($$PARAMS) { $$$ }' src/
```

Use `Grep` for plain text/string search. Use `sg` via `Bash` when you need to find
code structure (function calls, class definitions, import patterns, etc.).