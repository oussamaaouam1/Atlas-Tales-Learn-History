# Atlas Tales — handoff (updated 2026-11-29)

Start here in a new session. Read [CLAUDE.md](../CLAUDE.md), [BUILD_GUIDE.md](../BUILD_GUIDE.md),
[PROGRESS.md](PROGRESS.md) and the owner instruction sheet [BACKLOG.md](BACKLOG.md) before editing.
Repo: `main` on github.com/oussamaaouam1/Atlas-Tales-Learn-History (clean, every checkpoint pushed).

## Where we are
- Phases 0–5 **accepted** by the owner (Phase 5 offline accepted 2026-11-29).
- **Now: Phase 6 (engagement), approved.** Steps 1 (server: stamps, streaks) and 2 (passport/badge logic) done; step 3 (screens) in progress. RevenueCat/AdMob (Phase 7) last.

## Phase 6 next steps (resume here)
- Step 3 remaining: in `src/features/map/AtlasMap.tsx` add the streak chip (`api.engagement.streak` with `localDate()` from `src/services/localDate.ts`, strings `map.streak`/`map.streakNone`) and pass `completed` (slugs from `api.engagement.passport`) + `isPro` to `WorldMap`; continent-view pins use `storyBadge` too.
- Then owner device test (en + ar): finish Tariq -> stamp award -> "Add to my passport" -> stamping animation; passport tabs/pages/swipe; story card badges; streak 1 today.
- Then step 4: future-dated test story (hidden until its time, then New), close Phase 6.
- Design decisions: passport = real booklet (mockup approved #56); stamp text and dates drawn in code, never in images; stamp date = date earned; passport share moves to Phase 7 (parent gate).
- Completion now happens on the End screen (`progress.complete` returns `{ newStamp }`), not in the reader.

## Stories checkpoint (2026-11-30, image-generation limit reached)
Plan (#71/#82): two stories per continent. All story files are LOCAL ONLY in content/ (git-ignored, #72).
- Live on the dev backend: test-tariq-711 (Europe, 18 p, 4 languages), zheng-he-1405 (Asia, en+ar audio, fr/es silent placeholders).
- mansa-musa-1324 (Africa): uploaded with release 2026-12-01 (Phase 6 release check, owner to confirm it appears with New), silent placeholder audio in all 4 languages until owner records.
- tenochtitlan-1325 (Americas N): script + all 42 images + cover + stamp done and converted; stamp registered in the app. Waits for owner audio.
- machu-picchu-1450 (Americas S): script + all images + stamp done (stamp registered). img-36 redrawn (modern hikers only). Waits for owner audio.
- wayfinders-1000 (Oceania): script + all images + stamp done (stamp registered). Waits for owner audio.
- aotearoa-1300 (Oceania): script + all images + stamp done (stamp registered). Waits for owner audio.
- house-of-wisdom-830 (Asia): script + all images + stamp done (stamp registered). Waits for owner audio.
- ibn-battuta-1325 (Africa): script + all images + stamp done (stamp registered). Waits for owner audio.
- al-idrisi-1154 (Europe): moved to D:\appusedStories (complete). LIVE 2026-12-15 (uploaded, released now). Owner narration in en/fr/es/ar (Gemini WAV -> m4a 80k, WAV originals in _raw/audio-wav; owner folder `fe` renamed `fr`), image timings from English audio. Optional redraw: the stamp globe shows the Americas (unknown in 1154).
- terracotta-army-210bc (Asia, Xi'an): new style (Chinese ink-wash). Script reviewed (facts + 4 languages, backlog #96) + all images + stamp done (stamp registered). Waits for owner audio.
- tutankhamun-1922 (Africa, Valley of the Kings): new style (1920s art-deco gouache). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Waits for owner audio.
- leonardo-1452 (Europe, Vinci): new style (Renaissance sepia sketchbook). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Waits for owner audio.
- vinland-1021 (Americas, L'Anse aux Meadows): new style (bold woodcut print). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Waits for owner audio.
- pakal-palenque-615 (Americas, Palenque): new style (layered cut-paper collage). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Waits for owner audio.
- budj-bim-6600 (Oceania, Budj Bim): new style (oil pastel). Script reviewed (facts, cultural respect, 4 languages) + all images + stamp done (stamp registered). Waits for owner audio. Recommend Gunditj Mirring review before publishing.
- great-zimbabwe-1300 (Africa, Great Zimbabwe): new style (claymation). Script reviewed (facts, respect, 4 languages) + all images + stamp done (stamp registered). Waits for owner audio.
- hokusai-1831 (Asia, Edo/Tokyo): new style (ukiyo-e inspired print). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Optional redraw: img-32 shows a few cherry blossoms (May date). Waits for owner audio.
- apollo-11-1969 (Americas, Kennedy Space Center): new style (retro 1960s space-age). Script reviewed (facts + 4 languages) + all images + stamp done (stamp registered). Optional redraws: img-03 (crowd at secret Vostok launch), img-31 (kneeling in A7L suit), img-32 (capsule too close to surface). Waits for owner audio.
- endurance-1915 (Antarctica, Weddell Sea): first story made with the token-saving pipeline (#105): English first, fact fixes 26, Sonnet translation, language fixes 8, all applied by apply-fixes.cjs. Style: painterly polar pastel. All images + stamp done (stamp registered). Waits for owner audio.
- everest-survey-1852 (Asia, Everest; first South Asia story): pipeline #105 (writer agent EN draft, 17 fact fixes, Sonnet translation, 5 language fixes). Style: engraved survey-atlas watercolour. All images + stamp done (stamp registered). Waits for owner audio.
- antikythera-mechanism-100bc (Europe, Antikythera; 41 pages): script done with pipeline #105 (14 fact fixes, Sonnet translation, 4 language fixes). Style: Greek fresco/mosaic. All images + stamp done (resumed 2026-12-08; stamp registered). Waits for owner audio.
- sejong-hangul-1443 (East Asia, Korea; quality-first pipeline: fact + story editor + strongest-model language check, 29 language fixes). Style: Korean minhwa folk painting. All images + stamp done (2026-12-10; stamp registered). Waits for owner audio.
- marie-curie-1898 (Europe, Paris; 44 pages; fact 13, story 11, language 50 fixes). Style: Belle Époque painterly. All images + stamp done (2026-12-10; stamp registered). Waits for owner audio.
- rapa-nui-moai-1200 (Oceania, Rapa Nui; 41 pages; fact 24, story 21, language 40 fixes). Text done; art after Marie Curie.
- gutenberg-1450 (Europe, Mainz; 42 pages, 56 images; fact 28, story 17, language 24 fixes). Style: illuminated-manuscript miniature. Text done (2026-12-10); art queued.
- wright-brothers-1903 (Americas, Kitty Hawk; 40 pages, 53 images; fact 22+1 tag, story 18, language 31 fixes). Style: ink-and-watercolour sketchbook. Text done (2026-12-10); art queued.
- benin-bronzes-1500 (Africa, Benin City; 40 pages, 52 images; fact 9+1 tag, story 12, language 17 fixes). Style: West-African bronze-glow painting. Text done (2026-12-10); art queued.
- rapa-nui-moai-1200: all images + stamp done (2026-12-11; stamp registered). Style: luminous gouache-and-pastel. Waits for owner audio.
- gutenberg-1450: all images + stamp done (2026-12-11; stamp registered). Waits for owner audio.
- wright-brothers-1903: all images + stamp done (2026-12-11; stamp registered). Waits for owner audio.
- benin-bronzes-1500: all images + stamp done (2026-12-11; detail-01 redrawn as a true close-up; stamp registered). Waits for owner audio.
- jantar-mantar-1724 (South Asia, Jaipur; 40 pages, 50 images; fact 16, story 16, language 16 fixes). Style: Rajput miniature. All images + stamp done (2026-12-12; stamp registered). Waits for owner audio. Story generation paused after this one (#121).
- jantar-mantar-1724 (South Asia, Jaipur): English draft in progress (2026-12-10).
- RULE (#89): when the image model stops, stop launching threads, convert what is done, update this list, commit. Resume with resume-art.sh <slug>.
Tools (local, content/_generators/): build.cjs (shared builder) + one <slug>.cjs per story (node content/_generators/<slug>.cjs <repo>);
spawn-art.sh <slug> (4 GPT image threads + cover + stamp; check limits first); resume-art.sh <slug> (after a limit: one thread for only the missing images); convert.cjs <slug> (run from the repo root:
webp images, cover, stamp emblem to assets/passport); check.ts <story.json> (schema check). After converting, add the stamp to
src/features/passport/stampArt.ts. When audio arrives: WAV -> M4A (portable ffmpeg, AAC 80k mono), pnpm story:narrate <folder>
--timings-only, pnpm story:validate, pnpm story:upload. Missing images: re-run only the missing ids with a small brief
(see thread-storage stories/wf-3b.md pattern); prompts say "only draw named characters if the scene names them".

## Phase 5 summary (accepted)
- Streaming: reader opens after first page narration + next art are cached (2 s cap); 3 pages ahead cached.
- Downloads (Pro): story card Download (app language); `documentDirectory/stories/<storyId>/media/` (shared art) +
  `<lang>/{manifest.json, audio/<page>.m4a}`; app-wide manager (`src/services/downloadManager.ts`); Settings list/size/
  play/delete + dev-only Pro test switch (`src/services/pro.ts`, placeholder until Phase 7); purge at launch when not Pro.
- Reader: local first; downloaded stories open in a downloaded language; switching to a non-downloaded language shows
  an in-screen offer to download it (`LanguageDownloadModal`, overlay — NOT a native Modal: a second Modal while the
  sheet closes froze iOS, BACKLOG #53).
- Fixed: half-downloaded cache files (.part then rename, #50); offline silence from language mismatch (#51).
- Acceptance: story opens < 2 s on 4G; downloaded story plays in airplane mode (owner confirmed, two languages).

## Content (local only, never in git — BACKLOG #72)
- `content/` is git-ignored; story files stay on the owner's PC, media in R2. Live stories: test-tariq-711 (Europe), zheng-he-1405 (Asia, fr/es audio pending). Ready except audio: mansa-musa-1324 (Africa). Placeholders removed (`pnpm story:remove`).
- Plan: two stories per continent.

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
