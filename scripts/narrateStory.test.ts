import { describe, expect, test } from 'vitest';

import {
  FLASH_LITE_TTS,
  FLASH_TTS,
  KeyPool,
  parseSpoken,
  spokenText,
  errorMessage,
  quotaLine,
  parseCuts,
  formatPauses,
  checkSlot,
  DEFAULT_CHECK_MODEL,
  FALLBACK_CHECK_MODEL,
  keysFromEnv,
  MODEL_BY_LANG,
  NARRATION_TEMPO,
  newLock,
  endsWithLastWords,
  startsWithFirstWords,
  parsePageList,
  tempoFilter,
  audioFromResponse,
  ffmpegInput,
  isDailyQuota,
  isWav,
  parseSilences,
  planBatches,
  rejectsStyle,
  retryDelaySeconds,
  splitDuration,
  snapSpans,
  LEGACY_STYLE,
  loudnormSecondPass,
  parseLoudnorm,
  PEAK_GUARD,
  STORY_STYLE,
  toSeconds,
  transcriptMatches,
  normalizeWords,
  ttsRequest,
  VOICE_BY_LANG,
} from './narrateStory';

describe('Gemini TTS narration helpers', () => {
  test('builds an Interactions request with the chosen voice and a short all-ages style note', () => {
    const body = ttsRequest('Hello, explorer!', VOICE_BY_LANG.en, STORY_STYLE, 'gemini-3.8-flash-tts');
    expect(body.model).toBe('gemini-3.8-flash-tts');
    expect(body.generation_config.speech_config[0]!.voice).toBe(VOICE_BY_LANG.en);
    expect(body.input[0]!.content[0]!.text).toBe('Hello, explorer!');
    expect(body.input[0]!.content[0]!.annotations[0]!.style.length).toBeLessThan(90);
    expect(body.response_format.type).toBe('audio');
    // The app is for all ages (owner, BACKLOG #106): no "for children" in the style notes.
    for (const style of [STORY_STYLE, LEGACY_STYLE]) expect(style).not.toMatch(/child/i);
  });
  test('reads the last audio item from the model_output step', () => {
    const json = {
      steps: [
        { type: 'user_input', content: [{ type: 'text' }] },
        { type: 'model_output', content: [{ type: 'audio', data: 'AAA' }, { type: 'audio', data: 'BBB' }] },
      ],
    };
    expect(audioFromResponse(json)).toBe('BBB');
    expect(audioFromResponse({ steps: [] })).toBeNull();
  });

  test('honours server retry delays and spots daily quotas', () => {
    expect(retryDelaySeconds('{"retryDelay": "31s"}', null)).toBe(31);
    expect(retryDelaySeconds('', '12')).toBe(12);
    expect(retryDelaySeconds('nothing', null)).toBeNull();
    expect(isDailyQuota('GenerateRequestsPerDayPerProjectPerModel')).toBe(true);
    expect(isDailyQuota('GenerateRequestsPerMinutePerProjectPerModel')).toBe(false);
  });

  test('falls back to a plain transcript for models that reject style notes', () => {
    expect(rejectsStyle(400, '{"message":"Speech metadata is not supported for this model."}')).toBe(true);
    expect(rejectsStyle(400, 'Speech annotations are not supported for model x')).toBe(true);
    expect(rejectsStyle(429, 'Speech metadata is not supported')).toBe(false);
    expect(ttsRequest('Hi', 'Sulafat', STORY_STYLE, 'm', false).input[0]!.content[0]!.annotations).toEqual([]);
  });

  test('converts WAV or raw 24 kHz PCM', () => {
    const wav = Buffer.from('RIFF....WAVEfmt ', 'ascii');
    const raw = Buffer.alloc(16);
    expect(isWav(wav)).toBe(true);
    expect(isWav(raw)).toBe(false);
    expect(ffmpegInput(wav, 'a.wav')).toEqual(['-i', 'a.wav']);
    expect(ffmpegInput(raw, 'a.wav')).toEqual(['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'a.wav']);
  });

  test('splits page narration across its images', () => {
    expect(splitDuration(24, 2)).toEqual([12, 12]);
    expect(splitDuration(20, 1)).toEqual([20]);
    expect(splitDuration(0.4, 1)).toEqual([0.5]);
    expect(splitDuration(10, 0)).toEqual([]);
  });

  test('groups consecutive pages of one chapter into batches under the character limit', () => {
    const pages = [
      { page: 1, chapter: 1, chars: 300 },
      { page: 2, chapter: 1, chars: 300 },
      { page: 3, chapter: 1, chars: 300 },
      { page: 4, chapter: 2, chars: 300 },
      { page: 6, chapter: 2, chars: 300 },
      { page: 7, chapter: 2, chars: 5000 },
    ];
    expect(planBatches(pages, 650)).toEqual([[1, 2], [3], [4], [6], [7]]);
    expect(planBatches(pages, 10000)).toEqual([[1, 2, 3], [4], [6, 7]]);
    expect(planBatches([], 1000)).toEqual([]);
  });

  test('reads pauses from ffmpeg silencedetect output', () => {
    const log = [
      '[silencedetect @ 0x1] silence_start: -0.002',
      '[silencedetect @ 0x1] silence_end: 0.41 | silence_duration: 0.41',
      '[silencedetect @ 0x1] silence_start: 10.2',
      '[silencedetect @ 0x1] silence_end: 11.9 | silence_duration: 1.7',
    ].join('\n');
    expect(parseSilences(log)).toEqual([
      { start: 0, end: 0.41 },
      { start: 10.2, end: 11.9 },
    ]);
  });

  test('reads model timestamps in seconds or clock format', () => {
    expect(toSeconds(12.5)).toBe(12.5);
    expect(toSeconds('12.5')).toBe(12.5);
    expect(toSeconds('1:02.5')).toBe(62.5);
    expect(toSeconds('01:00:03')).toBe(3603);
    expect(toSeconds('soon')).toBeNaN();
  });

  test('snaps located page starts to the nearest pause so cuts land in silence', () => {
    // Pauses after sentences: page 2 really starts at 10.0 (after the pause 9.4-10.0); the model said 10.4.
    const silences = [
      { start: 4, end: 4.5 },
      { start: 9.4, end: 10.0 },
      { start: 15, end: 15.6 },
      { start: 29.6, end: 30 },
    ];
    const spans = snapSpans([0.1, 10.4], 29.5, silences, 30);
    expect(spans).toHaveLength(2);
    expect(spans![0]!.from).toBe(0);
    expect(spans![0]!.to).toBeCloseTo(9.7);
    expect(spans![1]!.from).toBeCloseTo(9.75);
    expect(spans![1]!.to).toBe(30); // last page: to the real end of the audio (Astra, Zheng He FR p27)
    // The first page always starts at 0, even when the model locates it late (Astra, Zheng He ES p28).
    expect(snapSpans([4.6, 10.2], 29.5, silences, 30)![0]!.from).toBe(0);
    // Times out of order or missing: no split.
    expect(snapSpans([5, 3], 29, silences, 30)).toBeNull();
    expect(snapSpans([0, Number.NaN], 29, silences, 30)).toBeNull();
  });

  test('normalizes words across languages (accents, Arabic diacritics and letter forms)', () => {
    expect(normalizeWords('Élan, déjà-vu!')).toEqual(['elan', 'deja', 'vu']);
    expect(normalizeWords('مرحبًا أيها المستكشف')).toEqual(normalizeWords('مرحبا ايها المستكشف'));
    expect(normalizeWords('مدرسة')).toEqual(normalizeWords('مدرسه'));
  });

  test('spots a page whose audio starts with the previous page\'s last sentence (owner, #123)', () => {
    const page5 =
      'Baghdad was a city of words. Along one famous street, the market of the booksellers, there were said to be more than a hundred shops selling books and paper. Copyists sat writing all day, poets recited their verses, and people of many faiths and languages met to trade, argue and learn.';
    const good = page5.replace('more than a hundred', 'more than 100');
    const shifted = 'And quite confusing if you were looking for the corner shop: there were no corners! ' + page5;
    const cutShort = page5.replace(', and people of many faiths and languages met to trade, argue and learn.', '.');
    const page4 = 'Fair for everybody, and quite confusing if you were looking for the corner shop: there were no corners!';
    expect(transcriptMatches(page5, good, page4)).toBe(true);
    expect(transcriptMatches(page5, shifted, page4)).toBe(false);
    // A page cut short shows up on the NEXT page, which then starts with the moved words (the checker
    // redoes both pages).
    const page6 = 'The caliph Harun al-Rashid ruled from this city of wonders and sent gifts far and wide.';
    expect(cutShort).not.toBe(page5);
    expect(transcriptMatches(page6, 'and people of many faiths and languages met to trade, argue and learn. ' + page6, page5)).toBe(false);
    expect(transcriptMatches(page5, '', page4)).toBe(false);
  });

  test('tolerates numbers spoken as words but still catches a neighbour sentence (page 36 case)', () => {
    const page36 =
      'Try this: multiply four hundred and ninety-five by seventy-two. Easy with our numbers. Now try it in Roman numerals: CDXCV times LXXII. Good luck! That is why the numbers explained in Baghdad conquered the world.';
    const prev = 'Merchants soon saw how much easier they were, and little by little they replaced Roman numerals.';
    const next = 'Many everyday words travelled the same road from Arabic: algebra and algorithm.';
    const heard = 'Try this: multiply 495 by 72. Easy with our numbers. Now try it in Roman numerals: CDXCV * LXXII. Good luck! That is why the numbers explained in Baghdad conquered the world.';
    expect(transcriptMatches(page36, heard, prev, next)).toBe(true);
    expect(transcriptMatches(page36, 'and little by little they replaced Roman numerals. ' + heard, prev, next)).toBe(false);
    expect(transcriptMatches(page36, heard + ' Many everyday words travelled the same road', prev, next)).toBe(false);
  });
});

describe('free keys and models (owner, #136)', () => {
  test('keys come in order GEMINI_API_KEY, _2, _3, ignoring blanks and duplicates', () => {
    expect(keysFromEnv({ GEMINI_API_KEY_2: 'b', OTHER: 'x', GEMINI_API_KEY: 'a', GEMINI_API_KEY_3: ' ', GEMINI_API_KEY_10: 'a' })).toEqual(['a', 'b']);
    expect(() => new KeyPool([])).toThrow(/GEMINI_API_KEY/);
  });
  test('a key out of daily quota is skipped for that model only', () => {
    const pool = new KeyPool(['k1', 'k2']);
    pool.spend(0, FLASH_TTS);
    expect(pool.available(FLASH_TTS).map((k) => k.index)).toEqual([1]);
    expect(pool.available(FLASH_LITE_TTS).map((k) => k.index)).toEqual([0, 1]);
    pool.spend(1, FLASH_TTS);
    expect(pool.available(FLASH_TTS)).toEqual([]);
  });
  test('the backup text model is used only when the main one is used up on every key', () => {
    const pool = new KeyPool(['k1', 'k2']);
    const models = [DEFAULT_CHECK_MODEL, FALLBACK_CHECK_MODEL];
    expect(checkSlot(pool, models)).toEqual({ model: DEFAULT_CHECK_MODEL, key: 'k1', index: 0 });
    pool.spend(0, DEFAULT_CHECK_MODEL);
    expect(checkSlot(pool, models)).toEqual({ model: DEFAULT_CHECK_MODEL, key: 'k2', index: 1 });
    pool.spend(1, DEFAULT_CHECK_MODEL);
    expect(checkSlot(pool, models)).toEqual({ model: FALLBACK_CHECK_MODEL, key: 'k1', index: 0 });
    expect(checkSlot(pool, [DEFAULT_CHECK_MODEL])).toBeNull();
    pool.spend(0, FALLBACK_CHECK_MODEL);
    pool.spend(1, FALLBACK_CHECK_MODEL);
    expect(checkSlot(pool, models)).toBeNull();
  });
  test('keys take turns request by request, skipping a key out of quota', () => {
    const pool = new KeyPool(['k1', 'k2']);
    const first = () => pool.inTurn(FLASH_TTS)[0]!.index;
    expect([first(), first(), first()]).toEqual([0, 1, 0]);
    expect(pool.inTurn(FLASH_TTS).map((k) => k.index)).toEqual([1, 0]);
    expect(pool.inTurn(FLASH_LITE_TTS)[0]!.index).toBe(0);
    pool.spend(0, FLASH_TTS);
    expect([first(), first()]).toEqual([1, 1]);
  });
  test('key rotation carries over between runs, and --start-key picks the next key', () => {
    const a = new KeyPool(['k1', 'k2']);
    a.inTurn(FLASH_TTS);
    const b = new KeyPool(['k1', 'k2'], a.turnState());
    expect(b.inTurn(FLASH_TTS)[0]!.index).toBe(1);
    const c = new KeyPool(['k1', 'k2'], { [FLASH_TTS]: -1 });
    expect(c.inTurn(FLASH_TTS)[0]!.index).toBe(0);
    c.startAt(2, [FLASH_TTS, FLASH_LITE_TTS]);
    expect([c.inTurn(FLASH_TTS)[0]!.index, c.inTurn(FLASH_LITE_TTS)[0]!.index]).toEqual([1, 1]);
    expect(() => c.startAt(3, [FLASH_TTS])).toThrow(/start-key/);
  });
  test('a daily limit is reported with status, model, key, time and the API message', () => {
    const body = JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota,\n please check your plan.' } });
    expect(errorMessage(body)).toBe('You exceeded your current quota, please check your plan.');
    expect(errorMessage('plain text')).toBe('plain text');
    expect(quotaLine(FLASH_TTS, 1, new Date('2026-12-17T14:02:11.123Z'), 'quota')).toBe(`HTTP 429 daily limit: ${FLASH_TTS}, key 2, 2026-12-17T14:02:11Z: quota`);
  });
  test('keys never appear in messages', () => {
    const pool = new KeyPool(['AIzaSECRET1', 'AIzaSECRET2']);
    expect(pool.redact('failed for AIzaSECRET2 and AIzaSECRET1')).toBe('failed for [key] and [key]');
  });
  test('Arabic is recorded on 3.8 Flash; the other languages on 3.8 Flash Lite', () => {
    expect(MODEL_BY_LANG.ar).toBe(FLASH_TTS);
    expect([MODEL_BY_LANG.en, MODEL_BY_LANG.fr, MODEL_BY_LANG.es]).toEqual([FLASH_LITE_TTS, FLASH_LITE_TTS, FLASH_LITE_TTS]);
  });
  test('a story-language already recorded keeps the model it was made with', () => {
    expect(newLock('en', true)).toEqual({ model: FLASH_TTS, voice: 'Sulafat', tempo: 1, style: LEGACY_STYLE });
    expect(newLock('fr', false, 'Achird')).toEqual({ model: FLASH_LITE_TTS, voice: 'Achird', tempo: NARRATION_TEMPO, style: STORY_STYLE });
    expect(newLock('ar', false)).toEqual({ model: FLASH_TTS, voice: 'Schedar', tempo: NARRATION_TEMPO, style: STORY_STYLE });
  });
});

describe('narration speed (owner, #137)', () => {
  test('new recordings are slowed to 85% with the pitch kept (atempo); normal speed adds no filter', () => {
    expect(NARRATION_TEMPO).toBe(0.85);
    expect(tempoFilter(0.85)).toEqual(['-af', 'atempo=0.85']);
    expect(tempoFilter(1)).toEqual([]);
  });
});

describe('voices, style and loudness (owner, #139)', () => {
  test('one voice per language, as chosen', () => {
    expect(VOICE_BY_LANG).toEqual({ en: 'Sulafat', fr: 'Vindemiatrix', es: 'Achird', ar: 'Schedar' });
  });
  test('the style note is short and calm', () => {
    expect(STORY_STYLE).toBe('warm, clear storytelling, unhurried, quiet wonder');
    expect(STORY_STYLE).not.toMatch(/lively|smile/);
  });
  test('reads loudnorm measurements and builds a linear second pass', () => {
    const stderr = '[Parsed_loudnorm_0 @ 0x1]\n{\n\t"input_i" : "-23.40",\n\t"input_tp" : "-0.20",\n\t"input_lra" : "5.10",\n\t"input_thresh" : "-33.60",\n\t"output_i" : "-18.0",\n\t"target_offset" : "0.30"\n}';
    const m = parseLoudnorm(stderr.replace(/\\n/g, '\n').replace(/\\t/g, '\t'));
    expect(m).not.toBeNull();
    expect(loudnormSecondPass(m!)).toBe('loudnorm=I=-18:TP=-1.5:LRA=11:measured_I=-23.40:measured_TP=-0.20:measured_LRA=5.10:measured_thresh=-33.60:offset=0.30:linear=true');
    expect(parseLoudnorm('no json here')).toBeNull();
    // Final peak guard limits at -2.5 dB on 4x oversampled audio (true peaks), then back to 24 kHz.
    expect(PEAK_GUARD).toMatch(/^aresample=96000,alimiter=limit=0\.75.*aresample=24000$/);
  });
});

describe('cut endings (Astra, Zheng He FR page 27)', () => {
  const page27 = "Alors la flotte leva l'ancre et, poussée par la mousson, met le cap à l'ouest.";
  test('a page missing its final words fails, even when most of the text is there', () => {
    expect(transcriptMatches(page27, "Alors la flotte leva l'ancre et, poussée par la mousson, met le cap")).toBe(false);
    expect(endsWithLastWords(normalizeWords(page27), normalizeWords('poussée par la mousson, met le cap'))).toBe(false);
  });
  test('the complete page still passes', () => {
    expect(transcriptMatches(page27, "Alors la flotte leva l'ancre et poussée par la mousson met le cap à l'ouest")).toBe(true);
  });
  test('a page ending with a number keeps the number-tolerant rule', () => {
    expect(endsWithLastWords(normalizeWords('Il arriva en 1405'), normalizeWords('il arriva en mille quatre cent cinq'))).toBe(true);
  });
  test('the last page of a batch runs to the real end of the audio', () => {
    // Model says speech ends at 19.0 s, a pause at 18.6-19.4 s; the audio really ends at 21.0 s.
    const spans = snapSpans([0, 10], 19.0, [{ start: 9.6, end: 10.1 }, { start: 18.6, end: 19.4 }], 21.0)!;
    expect(spans.at(-1)!.to).toBe(21.0);
  });
  test('redo page lists', () => {
    expect(parsePageList('27', 40)).toEqual([27]);
    expect(parsePageList('30,25-27', 40)).toEqual([25, 26, 27, 30]);
    expect(parsePageList('39-45', 40)).toEqual([39, 40]);
  });
});

describe('cut openings (Astra, Zheng He ES page 28)', () => {
  const page28 = 'En el cuarto viaje, la flota llegó más lejos que nunca.';
  test('a page missing its first words fails', () => {
    expect(transcriptMatches(page28, 'la flota llegó más lejos que nunca')).toBe(false);
    expect(startsWithFirstWords(normalizeWords(page28), normalizeWords('viaje la flota llegó'))).toBe(false);
  });
  test('the complete page passes; a page starting with a number is exempt', () => {
    expect(transcriptMatches(page28, 'En el cuarto viaje la flota llegó más lejos que nunca')).toBe(true);
    expect(startsWithFirstWords(normalizeWords('1405: la flota zarpa'), normalizeWords('mil cuatrocientos cinco la flota zarpa'))).toBe(true);
  });
});

describe('offline cuts (TTS-only, #146)', () => {
  test('a cuts file names a kept recording, its consecutive pages and one start per page', () => {
    expect(parseCuts({ lang: 'ar', batches: [{ recording: 'b14-20', pages: [14, 15, 16], starts: [0, '0:41.2', 80] }] }, 40)).toEqual({
      lang: 'ar',
      batches: [{ recording: 'b14-20', pages: [14, 15, 16], starts: [0, 41.2, 80] }],
    });
  });
  test('an end stops the last listed page early (later pages re-recorded)', () => {
    expect(parseCuts({ lang: 'ar', batches: [{ recording: 'b14-20', pages: [14, 15], starts: [0, 40], end: 81.5 }] }, 40).batches[0]!.end).toBe(81.5);
    expect(() => parseCuts({ lang: 'ar', batches: [{ recording: 'b14-20', pages: [14, 15], starts: [0, 40], end: 30 }] }, 40)).toThrow(/end/);
  });
  test('without starts a batch is only prepared for review', () => {
    expect(parseCuts({ lang: 'fr', batches: [{ recording: 'b1-3', pages: [1, 2, 3] }] }, 40).batches[0]).toEqual({ recording: 'b1-3', pages: [1, 2, 3] });
    expect(parseCuts({ lang: 'fr', batches: [{ recording: 'b1-3', pages: [1, 2, 3], starts: [] }] }, 40).batches[0]!.starts).toBeUndefined();
  });
  test('bad cuts files are refused before anything is cut', () => {
    const one = (b: object, lang = 'ar') => () => parseCuts({ lang, batches: [b] }, 40);
    expect(one({ recording: 'b1-2', pages: [1, 2] }, 'de')).toThrow(/lang/);
    expect(() => parseCuts({ lang: 'ar', batches: [] }, 40)).toThrow(/batches/);
    expect(one({ recording: '../x', pages: [1] })).toThrow(/recording/);
    expect(one({ recording: 'b1-2', pages: [1, 3] })).toThrow(/consecutive/);
    expect(one({ recording: 'b40-41', pages: [40, 41] })).toThrow(/page numbers/);
    expect(one({ recording: 'b1-2', pages: [1, 2], starts: [0] })).toThrow(/one time per page/);
    expect(one({ recording: 'b1-2', pages: [1, 2], starts: [5, 3] })).toThrow(/increasing/);
    expect(one({ recording: 'b1-2', pages: [1, 2], starts: [0, 'soon'] })).toThrow(/increasing/);
  });
  test('pauses are listed for the reviewer', () => {
    expect(formatPauses([{ start: 12.314, end: 13.05 }, { start: 40, end: 41.2 }])).toBe('12.31–13.05, 40.00–41.20');
    expect(formatPauses([])).toBe('none found');
  });
});

describe('spoken text overrides (#159)', () => {
  const story = { pages: [{ text: { en: ' One ', fr: 'Un', es: 'Uno', ar: 'واحد' } }, { text: { en: 'CDXCV times LXXII', fr: 'CDXCV fois LXXII', es: 'x', ar: 'y' } }] } as unknown as Parameters<typeof spokenText>[0];
  test('a page listed in _spoken.json is narrated with its spoken words; others keep the page text', () => {
    const spoken = parseSpoken({ fr: { '2': 'C, D, X, C, V fois L, X, X, I, I' } }, 2);
    expect(spokenText(story, spoken, 2, 'fr')).toBe('C, D, X, C, V fois L, X, X, I, I');
    expect(spokenText(story, spoken, 2, 'en')).toBe('CDXCV times LXXII');
    expect(spokenText(story, spoken, 1, 'en')).toBe('One');
  });
  test('bad _spoken.json files are refused', () => {
    expect(() => parseSpoken([], 2)).toThrow(/object/);
    expect(() => parseSpoken({ de: {} }, 2)).toThrow(/unknown language/);
    expect(() => parseSpoken({ fr: { '3': 'x' } }, 2)).toThrow(/page "3"/);
    expect(() => parseSpoken({ fr: { '1': ' ' } }, 2)).toThrow(/empty/);
  });
});
