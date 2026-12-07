# Owner instruction sheet

Every instruction from the owner is logged here as it arrives, even mid-task, so current work is
never interrupted or broken. Items are picked up in order once the current task is safe to pause.
Status: `todo` · `doing` · `done` · `parked` (waiting on something).

| # | Date | Instruction (owner's words, summarised) | Status | Notes |
|---|---|---|---|---|
| 1 | 2026-11-19 | Map: keep the first, illustrated map, make it a bit bigger and fit the screen better; keep clouds, boat and effects | done | Commit 9a2b20a. Needs device check (Android + iPad). |
| 2 | 2026-11-19 | Onboarding (Splash, Age, Language): stick to the design zip | done | Rebuilt to the Round 3 Onboarding frame; needs device check. |
| 3 | 2026-11-19 | Guide characters: old history characters, drawn nicely, that move (idle + wave), made with GPT | done | Map-maker scholar (wave) + Silk Road traveller (point), 2 frames each; AnimatedGuide. More characters for later screens: todo. |
| 4 | 2026-11-19 | Free rein to generate any assets with GPT image generation | standing | Via Codex thread on the account pool; prompts in `assets/_prompts/`. |
| 5 | 2026-11-19 | Log all instructions in a sheet so work is not interrupted | done | This file. |
| 6 | 2026-11-19 | Test on Android phone and iPad with Expo Go (no emulator: too much RAM) | standing | Dev server in the "Expo dev server" bb terminal. |
| 7 | 2026-11-19 | Map buttons/pins to match the design (round icons, SVG pins + legend, New this week card) | parked | Offered, not chosen yet. |
| 8 | 2026-11-19 | App icon shows an owl; regenerate with the new guide character once approved | done (see #27) | `assets/brand/placeholder-app-icon.png` is a placeholder. |
| 9 | 2026-11-19 | Arabic: Expo Go logged "Layout direction could not be switched to rtl" | done (owner verified RTL on device) | Owner to retry after a full Expo Go restart. |
| 10 | 2026-11-19 | Map: Africa is badly positioned, move it down a little | done | Lowered 22 units; Mediterranean now visible. Needs device check. |
| 11 | 2026-11-19 | Map: two story-number indicators (chip badge + pin) — keep one | done | Kept the pin number; chip badge removed (count still read by screen readers). |
| 12 | 2026-11-19 | Map: clouds must float on top of the map, not under it | done | Clouds above continents, below pins; waves and boat stay on the ocean. |
| 13 | 2026-11-19 | Hide the top Android status bar (battery, notifications) | done | Hidden at runtime (expo-status-bar) and in app config (Android + iOS). |
| 14 | 2026-11-19 | Map: move Africa, North America and South America a little to the left | done | Shifted 20 units west; boat route moved to stay in the Atlantic. |
| 15 | 2026-11-19 | App icon: use more than one character and alternate them | done | Map-maker + traveller icon variants; splash shows the next one each launch. Store icon: owner picks at release. |
| 16 | 2026-11-19 | Guide characters: more detailed, close to realistic drawing | done | Both guides redrawn near-realistic (v2), same poses/frames; v1 kept in _masters. Icon variants still v1 style: regenerate if wanted. |
| 17 | 2026-11-19 | Phone log: "TypeError: Cannot read property 'length' of undefined" | done | Caused by the in-progress splash icon rotation (#15) reloading before splashIcons existed. |
| 18 | 2026-11-19 | Map scrolls horizontally on Android and vertically on iPad — looks bad | done | World adapts to the screen shape (no crop, no scroll); drag only in the zoomed continent view. |
| 19 | 2026-11-19 | Map: add a little bouncing effect to the continents | done | Staggered gentle hop + soft bounce landing per continent; still with reduce motion. |
| 20 | 2026-11-19 | Map: story count should be location pins — multiple pins, a different colour per continent | done | Teardrop pin per story (star when new), colour per continent, same-place stories fan out; pins bounce in. Continent-view pins unchanged. |
| 21 | 2026-11-19 | Age screen guide: waving looks bad; must not have an Arabic face; make it bigger | done | Renaissance explorer-cartographer (near-realistic), smooth 3-frame back-and-forth wave, ~88% of screen height. |
| 22 | 2026-11-19 | Map: the continent bouncing is a little much — reduce it and make it smooth | done | Half the height (2.5 px) and a slow sine float instead of a bounce. |
| 23 | 2026-11-19 | Settings → Language shows no character | done | Navigator guide now on Settings, pointing at the language cards. |
| 24 | 2026-11-19 | Language-screen guide: new character (not an Arabic face), bigger, smoother gesture | done | Young woman navigator-interpreter (~1500), near-realistic, smooth 3-frame point, ~86% of screen height. Traveller retired. |
| 25 | 2026-11-19 | iPad: "Cannot find native module 'ExpoAsset'" / "main has not been registered" | done | Project deps verified (expo install --check, expo-doctor 20/20). Expo Go iOS state after many reloads; Metro restarted with --clear; owner to force-quit Expo Go on iPad and reopen (update Expo Go if it persists). |
| 26 | 2026-11-19 | Android: make the language section smaller (no scrolling); order English, Spanish, French, Arabic | done | Compact cards (smaller text, padding, radio); Settings install ID on one line; order en, es, fr, ar. |
| 27 | 2026-11-19 | App icons: replace with the current guides (explorer + navigator) | done | Near-realistic explorer + navigator icons; splash alternates them. Store/home-screen icon set at release (needs a dev or store build). |
| 28 | 2026-11-19 | Splash: play the owner's video (splashScreen.mp4) | done | Full on first launch (tap to skip), short on later launches; silent 720p; localized title fades in over the end; borders accepted for the splash (owner). Adds expo-video (approved). |
| 29 | 2026-11-19 | Splash: the app icon doesn't look good over the video | done | Icon removed from the video splash (title only); static reduce-motion splash keeps it. |
| 30 | 2026-11-20 | Splash: play the full video on every launch, with a Skip button, and no "Atlas Tales / Learn History" | done | Full 6 s video every launch, Skip pill top corner (mirrors in Arabic), no title; short clip removed. |
| 31 | 2026-11-20 | Phase 4 (story player) approved | done (accepted 2026-11-29) | Steps 1–3 built (backend, logic, player + chapter break + end/quiz); owner device test next. |
| 32 | 2026-11-20 | Generate a 15–20 page test story; narration with Gemini TTS; images in a creative style | doing (narration 12/72, free-tier quota) | Paper-cut diorama style; Tariq ibn Ziyad 711; validator --test mode for short test stories. |
| 33 | 2026-11-20 | Follow-up: Arabic word-by-word text reveal in the player (BUILD_GUIDE §7.2) | done | Covered by #40 (word highlight, all languages incl. Arabic). |
| 34 | 2026-11-20 | Narration: use every free TTS model available (3.8 Flash, 3.8 Flash Lite, 3.1 Flash: 10 RPD / 3 RPM each) | doing | 2026-11-29: en, fr, es 18/18; ar 16/18 (pages 17–18 next quota reset). Re-uploaded. |
| 35 | 2026-11-20 | Map: story pins are badly placed on the world map (iPad and Android) | done | Africa and Europe paintings calibrated (6–8 control points, affine fit + local correction); world and continent views. Other continents: calibrate when they get stories. |
| 36 | 2026-11-20 | Story card: must not scroll; rounded corners on all 4 sides | done | Floating card, 4 corners, no scroll; chapters with minutes; "Continue chapter n" from saved progress. |
| 37 | 2026-11-20 | Player on phones: widest possible transcript with prev/next inside it; tap the picture to hide the controls; page-flip animation between images | done | Full-width card with arrows inside; tap art toggles controls; page-turn flip (direction follows story language, reverse when going back); crossfade within a page; reduce motion keeps crossfade. |
| 38 | 2026-11-20 | Suggestions / improvement ideas welcome | done | Proposed in chat 2026-11-20 (swipe to turn, word highlight, remember reader settings, guide intro, keep-awake, ambient music). |
| 39 | 2026-11-20 | Player: swipe the picture to turn pages (direction follows the story language) | done | |
| 40 | 2026-11-20 | Player: highlight words as they are read (karaoke follow-along) | done | |
| 41 | 2026-11-20 | Player: remember text size, show-text and story language | done | |
| 42 | 2026-11-20 | Player: guide intro on page 1 (design 7C) + guide face on guide pages | done | |
| 43 | 2026-11-20 | Player: keep the screen awake while narration plays (expo-keep-awake, approved) | done | |
| 44 | 2026-11-20 | Player: optional soft background music per story | parked | Needs music tracks (owner to provide or choose a licensed source); button and playback can follow. |
| 45 | 2026-11-20 | Android: transcript card is not centred (a little to the right) | done | Asymmetric safe-area inset from the camera cutout; use equal side margins. |
| 46 | 2026-11-20 | Player: show the text line by line (one sentence at a time) so the screen is not saturated | done | Current sentence only, follows the narration, fades in, word highlight inside; steady two-line height. |
| 47 | 2026-11-29 | R2 layout: stories/<slug>/cover.webp, images/1..N.webp, audio/AR|FR|ES|EN/<page>.m4a; migrate existing stories | done | Version tag ?v=<hash> in stored URLs for cache busting. |
| 48 | 2026-11-29 | Before launch: safe re-uploads of live stories (per-file retry, "incomplete" warning, staging folder then switch) | todo | Low risk now; do before real users. |
| 49 | 2026-11-29 | Phase 5 (offline) approved | done (accepted 2026-11-29) | Owner confirmed download, language switch and offline playback on device. |
| 50 | 2026-11-29 | Phase 5 test: downloaded story works fully offline, but narration does not play online | done | Half-downloaded prefetch files were picked up; now download to .part then rename, stream while in flight, one-time cache reset. Owner confirmed 2026-11-29. |
| 51 | 2026-11-29 | Offline: downloaded story plays without audio (size 8.2 MB looked like images only) | done | Size includes audio (~4.1 MB art + ~3.7 MB narration). Cause: remembered story language ≠ downloaded language; downloaded stories now open in the downloaded language. Owner confirmed 2026-11-29. |
| 52 | 2026-11-29 | Download in the app language; when the reader switches to another language, offer a small modal to download that language | done | Images stored once per story (shared); each extra language adds narration only. |
| 53 | 2026-11-29 | The app stays blocked after changing the language in the player | done | Native Modal opened while the language sheet's Modal was closing (invisible blocking layer on iOS). Offer is now an in-screen overlay shown after the sheet closes. Owner confirmed 2026-11-29. |
| 54 | 2026-11-29 | Retest passed (audio, language switch, download): close Phase 5 and move on to Phase 6 | done | Phase 5 closed; Phase 6 plan sent for approval. |
| 55 | 2026-11-29 | Phase 6 (engagement) approved: build step by step and explain each step | doing | Defaults: passport share moves to Phase 7 (parent gate); streak checked by tests (no dev date switch); stamp art generated in the screens step. |
| 56 | 2026-11-29 | Passport must look like a real passport: booklet pages and stamp prints | doing (mockup approved) | Phase 6 step 3: paper booklet with security-pattern pages, rubber-stamp ink prints (slight angle, ink colours, place + date drawn in code, never in the image). |
| 57 | 2026-11-29 | Smooth animation of the achievement being printed (stamped) into the passport | doing | Rubber stamp presses the print onto the page after "Add to my passport"; reduce motion shows the print directly. |
| 58 | 2026-11-30 | Commit and push; continue tomorrow | done | Phase 6 step 3 checkpoint pushed; remaining step 3 work listed in HANDOFF. |
| 59 | 2026-11-30 | Finish the remaining test-story narration (Arabic pages 17–18) | done | Arabic 18/18; all 72 narrations uploaded (test-tariq-711). |
| 60 | 2026-11-30 | New story on another continent: GPT images + one JSON with the 4-language script; owner records and delivers the audio folder later | waiting for owner audio | Zheng He (Asia, 1405–1433): content/zheng-he-1405/story.json. Audio: audio/{en,fr,es,ar}/1..40.m4a. |
| 61 | 2026-11-30 | Make the Zheng He story longer: 40 pages | done | 40 pages / 3 chapters / ~42 images (STORY_SPEC 40-page variant); full story, no longer a test- story. Images already made are reused. 42 images + cover + passport stamp done. |
| 62 | 2026-11-30 | Zheng He audio delivered for en and ar; es and fr later | doing (en+ar live) | WAV masters in _wav/, converted to M4A (AAC 80k mono); fr/es are silent placeholders until delivered. Uploaded to dev (40 pages, 42 images). |
| 63 | 2026-11-30 | Restart the dev server and show the terminal | done | |
| 64 | 2026-11-30 | Owner tested Zheng He (en/ar): fine | done | |
| 65 | 2026-11-30 | Which phase are we in? Make another story in parallel: images only, owner records the audio | doing | Mansa Musa (Africa, 1324): first story on the Africa page of the passport. |
| 66 | 2026-11-30 | (Phase 6 check) future-dated story stays hidden until its date | doing | placeholder-release-check uploaded with release 2026-12-01: hidden on 30 Nov (verified on the server); should appear by itself at 00:00 UTC with the New badge. Owner to check the map tomorrow, then Phase 6 can close. |
| 67 | 2026-11-30 | Can page turns in stories and the passport look like a real physical paper flip? | question | Answered in chat: yes, options proposed; waiting for owner choice. |
| 68 | 2026-11-30 | Will Skia page curl slow the app in production? | question | Answered: only active during a turn; main cost is app size (a few MB); plan to measure on the mid-range Android before adopting. |
| 69 | 2026-11-30 | Approved: realistic page curl with React Native Skia; start with the passport, measure on the mid-range Android, then stories | doing | Passport done (arrows + drag, RTL, reduce motion = instant). Owner device test + FPS check pending; then stories. |
| 70 | 2026-11-30 | Remove the placeholder stories | done | New `pnpm story:remove <slug>` (Convex + R2). placeholder-one, placeholder-two, placeholder-release-check removed; local folders deleted. |
| 71 | 2026-11-30 | Plan: two stories per continent once this step is finished | todo | |
| 72 | 2026-11-30 | Never push story content to GitHub; content/ stays local (owner will move it to another project later); story assets live in Cloudflare R2 | done | content/ git-ignored and untracked (files kept locally). Older commits still contain earlier story.json files. |
| 73 | 2026-11-30 | Stop and restart the dev server | done | |
| 74 | 2026-11-30 | Page curl works on iPad but not on Android | doing | |
| 75 | 2026-11-30 | Passport page curl now works (Android after full restart); apply the page curl to story page turns | done (owner test pending) | Story art curls like paper (art loaded into Skia, paper back); falls back to the hinged flip if the art is not ready in 1.5 s. |
| 76 | 2026-11-30 | Quizzes show only in English; they must follow the language the reader uses | done | End screen (stamp award, fun fact, quiz, score, up next) now uses the story language the reader listened in, not the app language. |
| 77 | 2026-11-30 | Slow down the page flip; make it sometimes diagonal like a real flip | done (owner test pending) | Passport 1.1 s, stories 1.3 s. Fold can be diagonal (page lifted by a corner) and straightens as it lands; a third of turns straight; in the passport the corner follows where the finger grabs. |
| 78 | 2026-11-30 | Android: story page curl sometimes falls back ("art not ready in time") | done (owner test pending) | Next and previous pages' art decoded in advance; loaded from the phone's image cache before the network. |
| 79 | 2026-11-30 | Story curl works on Android now; remove the page-turn terminal logs | done | Success logs removed; a warning still appears only if a turn has to fall back. |
| 80 | 2026-11-30 | What is the next step? | done | Answered: close Phase 6 (release-date check), then Phase 7 plan; stories continue in parallel. |
| 81 | 2026-11-30 | Focus on stories now (two per continent, images + script; owner records audio); Phase 7 later as planned | doing | |
| 82 | 2026-11-30 | Approved 7-story slate: Al-Idrisi (Palermo 1154), House of Wisdom (Baghdad c.830), Ibn Battuta (Tangier 1325), Tenochtitlan (1325), Inca chasquis & Machu Picchu (c.1450), Polynesian wayfinders (c.1000), first canoes to Aotearoa (c.1300) | done (audio pending) | Scripts done: tenochtitlan-1325, machu-picchu-1450, wayfinders-1000 (40 pages, 4 languages, recording scripts in content/<slug>/script/). Images: Tenochtitlan and Machu Picchu in progress. |
| 83 | 2026-11-30 | Stories must be interesting and nice (gripping, not textbook) | doing | Applied to every new script: cold-open drama, a hero with a goal, cliffhangers, kid-level humour, wonder. |
| 84 | 2026-11-30 | Upload Mansa Musa now with release 2026-12-01 (silent placeholders until owner audio) to close the Phase 6 release check | doing | Uploaded; hidden on 30 Nov (verified). Owner to confirm it appears on 1 Dec with the New badge. |
| 85 | 2026-11-30 | Image-generation limit probably reached: save a checkpoint | done | Status of every story recorded in HANDOFF; no new image threads started. |
| 86 | 2026-11-30 | Stories must be real (true history) and fun for all age categories | done | Standing rule for every script: facts from reputable sources, legends/disputed points labelled; a hook and humour for kids, surprising details and real sources for adults. Saved in memory. |
| 87 | 2026-12-01 | Continue (stories) | done | All 7 planned scripts written (Ibn Battuta and Al-Idrisi added). Mansa Musa released on schedule (1 Dec 00:00 UTC). Images resume when the limit allows. |
| 88 | 2026-12-01 | Quota reset: resume image generation | done | aotearoa-1300 first (4 threads), then house-of-wisdom, ibn-battuta, al-idrisi; plus machu img-36 fix. |
| 89 | 2026-12-01 | When the image model stops generating (limit), stop and leave a checkpoint to continue later | done | Rule saved in memory; content/_generators/resume-art.sh <slug> redraws only the missing images; HANDOFF lists status. |
| 90 | 2026-12-05 | Continue where we left (session restarted) | done | Al-Idrisi images finished (resume-art.sh); all 10 stories have pictures and stamps. Fixed a date-dependent streak test. |
| 91 | 2026-12-06 | Antarctica looks distorted on the map: explain | done | Square painting stretched into a 6:1 strip on the world view. |
| 92 | 2026-12-06 | Fix distorted Antarctica: keep proportions now, then a new wide painting for the world map | done (owner check pending) | New wide painting (assets/map/placeholder-antarctica-wide.webp, prompt in assets/_prompts) drawn at its own proportions on the world map; continent view keeps the original. |
| 93 | 2026-12-06 | When finished, run the server to test | done | Expo dev server restarted on 8082. |
| 94 | 2026-12-06 | Future stories must not be only Arab and Islamic history: more varied cultures | done | Standing rule (memory + STORY rule); diverse ideas list proposed in chat. |
| 95 | 2026-12-06 | Generate new stories one by one until the image quota runs out; audio left to owner; use a different illustration style per story | done (list complete) | From the varied list (#94). Order: Terracotta Army (ink-wash, done), Tutankhamun (art-deco gouache, done), Leonardo (sepia sketchbook, done), Vikings/Vinland (woodcut, done), Maya/Pakal (cut-paper, done), Aboriginal Australia/Budj Bim (oil pastel, done), Great Zimbabwe (claymation, done), Hokusai (ukiyo-e, done), Apollo 11 (retro space-age, done). Batch complete. |
| 96 | 2026-12-06 | Be careful with the information and the quality of each story script in all languages | done (standing rule) | Standing rule: every new story gets a fact check against sources plus a line-by-line language review (en/fr/es/ar) before its art starts. |
| 97 | 2026-12-06 | Continue from where we started (keep generating stories) | done | Continuing #95: Leonardo (art in progress), then Vikings/Vinland (script written, in review). Vinland moved before Maya to avoid two boy-king tomb stories in a row. |
| 98 | 2026-12-06 | Authentication so a user keeps their data when switching devices (Google or email) | doing (step 1 email code built) | Owner chose: email code + Google + Sign in with Apple (iOS). BUILD_GUIDE 7.8 already plans an optional parent login by email code (Resend) that links the anonymous install and migrates progress/stamps/streaks. Google is new (needs Convex Auth + Google OAuth); on iOS Apple then requires Sign in with Apple too (guideline 4.8). Plan proposed in chat, waiting for approval. |
| 99 | 2026-12-07 | Approve the sign-in plan; start with email code (then Apple, then Google) | done (step 1) | Email-code sign-in, merge, sign-out, delete account and parent gate built and tested; deployed to dev. Waiting for Resend key + sender to test on a phone. |
| 100 | 2026-12-07 | Give a secure input to paste the Resend API key; explain where the sender (AUTH_EMAIL_FROM) comes from | done | Secure bb form wrote RESEND_API_KEY + AUTH_EMAIL_FROM to .env.local (git-ignored) and both were set on Convex dev (verified equal without displaying). Sender must be onboarding@resend.dev (tests to the Resend account email only) or an address on a domain verified in Resend. |
| 101 | 2026-12-07 | How to add a sender ("from") email in Resend | done | Explained: Resend has no per-address setup; verify the domain motkan.com (Domains → Add domain → DNS records), then any @motkan.com address can send. |
| 102 | 2026-12-07 | Use Resend's test sender for now | done | AUTH_EMAIL_FROM set to "Atlas Tales <onboarding@resend.dev>" on Convex dev and in .env.local. Test codes only reach the email of the Resend account; switch to @motkan.com after the domain is verified. |
| 103 | 2026-12-07 | How many stories exist now? (authentication paused, owner returns to it later) | done | Count given in chat; auth step 1 parked until owner is back (#98). |
| 104 | 2026-12-07 | Analytics: what consumes the most Claude tokens when creating a story? | done | Breakdown and savings ideas given in chat (script writing in 4 languages, review agent, fix lists, context). |
