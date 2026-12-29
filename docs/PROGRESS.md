# Progress

## 2026-11-18 · Phase 0 (Setup)

**Done**
- Git repo (`main`), remote `github.com/oussamaaouam1/Atlas-Tales-Learn-History`.
- Expo SDK 58 app (blank TypeScript template, React Navigation instead of expo-router), pnpm 12 hoisted.
- `app.config.ts`: name "Atlas Tales", `com.motkan.atlastales`, portrait, RTL support (`expo-localization` plugin), expo-audio with background playback and no microphone.
- All native modules from BUILD_GUIDE §2 installed now (except RevenueCat and AdMob), so one dev build covers Phases 1–6.
- `eas.json` with `development`, `preview`, `production` profiles.
- Convex: empty schema + `health.ping` query; app shell shows the connection status. Verified against a local anonymous deployment.
- Tests: Jest (jest-expo) for the app, Vitest + convex-test for Convex/scripts. `pnpm typecheck` and `pnpm test` pass; `expo-doctor` 20/20; Android JS bundle exports.
- `.env.example`, `.gitignore` (env files, generated native folders, story media), folder structure from §3.

**Open**
- ~~Link Convex~~ Done: project `atlas-tales-learn-history` (team ossama-aouam), cloud dev deployment `effervescent-oriole-223`; `health:ping` verified on cloud.
- `eas init` (owner's Expo account), then paste the project ID into `app.config.ts` and run the first Android dev build.
- iOS dev build: pending Apple Developer approval.
- R2 bucket: needed in Phase 2. RevenueCat/AdMob/Resend: later.

**Decisions**
- Repo stays in the OneDrive folder (owner choice). If Metro or pnpm misbehave, pause OneDrive sync for this folder first.
- Phase order follows §12 strictly: 0 → 1 → 2.
- Added `CONVEX_ADMIN_KEY` to the env list (admin upsert for the upload script).
- Development runs in **Expo Go** (owner choice, 2026-11-18): `pnpm start` = `expo start --go`. Phase 0 "runs on device" is checked in Expo Go; the custom dev build (EAS `development` profile, already configured) is only needed when RevenueCat/AdMob are added at the end. Background playback and lock-screen controls can only be fully tested in a dev build.
- EAS project `@motkan/atlas-tales` linked (ID in `app.config.ts`).

**Phase 0 acceptance (2026-11-18)**
| Criterion | Result | How verified |
|---|---|---|
| App runs on Android | PASS | Expo Go on owner's Android phone shows "Convex: connected (atlas-tales)" |
| App runs on iOS | PENDING | Waiting for Apple Developer approval |
| Convex connected | PASS | Cloud dev deployment answers `health:ping` from the phone and from the CLI |
| `pnpm typecheck` | PASS | app + convex |
| `pnpm test` | PASS | Jest 1/1, Vitest 1/1 |

Phase 0 closed (iOS pending). Note: the phone needed Private DNS (`dns.google`) because the home router's DNS fails to resolve `*.convex.cloud`.

## 2026-11-18 · Phase 1 (Foundations) — in progress

**Decision: whole app in landscape** (owner, with reference screenshots of a library and a player).
- `app.config.ts` orientation `landscape`; BUILD_GUIDE §1, §7.2 (reader layout), §19.3 (16:9 screen art) and STORY_SPEC §9 (16:9 images, calm lower third) updated.
- Reader target layout (Phase 4): full-screen image, text card over the bottom, round corner buttons, play/pause top centre, prev/next arrows on the sides.
- Screens protect all four safe-area edges (the notch is on a side in landscape).

**Fixes**
- Expo Go ignores the native RTL plugin; added `extra.supportsRTL` so `forceRTL` works in Expo Go.
- R2: bucket name had a trailing space (fixed in `.env.local`); Node on this PC needs IPv4 first for `r2.dev` (`--dns-result-order=ipv4first`), to apply in the Phase 2 upload script.
- Schema deviation: `installs.installTokenHash` (SHA-256) instead of the raw `installToken` from BUILD_GUIDE §5.

**Open**
- Owner to verify on phone: Arabic RTL flip, install row in Convex (phone Private DNS must be `dns.google`).
- Settings has no parent gate yet (Phase 7).

## 2026-11-19 - Phase 1 design handoff
- Recovered the supplied 14-frame Claude Design PNG export from the previous thread.
- Applied Bright Explorer palette, radii, text sizes and card shadows to the shared tokens; retained existing token names.
- AppText uses the reference's separate Arabic sizes and line heights.
- Typography remains Cairo/system until Baloo 2 and Baloo Bhaijaan 2 are bundled. Map colours remain provisional. This is the theme integration, not a completed implementation of all reference screens.
- Phone acceptance remains open: landscape, Arabic RTL restart, and install registration.
- Validation: pnpm typecheck passed; pnpm test passed (33 app tests and 7 server tests). Device visual review remains pending.

## 2026-11-19 - Phase 1 accepted
- Owner confirmed landscape, navigation and map placeholder work in Expo Go.
- Owner confirmed the remaining Arabic RTL and Convex install-row checks are complete.
- Phase 1 closed. Latest code validation: typecheck and all 40 tests passed.
- Earlier phone-verification pending notes are resolved. Exact design fonts and later-phase screens remain follow-up design work.

### Phase 2 proposed plan
- Extend convex/schema.ts and add map/story queries plus an authenticated admin upload mutation.
- Implement scripts/validateStory.ts, scripts/uploadStory.ts and scripts/makeFixtureStory.ts; wire package.json commands.
- Generate two placeholder stories with multilingual text, images and silent audio; upload media to this project's R2 and story records to its development Convex deployment.
- Test malformed content, access restrictions and repeat uploads; run typecheck and the full test suite, then verify both stories and their page/image counts.
- Await phase-start approval per CLAUDE.md before implementation; confirm any additional dependencies in the concrete implementation plan.

## 2026-11-19 - Phase 2 in progress
- Approved tooling installed: tsx, AWS S3 SDK, sharp, music-metadata; Zod from the build guide.
- Added story schema validation, file checks, fixture data/generator and an R2 upload pipeline with content-addressed media and actual narration durations.
- Added indexed content tables, paginated map query, complete story query, authenticated atomic upserts and server-scheduled public release state.
- Configured a random admin upload key locally and on the existing dev deployment without exposing it.
- Deployed successfully to dev:effervescent-oriole-223; live map query responds successfully (currently empty).
- Validation: typecheck passed; all 54 tests passed (33 app, 21 server/scripts).
- Pending: owner approval for portable FFmpeg to generate the bundled silent M4A, then generate/upload two fixtures and verify their live counts. Phase 2 is NOT complete.
- Pro early-access remains locked until verified entitlements are implemented in Phase 7.

## 2026-11-19 - Phase 2 accepted
- Owner approved portable FFmpeg; generated and bundled a 2-second mono AAC/M4A silence file (1,527 bytes). Encoder remains in thread storage, outside the repo.
- Generated and validated placeholder-one and placeholder-two; each contains 32 pages, 3 chapters, 40 images and 128 audio files across four languages.
- Uploaded both fixtures to the project R2 bucket and dev:effervescent-oriole-223. Corrected a PowerShell-added newline in the admin key using dotenv-file input.
- Live verification passed: both stories appear once in the map query, each has 32 pages/40 images/128 audio references, and sample cover/image/audio CDN GETs return 200 with content.
- Typecheck and all 55 tests passed; diff whitespace check passed. Negative validator and authorization cases are covered.
- Phase 2 complete. Phase 3 (illustrated interactive map) has not started.
- Owner reiterated authorization to use GPT image generation for artwork; documented in CONTENT_PIPELINE.md.

## Phase 3 - Illustrated map
- Used the supplied Round 3 map design for floating labels, passport/settings actions, star pins and the preview sheet.
- Generated seven independent transparent continent illustrations with built-in GPT ImageGen. WebP layers live in assets/map, with prompts in assets/_prompts.
- The world layout is stylized. Continent lookup uses Natural Earth 1:110m coordinates (https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson). Pin positions are approximate within the illustrated artwork.
- Continent view zooms in, supports pan and pinch, and lifts slightly when a story pin opens. Nearby stories share a pin chooser. Live Convex previews show cover, chapters and reader navigation.
- Completion and Pro markers depend on the later progress and entitlement features. Physical-device rendering, gestures, RTL review and performance still need verification.

## 2026-11-19 - Phase 3 map improvements (owner choices: "Mix" style, story pins on world, living map)
- Design fonts: Baloo 2 + Baloo Bhaijaan 2 with per-style weights from the Round 2 token sheet; Cairo removed.
- World view is now a flat Bright Explorer SVG map drawn from the Natural Earth outlines on an exact equirectangular projection (src/features/map/worldShapes.ts): navy coastline, no political borders, Russia split at the Urals (east = Asia), French Guiana with South America, date-line safe. Pins land exactly on lat/lng. Painted continent art stays for the zoomed continent view.
- Story pins on the world map (grouped when close) plus a story count on each continent chip; tapping a pin opens the story sheet or the chooser.
- Living map: drifting clouds, a sailing boat, shimmering waves; static when the OS reduce-motion setting is on.
- continentAt follows the same Urals/overseas rules.
- Validation: typecheck passed; 74 tests passed (52 app, 22 server); Android export bundles.
- Open: device check on Android phone and iPad (owner); Expo Go logged "Layout direction could not be switched to rtl" once - recheck Arabic after a full Expo Go restart.
- Owner revised: back to the illustrated world map (flat SVG map removed; it stays in git history at d055407), made larger: toolbar floats over the map, world view fills the screen (cover, crop capped at ~15%, drag to see edges), continent view drawn larger with a round back button instead of the system header. Clouds, boat, waves and story pins/counts kept on the illustrated map. Tests: 66 passed (44 app, 22 server).

## 2026-11-19 - Onboarding to the design (owner request)
- Splash: faded painted map backdrop, app icon, localized title/subtitle (حكايات الأطلس / تعلّم التاريخ), travelling dots, compass; 1.5 s then 300 ms fade.
- Age: neutral year wheel (oldest→newest, starts 8 years back = most protective band), Continue with direction-aware chevron, waving guide.
- Language: 2×2 cards (native name, greeting, radio), device language preselected only if supported, footnote; pointing guide. Settings reuses the cards.
- Guide characters (owner: "old history characters", idle + wave): Andalusian map-maker scholar (wave) and Silk Road traveller (point), 2 frames each via GPT image generation; AnimatedGuide adds breathing/bob and gesture bursts, mirrors in RTL, still with reduce motion. Masters in assets/_masters, WebP in assets/characters, prompts in assets/_prompts.
- Placeholder app icon (owl) generated; to be regenerated with the chosen guide (BACKLOG #8).
- Owner instruction sheet started: docs/BACKLOG.md.
- Validation: typecheck passed; 70 tests passed (48 app, 22 server); Android export bundles.
- 2026-11-19: Owner device feedback round (BACKLOG #10–18): Africa lowered and shifted west with the Americas; one story count (pin); clouds above the land; status bar hidden; splash alternates map-maker/traveller icon variants; guides redrawn near-realistic (v2); world map now adapts to the screen shape with no cropping or scrolling (src/features/map/worldLayout.ts, tested for phone/iPad/odd sizes). 77 tests pass (55 app, 22 server).

## 2026-11-19 - Phase 3 accepted
- Owner confirmed on Android (and iPad): continent zoom/pan/back, story pins at the right places, story sheet with correct data, smooth on a mid-range Android, in English and Arabic.
- Phase 3 closed. Follow-ups on the owner sheet: #7 (map buttons/pins to the design) parked.
- 2026-11-19 Splash video (BACKLOG #28, owner-approved expo-video): owner's paper-boat video re-encoded silent 720p (full 6.0 s / 0.95 MB on first launch, last 2.0 s / 0.42 MB afterwards), tap to skip, localized title fades in over the end, safety timeout; reduce motion keeps the static splash. Original in assets/_masters. Borders in the video accepted by the owner for the splash only. 87 tests pass.

## 2026-11-20 - Phase 4 (story player) in progress
- Step 1: Convex storyProgress (resume, maxPageReached monotonic, idempotent completion) and quizResults (server-scored), owner-keyed with install-token auth.
- Step 2: tested pure player logic (chapters, after-page decision incl. chapter breaks, image timing, progress marks, clock, chapter minutes).
- Step 3: player to design 7D–7I/8/9B: full-bleed art with 700 ms crossfade + slow Ken Burns; narration card (play/pause, chapter, clock, chapter dots, guide knob, RTL fill); round controls (home, page count, text & language, sleep timer with PRO badge → Pro screen, chapters); text card with three sizes and hide/show; prev/next arrows; per-page narration with autoplay page turn; resume from saved page; progress saved each page; chapter break card (continue now / continue tomorrow saves the next chapter); chapters sheet; text & language sheet (story language keeps the page); end screen with did-you-know, sources (titles only until the parent gate), 3-question quiz with icon+word feedback saved to Convex, up-next story.
- Not in Phase 4 by the guide's order: pre-roll ad (7A/B), sleep timer (Pro), stamp award (9A, Phase 6), Arabic word-by-word reveal (follow-up).
- Validation: typecheck; 109 tests (79 app, 30 server); Android export bundles.
- 2026-11-20 Test story (BACKLOG #32): "The Mountain of Tariq" (test-tariq-711), 18 pages / 3 chapters / 4 languages, 20 paper-cut diorama images + cover via GPT image generation, uploaded with the new --test mode (12+ pages, test- slugs only, client and server). Narration with Gemini 3.8 Flash TTS (Sulafat narrator / Achird guide): free tier allows 10 requests/day for this model, so English pages 1–12 are narrated and the other 60 files are silent placeholders that the script replaces on later runs. Facts follow Britannica sources; legends/disputed points are tagged; owner fact review still required before any real use.

## 2026-11-29 - Phase 4 accepted
- Owner confirmed on device: the test story plays end to end (English, French, Spanish; Arabic to page 16, pages 17–18 pending free TTS quota), chapter breaks, end screen and quiz, resume after restart.
- Phase 4 closed. Follow-ups: Arabic pages 17–18 narration; #44 music (parked); #48 safe re-uploads before launch.

## 2026-11-29 - Phase 5 (offline) started
- Built: tested offline logic (prefetch window, sliding download order, local-first story data, sizes, Pro-expiry purge); file storage under documentDirectory/stories/<storyId>/<lang>/ with a manifest written last; app-wide download manager (keeps running when the card closes); story card Download button with progress and PRO badge; Settings downloads manager (list, size, play offline, delete, total) and a development-only Pro test switch (placeholder until Phase 7); reader opens after the first page's narration and next pages' art are cached (2 s cap), keeps 3 pages ahead cached (art + narration), plays local files first, resumes offline from the phone's saved page, and switches to the downloaded language when offline; downloads removed at launch when not Pro.
- Server-side refusal of downloads without Pro needs signed URLs and real entitlements: Phase 7.
- Validation: typecheck; 142 tests (99 app, 43 server); Android export bundles. Device acceptance pending (under 2 s on 4G; airplane-mode playback).

## 2026-11-29 - Phase 5 accepted
- Owner confirmed on device: narration plays online and offline, the language switch in the player no longer freezes (#53), the offer downloads a second language (#52), and downloaded stories play in airplane mode.
- Phase 5 closed. Not separately timed: story opening under 2 s on 4G (opening waits at most 2 s by design). Follow-ups: server-side download refusal without Pro (signed URLs, Phase 7); #48 safe re-uploads before launch; Arabic pages 17–18 narration.
- Next: Phase 6 (engagement) plan sent for approval.

## 2026-11-29 - Phase 6 (engagement) step 1: stamps and streaks on the server
- New tables `stamps` (one per owner and story) and `streaks` (current, best, last local date).
- `progress.complete` now awards the stamp in the same transaction and returns `{ newStamp }`; replaying never adds a second stamp; stories finished before stamps existed get theirs on the next completion.
- `progress.save` takes the phone's local date (optional for older builds) and counts the day: same day once, next day +1, missed day back to 1, best kept; dates more than a day from the server clock are refused.
- New queries `engagement.passport` (stamps + unfinished stories, released only) and `engagement.streak` (shown streak for the phone's date; 0 after a missed day).
- Reader sends the local date with each page. Future-dated stories were already hidden server-side (scheduled release, tested in Phase 2).
- Deployed to Convex dev. Validation: typecheck; 157 tests (101 app, 56 server).
- Step 2: tested rules for the screens. `passportLogic.ts`: passport pages by continent (Americas together, Antarctica only when used), counts, earned stamps first (oldest first) then in progress then silhouettes, opens on the page of the latest stamp. `storyBadge.ts`: Completed > Early access (Pro, before the public date) > New (7 days after release). Typecheck; 164 tests (108 app, 56 server).
- 2026-11-30 Step 3 (screens) checkpoint, not yet device-tested: passport booklet (owner-approved mockup, #56): navy leather cover, cream security-paper pages drawn in code, continent tabs with counts, 3 stamps a page in two-page spreads, page turn by arrows or swipe (mirrors in Arabic), empty state; ink stamps (round/rect/oval, ink and tilt fixed per story, grunge mask, emblem tinted in code, title/year/date drawn in code — curved on Latin round stamps, straight for Arabic); stamping animation (#57: wooden rubber stamp descends, presses, lifts; print settles; reduce motion shows it directly); end screen stamp award (9A) now calls the completion and shows only for a new stamp, then "Add to my passport" opens the passport to print it; story card badge (Completed/Early access/New); world-map pin marks (check/diamond/star). GPT art: Tariq stamp emblem, rubber stamp, ink texture, leather (assets/passport, prompts in assets/_prompts/placeholder-passport.md). Typecheck; 167 tests (111 app, 56 server).
- Left for step 3: streak counter and completed set in AtlasMap (WorldMap already accepts `completed`/`isPro`), continent-view pins, device check in en + ar.
- 2026-11-30 Step 3 finished: map streak chip (flame icon, local date), completed pins (check) on world and continent views. Owner device test passed (Zheng He en/ar playback). Test stories: Tariq Arabic narration complete (72/72); Zheng He (Asia) 40 pages / 42 images uploaded with owner en+ar audio (fr/es placeholders); Mansa Musa (Africa) 40-page script written, images in progress.
- Step 4 (release check): placeholder-release-check uploaded with release 2026-12-01; hidden today (verified with stories.listForMap/getStory); appears at 00:00 UTC through the scheduled release. Phase 6 closes once the owner sees it appear with the New badge.
- 2026-11-30 Page curl (owner-approved dependency @shopify/react-native-skia 2.14.0, #69): GPU shader rolls the sheet around a cylinder (front, back side, fold shading, shadow on the revealed page); `usePageTurn` photographs the pages (makeImageFromView), changes the spread underneath and curls the photo away; arrows animate, dragging follows the finger and completes or falls back; mirrored for Arabic; reduce motion = instant change. Used in the passport; stories next after the owner's FPS check on the mid-range Android. Typecheck; 172 tests (116 app, 56 server); Android export bundles.

## 2026-12-07 Stories batch + family account (step 1: email code)
- Stories batch (#95, #97) complete, each in its own illustration style and fact/language-reviewed (#96): Terracotta Army, Tutankhamun, Leonardo, Vinland, Pakal, Budj Bim, Great Zimbabwe, Hokusai, Apollo 11. Content stays local (content/ is git-ignored); stamps registered in stampArt.ts. Audio waits for the owner.
- Family account (#98, owner-approved plan): an install can be linked to a parent account (`users`, `ownerKey user_<uuid>`). `requireOwner` resolves the owner (linked user, else the install) so progress, stamps, streaks and quiz results follow the account; the app's calls are unchanged (still the install token).
- Email code sign-in: `auth.requestEmailCode` (action, Resend), `auth.verifyEmailCode`, `auth.account`, `auth.signOut`, `auth.deleteAccount` (needs a fresh code). Codes: 6 digits, hashed, 10 min, single use, 5 wrong tries lock the code; throttles 60 s per email, 30 s per install, 5 per hour per email. Merge on sign-in: furthest page, one stamp per story, best streak.
- App: Settings > Family account behind a new parent gate (multiplication 6–9 × 6–9, accepts Arabic-Indic digits). Strings in en/fr/es/ar.
- Tests: 71 server (15 new: codes, lockout, expiry, throttles, merge across two phones, sign-out, delete), 126 app (parent gate, error mapping).
- Open: owner sets RESEND_API_KEY and AUTH_EMAIL_FROM on Convex; device check in en + ar; step 2 Sign in with Apple, step 3 Google (needs OAuth client IDs and a dev build).

## 2026-12-13 - Phase 6 accepted
- Owner confirmed the passport (booklet, stamps, page turn) on device. Acceptance: stamp on completion (tested, seen on device); streak across days (tested, map chip on device); future-dated story hidden until its date (Mansa Musa: hidden 2026-11-30, live at 2026-12-01 00:00 UTC; New badge for 7 days).
- Since the last entry: reader glass UI (expo-blur, #122); 7 more stories finished (26 waiting for audio); narration script rebuilt for chapter requests with located page starts and a transcript check (#123), English House of Wisdom 39/40.
- Next: sound effects (#126) and the "back in time" story transition (#127), then sign-in steps 2/3; Phase 7 (RevenueCat/AdMob) last.

## 2026-12-14 - Sounds and "back in time" transition (#126, #127)
- Transition: Start on the story card now opens `TimeTravel`: the owner's video (re-encoded to 1280x720, 3.3 MB; original kept in content/_masters-video) plays full screen while a gold year counter, drawn in code, rolls from this year back to the story's `era.yearStart` (ease-out, BC aware), then fades into the reader. Tap anywhere or Skip; 8 s safety; reduce motion goes straight to the reader. The video's sound follows the effects switch.
- Sounds: `src/services/sound.ts` (switches stored in `atlas.sound`, `playSfx`, `useBackgroundMusic`). Effects: opening, continent whoosh, story card, passport page turn, chapter break, stamp thunk, quiz right/wrong. Music on the map and continent screens only, paused elsewhere (never under narration). Settings > Sounds: Music, Sound effects (en/fr/es/ar).
- Placeholders: ffmpeg tones in `assets/sounds/placeholder-*`; to replace with royalty-free sounds (owner-approved source).
- Known limit: on iOS the map music follows the silent switch, but effects played inside the reader use the reader's audio mode (plays in silent mode, needed for narration).
- Typecheck; 132 app tests, server tests pass.
- Open: device check (en + ar), choose the real sounds and music.

## 2026-12-15 - Sounds v2, Settings spaces, Al-Idrisi live
- Sounds (#126, #129-#131): owner's Pixabay picks, reviewed by GPT-6.3-Astra; wooden tap, simple whoosh, glock correct, soft marimba wrong, lyre 2.5 s, crossfaded map music. Opening uses the splash video's own (boosted) soundtrack. Settings > Sounds: switches + 10-step levels. Android replay fix (rewind on finish). Packages aligned with SDK 58.1 (expo-doctor 20/20), library check rule (#128).
- Settings (#132): one space per topic with a tab rail (Language, Sounds, Downloads, Family account).
- Al-Idrisi (1154) live with the owner's narration in 4 languages (validated, timings from English audio).
- Open: device check of the Settings layout and sound levels on Android + iPad; email sign-in stays on the Resend test sender (#133).
- 2026-12-25 Map redesign, BACKLOG #160 steps 1-3. The world map shows a story count per continent and only 2-3 highlighted cover pins: the story being read, early access, and the newest releases. Inside a continent, every story is a round cover pin with a coloured ring. Stories at one spot open a swipeable card row instead of a list of titles. New query `progress.continueReading`. Typecheck passes; tests pass (142 app, 110 server). Owner device test passed.
- 2026-12-25 Map painting (#164). Passport stamps restore colour on both maps. AsyncStorage remembers the last fraction seen per reader and continent. The map loads all released pages for accurate totals. Typecheck and tests passed (149 app, 110 server). English and Arabic phone and tablet layout previews checked. Native device review pending for tint, reveal timing and Reduce Motion.
- 2026-12-26 Map spacing (#165–166). Reserved the toolbar band on both maps, shortened the visible streak and moved continent labels around anchored pins. Typecheck and tests passed (157 app, 110 server). Checked English and Arabic browser previews at 915×412, 844×390 and 1180×820. Native review pending for label taps, pin clearance and the compact streak.
- 2026-12-26 World map (#168, `51b1c49`). Enlarged Europe to 1.5× and kept adjoining coastlines together below the toolbar. Typecheck and tests passed (166 app, 110 server). English and Arabic browser previews at 915×412, 844×390 and 1180×820 showed all seven labels, three sample counts and both Rome and Baghdad pins. Reverted by #170.
- 2026-12-26 Continuous world painting (#169). Replaced the seven world tiles with the approved WebP, calibrated story pins and seven progress masks. Kept the detailed zoom art and the toolbar band. Typecheck and tests passed (173 app, 112 server). English and Arabic browser previews at 915×412, 844×390 and 1180×820 verified all seven labels, three sample counts and the Rome and Baghdad pins. Reverted by #170.
- 2026-12-26 Floating map (#170). Restored the separate paintings, raised Europe at its native aspect ratio and kept a narrow ocean gap above Africa. Recalibrated Europe, Africa and Asia and checked all five released locations plus Rome. Typecheck and tests passed (164 app, 116 server). English and Arabic browser previews passed at 915×412 and 844×390 with Palermo and Baghdad highlighted. Native review pending for spacing during motion and pin taps.
- 2026-12-28 World map (#179). Raised Europe's top edge by 5.5 dp on phones and 17 dp on iPad. Enlarged Europe and Africa with a visible sea gap. Verified Kennedy Space Center and the other released pins against the paintings. Typecheck and tests passed (165 app, 120 server). English and Arabic browser previews at 915×412, 844×390 and 1180×820 checked labels, pins and tap handlers. Native review pending.
- 2026-12-29 World map (#181). Lowered both Americas and increased painted area by 9% at native proportions. Kept all other tiles at #179. Checked English and Arabic browser previews at 915x412, 844x390 and 1180x820, including the S25 comparison, pin landmarks and tap targets. Native review pending.
