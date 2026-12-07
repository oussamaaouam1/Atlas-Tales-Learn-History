# Content pipeline

Use `pnpm story:fixture placeholder-one` to generate a synthetic 32-page,
three-chapter story with 40 WebP images and silent audio in all four languages.
These fixtures are labelled as test content, not historical stories.

- `pnpm story:validate content/placeholder-one`: validate JSON and referenced files.
- `pnpm story:upload content/placeholder-one [--release YYYY-MM-DD]`: upload to the
  R2 bucket and Convex deployment configured in `.env.local`. Dates are midnight UTC.
  Without a date the story is immediately available.

The uploader reads actual narration durations and writes this layout to R2 (owner decision, 2026-11-29):

```
stories/<slug>/cover.webp
stories/<slug>/images/1.webp … N.webp        (story order: page, then order on the page)
stories/<slug>/audio/AR|FR|ES|EN/<page>.m4a
```

Stored URLs carry a short content version (`?v=<hash>`), so a re-uploaded file loads fresh even
though its name stays the same. Metadata is committed in one authenticated mutation after every
file is uploaded; afterwards the uploader deletes any other objects under that story's folder
(for example older layouts). Repeat uploads preserve the story ID and replace its pages, images
and release row. Short test stories need `--test` and a `test-` slug.

`CONVEX_ADMIN_KEY` must match between `.env.local` and the target Convex deployment.
Never expose this key or R2 credentials through EXPO_PUBLIC variables.

Map results are paginated. Story reads return at most 40 pages and 60 images.
Drafts and future releases are excluded. A scheduled internal mutation enables a
release using server time; client clocks cannot bypass this. Pro early-access
entitlement enforcement is deferred to the monetization phase; until then early
content remains inaccessible to everyone.

The fixture generator copies a bundled two-second AAC/M4A silent file. It does not
require an audio encoder at runtime. Real stories still require factual review
and professionally prepared media; passing structural validation does not certify
historical accuracy.

## Artwork workflow
The owner authorizes GPT image generation for app artwork whenever useful. Follow
the Claude Design reference, keep UI/text in code, save prompts in assets/_prompts,
and use placeholder-* names for drafts. Full-screen art is landscape 16:9;
character cutouts use transparency. Pipeline fixtures deliberately use simple
solid-colour images and silent audio.

Run `node --env-file=.env.local --import tsx scripts/verifyFixtureStories.ts`
after uploading both fixtures to check the live story counts and sample CDN files.
When configuring the admin key on Windows, prefer a dotenv file with
`convex env set --from-file <file>`: piping with PowerShell can append a newline
to the secret. Keep that temporary file outside Git and remove it afterward.

## Where story content lives (owner, 2026-11-30, BACKLOG #72)
- `content/<slug>/` (story.json, scripts, images, audio, masters) stays **only on the owner's PC**. It is git-ignored and never pushed; the owner will move it to another project later.
- Published media lives in **Cloudflare R2** (`stories/<slug>/…`); Convex holds the story data and the R2 URLs.
- Remove a story from the app and R2: `pnpm story:remove <slug>` (local `content/` is not touched).
- Plan (BACKLOG #71): two stories per continent.

## Token-saving story workflow (owner, 2026-12-07, BACKLOG #105)

The full procedure, with the agent prompt templates, is in `content/_generators/PIPELINE.md` (local, like all story content). In short:

1. Write the story in **English only** (`E('…')` in the generator); the builder copies English as a placeholder and prints `UNTRANSLATED` until step 4.
2. **Fact review on English** using the compact `_review-en.json` (no repeated image-prompt boilerplate: about 80% smaller than story.json). The reviewer writes a fix file instead of a long report.
3. `node content/_generators/apply-fixes.cjs <slug> <fixes.json>` applies fixes automatically (generator text or `translations.json` by path) and lists anything it could not apply.
4. **Translation** by a cheaper model into `content/<slug>/translations.json`; the builder merges it.
5. **Language check** by a cheaper model on the compact `_review-lang.json` (about 60% smaller), returned as a fix file and applied the same way.
6. Art, conversion and stamp as before. Agents reply with short summaries; ideally each story runs in a fresh session or one delegated agent.

Old stories (all four languages inside the generator via `L(…)`) still build byte-for-byte the same.
