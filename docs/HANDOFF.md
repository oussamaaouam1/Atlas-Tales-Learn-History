# Atlas Tales — handoff (updated 2026-11-29)

Start here in a new session. Read [CLAUDE.md](../CLAUDE.md), [BUILD_GUIDE.md](../BUILD_GUIDE.md),
[PROGRESS.md](PROGRESS.md) and the owner instruction sheet [BACKLOG.md](BACKLOG.md) before editing.
Repo: `main` on github.com/oussamaaouam1/Atlas-Tales-Learn-History (clean, every checkpoint pushed).

## Where we are
- Phases 0–4 **accepted** by the owner. **Phase 5 (offline) is built and in owner device testing.**
- Next after Phase 5 sign-off: Phase 6 (stamps, passport, streaks, weekly releases). RevenueCat/AdMob (Phase 7) last.

## Phase 5 status (owner retest pending)
- Streaming: reader opens after first page narration + next art are cached (2 s cap); 3 pages ahead cached.
- Downloads (Pro): story card Download (app language); `documentDirectory/stories/<storyId>/media/` (shared art) +
  `<lang>/{manifest.json, audio/<page>.m4a}`; app-wide manager (`src/services/downloadManager.ts`); Settings list/size/
  play/delete + dev-only Pro test switch (`src/services/pro.ts`, placeholder until Phase 7); purge at launch when not Pro.
- Reader: local first; downloaded stories open in a downloaded language; switching to a non-downloaded language shows
  an in-screen offer to download it (`LanguageDownloadModal`, overlay — NOT a native Modal: a second Modal while the
  sheet closes froze iOS, BACKLOG #53).
- Fixed: half-downloaded cache files (.part then rename, #50); offline silence from language mismatch (#51).
- Owner to verify: language-switch offer no longer freezes; download second language; airplane mode plays both.
- Acceptance: story opens < 2 s on 4G; downloaded story plays in airplane mode (owner confirmed for one language).

## Test story & content pipeline
- `test-tariq-711` ("The Mountain of Tariq"), 18 pages, paper-cut art (GPT image gen via Codex threads on the bb
  account pool). Narration: en/fr/es 18/18, **ar 16/18 (pages 17–18 missing)** — run at next free quota reset:
  `$env:FFMPEG=<portable ffmpeg>; $env:GEMINI_TTS_MODEL='gemini-3.1-flash-tts-preview'; pnpm story:narrate content/test-tariq-711 --lang ar --delay 21000`
  then `pnpm story:upload content/test-tariq-711 --test`. Free tier: 10 req/day per model; models usable:
  gemini-3.8-flash-tts, gemini-3.8-flash-lite-tts, gemini-3.1-flash-tts-preview, gemini-2.5-flash-preview-tts,
  gemini-2.5-pro-preview-tts. Portable ffmpeg: `C:\Users\oussa\.bb\thread-storage\ffmpeg-portable\build\ffmpeg-7.1.1-essentials_build\bin\ffmpeg.exe`.
- R2 layout (owner, #47): `stories/<slug>/cover.webp`, `images/1..N.webp`, `audio/AR|FR|ES|EN/<page>.m4a`; URLs `?v=<hash>`.

## Working rules (owner)
- Log every owner instruction in `docs/BACKLOG.md` first; don't interrupt the current task.
- Run `pnpm typecheck` and `pnpm test` after every change; commit + push each verified checkpoint.
- Long-running commands in visible bb terminals. Dev server: `pnpm start --port 8082` (Expo Go). PC LAN IP changes:
  read the `exp://…` URL from the terminal (last: `exp://10.162.11.114:8082`).
- Owner tests on an Android phone and an iPad with Expo Go (no emulator). Landscape app; Arabic RTL.
- Free rein for GPT-generated assets (prompts in `assets/_prompts/`, masters in `assets/_masters/`).
- Shell gotcha: avoid backticks/`${}` inside `node -e` strings in Bash; use the Write/Edit tools for multi-line code.

## Open / parked
- #7 map buttons/pins exactly like the design (parked) · #44 background music (needs tracks) · #48 safe re-uploads
  before launch · Arabic pages 17–18 narration · iOS dev build waits for the Apple account.
