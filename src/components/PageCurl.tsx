import { Canvas, Fill, ImageShader, Shader, Skia, type SkImage } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { curlRadius } from './pageTurnLogic';

/**
 * Realistic paper page turn (BACKLOG #67/#69) drawn on the GPU with React Native Skia.
 *
 * The turning sheet is rolled around a vertical cylinder whose axis sits at `fold` (distance from
 * the spine, in px). Left of the fold the sheet lies flat (front side: the current page); over the
 * cylinder it curls up (front, then the back side); past the cylinder it lies flat again upside
 * down, showing its back (the next page). Under the sheet the next page is revealed, with a soft
 * shadow next to the curl. Only mounted while a page is turning; static pages stay normal views.
 *
 * Geometry is one-dimensional (vertical fold), mirrored by `dir` so the same shader turns
 * right-hand sheets (left-to-right reading) and left-hand sheets (Arabic, or going back).
 */
const SOURCE = `
uniform shader cur;
uniform shader nxt;
uniform float spine;
uniform float sheet;
uniform float dir;
uniform float fold;
uniform float radius;
uniform float single;

const float PI = 3.14159265;

half4 shade(half4 c, float f) { return half4(c.rgb * f, c.a); }

// Back of the sheet: the next page (book spread), or plain paper with the picture faintly showing through.
half4 backSide(float u, float y) {
  if (single > 0.5) {
    half4 through = cur.eval(float2(spine + u * dir, y));
    return half4(mix(half3(0.95, 0.93, 0.88), through.rgb, 0.16), 1.0);
  }
  return nxt.eval(float2(spine - u * dir, y));
}

half4 main(float2 p) {
  float x = (p.x - spine) * dir;
  float r = max(radius, 0.5);
  // 1. Flat back part (topmost): the sheet has wrapped over the cylinder and lies upside down.
  float ub = 2.0 * fold + PI * r - x;
  if (ub >= fold + PI * r && ub <= sheet && ub >= 0.0) {
    float edge = clamp((fold + r - x) / (3.0 * r + 1.0), 0.0, 1.0);
    return shade(backSide(ub, p.y), 0.82 + 0.18 * edge);
  }
  // 2. Over the cylinder: back side (upper half of the roll) above front side (lower half).
  if (x >= fold && x <= fold + r) {
    float t = asin(clamp((x - fold) / r, 0.0, 1.0));
    float u2 = fold + r * (PI - t);
    if (u2 >= 0.0 && u2 <= sheet) {
      return shade(backSide(u2, p.y), 0.70 + 0.25 * cos(t));
    }
    float u1 = fold + r * t;
    if (u1 >= 0.0 && u1 <= sheet) {
      return shade(cur.eval(float2(spine + u1 * dir, p.y)), 1.0 - 0.38 * sin(t));
    }
  }
  // 3. Flat front part, not yet lifted.
  if (x >= 0.0 && x < fold && x <= sheet) return cur.eval(p);
  // 4. Revealed page underneath (sheet side), or the untouched facing page, with the curl's shadow.
  half4 base = x >= 0.0 ? nxt.eval(p) : cur.eval(p);
  float s = 0.0;
  if (x > fold + r && radius > 0.5) s = 0.32 * exp(-(x - fold - r) / (0.8 * r + 6.0));
  return shade(base, 1.0 - s);
}
`;

const effect = Skia.RuntimeEffect.Make(SOURCE);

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
  /** Fold position, from `sheet` (flat, not turned) down to `foldEnd(sheet)` (turned over). */
  fold: SharedValue<number>;
  /** How the pictures fill the area: "fill" for view photographs, "cover" for story art. */
  fit?: "fill" | "cover";
  /** A single page (story art) rather than a book spread: its back is plain paper. */
  single?: boolean;
  /** Slight zoom to match art that is shown zoomed in (the reader's slow pan-and-zoom). */
  zoom?: number;
};

export function PageCurl({ from, to, width, height, spine, sheet, dir, fold, fit = "fill", zoom = 1, single = false }: Props) {
  const uniforms = useDerivedValue(() => ({
    spine,
    sheet,
    dir,
    fold: fold.value,
    radius: curlRadius(fold.value, sheet),
    single: single ? 1 : 0,
  }));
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
