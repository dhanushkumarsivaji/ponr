# Setup guide (Windows 10/11)

## 1. Prerequisites
| Tool | Version | Check |
|---|---|---|
| Node.js | 22 or newer (developed on v26) | `node -v` |
| npm | 10 or newer | `npm -v` |
| FFmpeg + FFprobe | any recent | `ffmpeg -version`, `ffprobe -version` |

FFmpeg is needed only for real clips. The mock demo works without it. If the tools are not on `PATH`, set `PONR_FFMPEG` and `PONR_FFPROBE` to the full paths of the executables.

No Git, Python, database or Docker is needed. **This project must not be put under version control** (see `CLAUDE.md`, rule 10).

## 2. Install
```powershell
cd <project folder>
npm install
```
The included `.npmrc` points at public npmjs (`registry=https://registry.npmjs.org/`). Delete or edit it if you use a private feed.

## 3. Check it works (no keys, no cost)
```powershell
npm run typecheck
npm test                                  # ~100 tests, no network; ~1 minute
npm run ponr -- doctor                    # versions, tools, env var NAMES only
npm run ponr -- mock-demo --run demo      # synthetic end-to-end run, ~40 s
npm run build
npm run preview                           # http://127.0.0.1:4173
```
Open `http://127.0.0.1:4173`. Use **See a demo run** on the landing page. Everything in a MOCK run is synthetic; it is not a FastPAN2 result.

Development server with reload: `npm run dev` (http://127.0.0.1:5173).

## 4. Secrets (only for real runs)
Create a `.env` file in the project root (it is git-ignored and excluded from the zip):
```
REACTOR_API_KEY=...        # video model provider
LLM_API_KEY=...            # OpenAI, only for REASONER captions / judge
LLM_MODEL_ID=...           # exact OpenAI model id; there is no default
```
These tools never read `.env`. Load the values into the shell you start the dashboard from, for example in PowerShell:
```powershell
$env:REACTOR_API_KEY = "<your key>"; $env:LLM_API_KEY = "<key>"; $env:LLM_MODEL_ID = "<model>"
npm run preview
```
The dashboard only shows whether each variable is set (yes/no), never its value.

## 5. Optional environment variables
`PONR_ARTIFACTS` (run root, default `artifacts/`), `PONR_EXPERIMENT_DIR`, `PONR_DOCS_DIR`, `PONR_VENDOR_DIR`, `PONR_FFMPEG`, `PONR_FFPROBE`, `PONR_NO_FSYNC=1` (tests/demo only), `PONR_READONLY=1` (disables all dashboard actions).

## 6. Going live
Follow `docs/LIVE_INTEGRATION_CHECKLIST.md`, then use **Experiment → Guided run** in the dashboard. Summary of what must exist first: real box + four measured recordings, a verified `docs/PROVIDER_NOTES.md` (`status: VERIFIED`), `REACTOR_API_KEY`, FFmpeg, organiser permission, two named people. REASONER captions additionally need `docs/LLM_SETUP.md`.

## 7. Troubleshooting
See `docs/TROUBLESHOOTING.md`. Common: `npm install` 401 (private registry → use the project `.npmrc`), "ffmpeg not found" (install or set `PONR_FFMPEG`), live Generate disabled (provider notes not VERIFIED or key not in the server's environment).
