# OpenAI setup (REASONER captions and optional judge)

The adapter is `src/llm/openai.ts` (Chat Completions). It is **tested only with a fake fetch**; no real OpenAI call has been made. It never has a default model and never reads `.env` itself.

## You (human) do this
1. Put the key and model in `.env` (names only in `.env.example`):
   `LLM_API_KEY=...` (or `OPENAI_API_KEY`) and `LLM_MODEL_ID=<the exact OpenAI model id you chose>`. Load them into your shell yourself. The model must accept image input if you also use the judge.
2. Copy `experiment/llm-budget.example.json` to `experiment/llm-budget.json` and fill every `FILL IN`:
   - `maxUsd`: your dollar cap
   - `models.<model id>`: input/output USD per million tokens, read from OpenAI's pricing page, with source and date
   - `assumedMaxUsdPerCall.reasoner` / `.judge`: a generous worst-case dollar cost per call
   - `maxCalls`
   Calls are refused while `assumedMaxUsdPerCall` is null, while the file is missing, or if worst case (2× per planned call) would pass the cap. Every call is logged to `llm-calls.jsonl` with cost.
3. Build REASONER captions (batch B2) in a live run:
   ```
   npm run ponr -- captions build --mode live --run <id> --batch B2 --llm openai --approve-llm
   ```
   Uses the official PAN2 policy (hash-checked) as the system message and the neutral request only. At most 2 calls per trial; invalid replies are never hand-fixed. Then read each caption and set its stated outcome: `captions set-outcome --trial <id> --outcome RECOVER|TOPPLE`.
4. Optional judge (the human review stays the label of record):
   ```
   npm run ponr -- judge --mode live --run <id> --llm openai --approve-llm
   ```

## Notes
- `--llm openai` is refused in mock runs; `--llm mock` is refused in live runs.
- Without `--approve-llm` nothing is sent.
- Images (the start frame, or the nine judge frames) are sent to OpenAI as base64. Check the event rules before sending any footage.
- Not verified: how this model's replies satisfy the caption schema, token usage, or whether the model name you pick supports images.
