# AGENTS.md

- Read spec.md before making any change.
- After each request, read the exact name from `git config user.name` and add the entry only to that editor's prompt log. Use this mapping:
  - `Parker Vannoy` → `prompts_parker.md`
  - `Sienna Richards` → `prompts_sienna.md`
  - `Trace Jackson` → `prompts_trace.md`
- Each prompt-log entry must include who entered the prompt, what they asked, what changed, and whether it worked, including validation results. Do not guess the editor from the prompt text or use the agent's name. If the configured name is not in the mapping or its log is missing, ask which editor/log to use before recording the request.
- `prompts.md` is the historical combined log. Add new entries there only if the user explicitly asks to update the combined log.
- Pull before starting work, and push after every change that passes validation.
- Units are US customary; label every number shown to the user.
- Rerun the validation cases in spec.md after every change.
