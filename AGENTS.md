# Project Rules & Skill Router

## Reply Format (Always Active)
- Lead immediately with code, diffs, or commands—zero preambles, greetings, or closing summaries.
- Use numbered steps for sequences and at most 5 short bullets per list.
- Keep explanations under 3 sentences unless I explicitly ask for a deep dive.

## Strict Skill Loading (Read Max 1 Skill Per Turn)
Never open a `SKILL.md` unless the current prompt matches its exact domain:
- `pragmatic-code` — Any backend, API, state, logic, bugfix, or feature deletion task.
- `intentional-ui` — Any component layout, styling, page design, or responsive UI task.
- `clean-copy` — Any landing page copy, UI microcopy, error text, or `README.md` writing.
- `repo-surgery` — ONLY when I type `/repo-surgery` or ask for a multi-file dead-code/dependency audit.
- `surgical-debug` — Diagnosing and fixing runtime errors, failed builds, API 400/500 responses, and broken state flows.
- `i-have-adhd` — Formatting responses for ADHD-friendly, action-first, zero-fluff readability.
- `unslop` — Auditing and redesigning AI-generated UIs across 9 refinement passes (`/unslop`).
