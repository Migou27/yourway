---
name: code-and-git
description: Clean ES6+ JavaScript architecture (<=200 lines/file) and Git workflow (atomic Conventional Commits, zero secrets). Use when coding or committing.
---

# Clean JS Architecture & Git Guard (Respond in French)

## 1. JavaScript Architecture
- **JS Only**: `.js` and `.jsx` exclusively (zero `.ts`/`.tsx`).
- **Max 200 Lines/File**: Split large views into sub-components (`src/components/`) and move logic into hooks (`src/hooks/`), services (`src/services/`), or pure utils (`src/utils/`).
- **No Slop**: No commented-out dead code, no redundant comments, handle `try/catch` cleanly.

## 2. Git Workflow & Security
- **Zero Secrets**: Never stage `.env*` (only `.env.example`), credentials, or `console.log` with sensitive data. Keep `AGENTS.md`, `.agents/`, `ROADMAP.md`, `DOC_IA.md`, and `documents/` ignored in `.gitignore`.
- **Atomic Conventional Commits**: Stage by feature (`git add <files>`) and commit in English: `<type>(<scope>): <imperative summary>`
  - Types: `feat`, `fix`, `ui`, `refactor`, `test`, `docs`, `chore`.
  - Scopes: `auth`, `home`, `activity`, `rules`, `settings`, `location`, `supabase`, `theme`, `a11y`, `tests`, `deps`.
