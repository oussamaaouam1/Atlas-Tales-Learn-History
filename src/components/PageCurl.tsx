import { Canvas, Fill, ImageShader, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { curlGeometry } from './pageTurnLogic';

/**
 * Realistic paper page turn (BACKLOG #67/#69/#77) drawn on the GPU with React Native Skia.
 *
 * The turning sheet is rolled around a cylinder whose axis is the fold line. The fold can be
 * diagonal (the page lifted by a corner) and straightens as the page lands on the spine. Before the
 * fold the sheet lies flat (front: the current page); over the cylinder it curls (front, then back);
 * past it the sheet lies flat again upside down, showing its back (the next page in a book, plain
 * paper for a single picture). The revealed page underneath gets a soft shadow from the curl.
 * Only mounted while a page is turning; static pages stay normal views.
 *
 * Sheet coordinates: x runs from the spine across the sheet (mirrored by `dir`), y from the top.
 */
const SOURCE = `
uniform shader cur;
uniform shader nxt;
uniform float spine;
uniform float sheet;
uniform float height;
uniform float dir;
uniform float fold;
uniform float radius;
uniform float angle;
uniform float single;

const float PI = 3.14159265;

half4 shade(half4 c, float f) { return half4(c.rgb * f, c.a); }
float2 toScreen(float2 q) { return float2(spine + q.x * dir, q.y); }
bool onSheet(float2 q) { return q.x >= 0.0 && q.x <= sheet && q.y >= 0.0 && q.y <= height; }

// Back of the sheet: the next page (book spread), or paper with the picture faintly showing through.
half4 backSide(float2 q) {
  if (single > 0.5) {
    half4 through = cur.eval(toScreen(q));
    return half4(mix(half3(0.95, 0.93, 0.88), through.rgb, 0.16), 1.0);
  }
  return nxt.eval(float2(spine - q.x * dir, q.y));
}

half4 main(float2 p) {
  float2 s = float2((p.x - spine) * dir, p.y);
  float2 n = float2(cos(angle), sin(angle));
  float d = dot(s, n);
  float r = max(radius, 0.5);
  // 1. Flat back part (topmost): wrapped over the roll, lying upside down.
  float ub = 2.0 * fold + PI * r - d;
  if (ub >= fold + PI * r) {
    float2 q = s + (ub - d) * n;
    if (onSheet(q)) {
      float edge = clamp((fold + r - d) / (3.0 * r + 1.0), 0.0, 1.0);
      return shade(backSide(q), 0.82 + 0.18 * edge);
    }
  }
  // 2. Over the roll: back side (upper half) above front side (lower half).
  if (d >= fold && d <= fold + r) {
    float t = asin(clamp((d - fold) / r, 0.0, 1.0));
    float2 q2 = s + (fold + r * (PI - t) - d) * n;
    if (onSheet(q2)) return shade(backSide(q2), 0.70 + 0.25 * cos(t));
    float2 q1 = s + (fold + r * t - d) * n;
    if (onSheet(q1)) return shade(cur.eval(toScreen(q1)), 1.0 - 0.38 * sin(t));
  }
  // 3. Flat front part, not yet lifted.
  if (d < fold && onSheet(s)) return cur.eval(p);
  // 4. Revealed page underneath (sheet side), or the untouched facing page, with the roll's shadow.
  half4 base = s.x >= 0.0 ? nxt.eval(p) : cur.eval(p);
  float sh = 0.0;
  if (d > fold + r && radius > 0.5 && s.x >= 0.0) sh = 0.32 * exp(-(d - fold - r) / (0.8 * r + 6.0));
  return shade(base, 1.0 - sh);
}
`;

const effect = Skia.RuntimeEffect.Make(SOURCE);
if (!effect) console.warn('[pageTurn] page-curl shader did not compile; pages will change without the curl');

type Props = {
  /** Picture of what is shown now (both pages for a book spread). */
  from: SkImage;
  /** Picture of what comes after the turn; until it is ready, `from` is used. */
  to: SkImage | null;
  width: number;
  height: number;
  /** Spine x in px (book: the middle; a single page: its hinged edge). */
  spine: number;
  /** Width of the turning sheet in px. */
  sheet: number;
  /** +1: the sheet lies right of the spine; -1: left of it. */
  dir: 1 | -1;
  /** 0 = flat (not turned) … 1 = turned over. */
  progress: SharedValue<number>;
  /** Corner lift in radians (0 = straight fold); see randomTilt / tiltForTouch. */
  tilt?: number;
  /** How the pictures fill the area: "fill" for view photographs, "cover" for story art. */
  fit?: 'fill' | 'cover';
  /** A single page (story art) rather than a book spread: its back is plain paper. */
  single?: boolean;
  /** Slight zoom to match art that is shown zoomed in (the reader's slow pan-and-zoom). */
  zoom?: number;
};

export function PageCurl({ from, to, width, height, spine, sheet, dir, progress, tilt = 0, fit = 'fill', zoom = 1, single = false }: Props) {
  const uniforms = useDerivedValue(() => {
    const g = curlGeometry(progress.value, sheet, height, tilt);
    return { spine, sheet, height, dir, fold: g.fold, radius: g.radius, angle: g.angle, single: single ? 1 : 0 };
  });
  if (!effect) return null;
  const rect = { x: (width * (1 - zoom)) / 2, y: (height * (1 - zoom)) / 2, width: width * zoom, height: height * zoom };
  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader image={from} fit={fit} rect={rect} />
          <ImageShader image={to ?? from} fit={fit} rect={rect} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
