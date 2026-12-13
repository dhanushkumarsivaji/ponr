# Live integration checklist (all HUMAN steps; tick in order)

**Gate**
- [ ] `docs/EVENT_RULES.md`: organiser wording on file; data capture and clip sharing answered
- [ ] Reactor pages re-read on screen; `PROVIDER_NOTES.md` corrected
- [ ] `.env` contains `REACTOR_API_KEY` (never pasted into chat or files); key is loaded in your own shell
- [ ] FFmpeg and FFprobe installed; `doctor` shows both
- [ ] One manual smoke clip generated; latency, files, frame-0 finding recorded
- [ ] `PROVIDER_NOTES.md` set to `status: VERIFIED` with `path:`; `experiment/provider-facts.json` filled
- [ ] 16 KiB vs 64 KiB limit resolved; `raw` prompt mode confirmed to pass the caption unchanged
- [ ] Credits/rate limits known (event credits: UNKNOWN today)

**Physical**
- [ ] Real box measured, `box.json` has no word SYNTHETIC
- [ ] A1–A4 recorded, measured, `capture check` valid, `oracle` has no warnings

**Design**
- [ ] Captions built and linted; protocol frozen by two named people; batches frozen (excluded slots with reasons)
- [ ] LLM decision made (D-LLM) if REASONER is wanted; otherwise state B2 will not run

**Run**
- [ ] `run --dry-run` reviewed
- [ ] `authorize` with the exact caps (two names, `--confirm <runId>`)
- [ ] `run --approve-live <authId>` for the pilot slice first (B1A), inspect, then B1B
- [ ] Any `SUBMIT_AMBIGUOUS` reconciled by hand, never resubmitted

**After**
- [ ] `frames`, measurements, reviews (note prior knowledge), `compare`, `ledger`, `report`, `checkpoint after-primary`
- [ ] `validate-run` clean; `scan-secrets artifacts`; `export` succeeded
- [ ] Nothing published until organisers allow it
