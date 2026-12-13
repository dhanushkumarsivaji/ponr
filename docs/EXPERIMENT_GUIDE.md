# Experiment execution guide

Everything marked **HUMAN** is typed by a person. Claude Code prints commands and waits (CLAUDE.md rule 4). Replace `<m>` with `live`, `<id>` with the run id.

## 0. Before the event
1. `npm run ponr -- doctor`. Install FFmpeg/FFprobe if missing.
2. Read `docs/PROVIDER_NOTES.md` against the Reactor pages. Fix wrong lines. Run **one** smoke clip by hand (HUMAN), record results, then set `status: VERIFIED` and the `path`. Until then `run --mode live` refuses to start.
3. Check `docs/EVENT_RULES.md` (data capture, clip sharing: UNKNOWN until organisers confirm).

## 1. Capture (physical)
Follow `docs/CAPTURE_PROTOCOL.md`: box measurements → `experiment/box.json`, four recordings, `capture add`, `tools/measure.html`, `measure add`, `capture check`, `oracle`.

## 2. Design and freeze
```
run-init --mode <m> --run <id>
protocol init --mode <m> --run <id> --delta 5 --duration 5
captions build --mode <m> --run <id> --batch B1A     # then B1B; B2 needs an LLM (blocked) 
captions lint  --mode <m> --run <id>
protocol freeze --mode <m> --run <id> --by "Name A,Name B"       # HUMAN
batch freeze --mode <m> --run <id> --batch B1A --by "Name A,Name B"   # HUMAN
```
A slot you cannot run is excluded at freeze time with a reason: `--exclude "<trialId>:<reason>"`. It stays on the ledger as planned but unattempted. The protocol is never edited after freezing.

## 3. Authorize and run (HUMAN)
```
authorize --mode <m> --run <id> --add-batch B1A --trial-cap 1 --attempt-cap 2 --by "Name A,Name B" --note "pilot slice" --confirm <id>
run --mode <m> --run <id> --batch B1A --dry-run          # prints, calls nothing
run --mode <m> --run <id> --batch B1A --approve-live <authId>
status --mode <m> --run <id>
```
- SUBMITTING is written to disk before any job-creating request. A lost response becomes `SUBMIT_AMBIGUOUS`: check the provider console, then `reconcile` (found / not received). It is never retried automatically.
- Only one transient in-run retry exists (429/503 on create; model_error/interrupted/timed_out/no_result). Any other new attempt needs `approve-retry` (logged).
- Never regenerate a clip because of what it shows.
- **Manual path** (provider UI): `import-clip --reserve --trial <id>` first (counts and authorizes the attempt), generate with the exact frozen caption, then `import-clip --trial <id> --attempt N --clip … --caption-file … --start-image-sha256 … --model-shown … --generated-at … `.

## 4. Evaluate
```
frames --mode <m> --run <id>                        # extracts frames, builds alias review queue
measure add --target attempt --alias r-01 --frame 0 --points "…" 
start-state … ; review next … ; review add|import …
compare … ; ledger … ; report … ; checkpoint --label after-primary …
validate-run … 
```
Reviewers see only aliases (`r-01`). Record whether the reviewer already knew the setup. This is "reference-label withheld", never "blind".

## 5. Stretch
B3 (CONTRADICTORY) runs only after the `after-primary` checkpoint. It never changes B1/B2 hashes.

## 6. Evidence export (local only)
`export` writes `artifacts/<mode>/<id>/export/` with checksums after a secret scan; it aborts and deletes the folder on a hit. Nothing is published. `pitch-data` writes figures for slides: mock/replay output stays inside the run folder.
