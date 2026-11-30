import { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Image as SvgImage, Mask, Path, Rect, Text as SvgText, TextPath } from 'react-native-svg';

import { useLanguage } from '../../providers/LanguageProvider';
import { tokens } from '../../theme/tokens';
import type { StampShape } from './passportLogic';
import { inkTexture, stampArt } from './stampArt';

type Props = {
  slug: string;
  shape: StampShape;
  ink: string;
  /** Width of the stamp in points; the height follows the shape. */
  size: number;
  /** Place line (story title), drawn in code in the reader's language; never baked into the art. */
  title: string;
  /** Year of the story, e.g. "711" or "2560 BC". */
  year: string;
  /** Date the stamp was earned, already formatted for the reader's language. */
  date: string;
};

const VIEW = { round: [200, 200], rect: [220, 170], oval: [230, 160] } as const;

export function stampHeight(shape: StampShape, size: number): number {
  const [w, h] = VIEW[shape];
  return (size * h) / w;
}

/**
 * A passport entry stamp as a rubber-stamp ink print (BACKLOG #56): border rings, the story's
 * emblem in the centre and worn ink. The emblem art (white on transparent) is used as a mask over
 * the ink colour, and a grunge texture masks the whole print so it looks hand-stamped.
 * Text is drawn in code: curved around the ring for Latin scripts on round stamps; straight
 * otherwise (Arabic letters must stay joined, so they are never laid along a path).
 */
export function InkStamp({ slug, shape, ink, size, title, year, date }: Props) {
  const { language } = useLanguage();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [w, h] = VIEW[shape];
  const height = stampHeight(shape, size);
  const latin = language !== 'ar';
  const curved = latin && shape === 'round';
  const art = stampArt(slug);
  const titleLine = latin ? title.toUpperCase() : title;
  const k = size / w; // points per view unit
  const font = tokens.fontFace[latin ? 'latin' : 'arabic'][800];

  return (
    <View style={{ width: size, height }} pointerEvents="none">
      <Svg width={size} height={height} viewBox={`0 0 ${w} ${h}`}>
        <Defs>
          <Mask id={`grunge${id}`} x="0" y="0" width={w} height={h} maskUnits="userSpaceOnUse">
            <SvgImage href={inkTexture} x="0" y="0" width={w} height={h} preserveAspectRatio="xMidYMid slice" />
          </Mask>
          {art && (
            <Mask id={`art${id}`} x="0" y="0" width={w} height={h} maskUnits="userSpaceOnUse">
              <SvgImage href={art} {...artBox(shape, w, h)} preserveAspectRatio="xMidYMid meet" />
            </Mask>
          )}
          <Path id={`ring${id}`} d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
        </Defs>
        <G mask={`url(#grunge${id})`} opacity={0.9}>
          {shape === 'round' && (
            <>
              <Circle cx={100} cy={100} r={94} stroke={ink} strokeWidth={6} fill="none" />
              <Circle cx={100} cy={100} r={58} stroke={ink} strokeWidth={2.5} fill="none" />
            </>
          )}
          {shape === 'rect' && (
            <>
              <Rect x={5} y={5} width={w - 10} height={h - 10} rx={18} stroke={ink} strokeWidth={6} fill="none" />
              <Rect x={15} y={15} width={w - 30} height={h - 30} rx={11} stroke={ink} strokeWidth={2} fill="none" />
            </>
          )}
          {shape === 'oval' && (
            <>
              <Ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 5} ry={h / 2 - 5} stroke={ink} strokeWidth={6} fill="none" />
              <Ellipse cx={w / 2} cy={h / 2} rx={w / 2 - 15} ry={h / 2 - 15} stroke={ink} strokeWidth={2} fill="none" strokeDasharray="5 4" />
            </>
          )}
          {art ? (
            <Rect x={0} y={0} width={w} height={h} fill={ink} mask={`url(#art${id})`} />
          ) : (
            <Compass cx={w / 2} cy={shape === 'round' ? 100 : h / 2 - 4} r={shape === 'round' ? 40 : 34} ink={ink} />
          )}
          {curved && (
            <SvgText fill={ink} fontSize={15} fontFamily={font} letterSpacing={2}>
              <TextPath href={`#ring${id}`} startOffset="25%" textAnchor="middle">
                {`★ ${titleLine} · ${year} ★`}
              </TextPath>
            </SvgText>
          )}
        </G>
      </Svg>
      {/* Straight lines are native text so every script shapes correctly. */}
      {!curved && (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.line, { color: ink, fontFamily: font, fontSize: 13 * k * 1.1, top: (shape === 'rect' ? 20 : 18) * k, start: 34 * k, end: 34 * k }]}
        >
          {`${titleLine} · ${year}`}
        </Text>
      )}
      <Text
        numberOfLines={1}
        style={[styles.line, styles.date, { color: ink, fontFamily: tokens.fontFace.latin[700], fontSize: 12 * k * 1.1, bottom: (shape === 'round' ? 26 : 19) * k, start: 30 * k, end: 30 * k }]}
      >
        {date}
      </Text>
    </View>
  );
}

function artBox(shape: StampShape, w: number, h: number) {
  if (shape === 'round') return { x: 46, y: 44, width: 108, height: 100 };
  const size = h * 0.56;
  return { x: (w - size) / 2, y: h * 0.24, width: size, height: size };
}

function Compass({ cx, cy, r, ink }: { cx: number; cy: number; r: number; ink: string }) {
  const s = r * 0.28;
  return (
    <G>
      <Path d={`M${cx},${cy - r} L${cx + s},${cy} L${cx},${cy + r} L${cx - s},${cy} Z`} fill={ink} />
      <Path d={`M${cx - r},${cy} L${cx},${cy - s} L${cx + r},${cy} L${cx},${cy + s} Z`} fill={ink} opacity={0.75} />
      <Circle cx={cx} cy={cy} r={r * 0.12} fill="#F6EFDC" />
    </G>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', textAlign: 'center', opacity: 0.88, letterSpacing: 0.5, includeFontPadding: false },
  date: { writingDirection: 'ltr' },
});
