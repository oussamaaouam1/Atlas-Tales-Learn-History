import { continents } from './geography';
import { MAX_PIN_NUDGE, placeLabel, placePin, WORLD_PIN_SIZE, type Rect } from './mapPlacement';
import { worldLayout } from './worldLayout';

const stage = { width: 915, height: 352 };

test('a clear label stays centred and a conflicting one moves away from the real place', () => {
  const tile = { x: 400, y: 30, width: 160, height: 100 };
  const label = { width: 90, height: 30 };
  const place = { x: 480, y: 90 };
  const pin = placePin(place, stage, WORLD_PIN_SIZE);
  expect(pin).toMatchObject({ ...place, below: false });
  expect(placeLabel(tile, label, stage, [])).toEqual({ ...label, x: 435, y: 65 });
  expect(placeLabel(tile, label, stage, [pin.bounds]).y).toBeGreaterThan(place.y);
});

test('on a phone with safe insets, the Europe label avoids both Rome and northern Africa', () => {
  const area = { width: 844 - 94, height: 390 - 52 - 21 };
  const layout = worldLayout(area.width, area.height);
  const rome = placePin(layout.story(41.9, 12.5), area, WORLD_PIN_SIZE);
  const africa = layout.tile('africa');
  const label = placeLabel(layout.tile('europe'), { width: 90, height: 30 }, area, [rome.bounds], [africa]);
  expect(label.y + label.height).toBeLessThan(africa.y);
  // The larger Europe tile also leaves room directly above the cover.
  expect(label.x + label.width < rome.bounds.x || label.y + label.height < rome.bounds.y).toBe(true);
});

test('a northern pin points up without displacing its tip', () => {
  const place = { x: 400, y: 15 };
  expect(placePin(place, stage, WORLD_PIN_SIZE)).toMatchObject({ ...place, below: true });
});

test('world pins including their badges stay on screen within one pin width of every edge and corner', () => {
  expect(MAX_PIN_NUDGE).toBeLessThanOrEqual(WORLD_PIN_SIZE);
  for (const x of [0, 10, 450, stage.width]) {
    for (const y of [0, 10, 56, 200, stage.height]) {
      const pin = placePin({ x, y }, stage, WORLD_PIN_SIZE);
      const box = pin.bounds;
      expect(Math.hypot(pin.x - x, pin.y - y)).toBeLessThanOrEqual(MAX_PIN_NUDGE);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(stage.width);
      expect(box.y + box.height).toBeLessThanOrEqual(stage.height);
    }
  }
});

test('zoomed pins leave room for a caption at the southern edge', () => {
  const pin = placePin({ x: 450, y: stage.height - 2 }, stage, 54, true);
  expect(pin.y + 24).toBeLessThan(stage.height);
});

test.each([[915, 412], [844, 390], [1180, 820]])('%d × %d keeps labels clear of Europe and Baghdad highlights', (width, height) => {
  const area = { width, height: height - 60 };
  const layout = worldLayout(area.width, area.height);
  for (const labelWidth of [96, 130]) {
    const occupied: Rect[] = [[41.9, 12.5], [33.3, 44.4], [30, 31.2]].map(([lat, lng]) => {
      const place = layout.story(lat!, lng!);
      const pin = placePin(place, area, WORLD_PIN_SIZE);
      expect(pin).toMatchObject(place);
      return pin.bounds;
    });
    for (const key of continents) {
      const neighbors = continents.filter((other) => other !== key).map(layout.tile);
      const label = placeLabel(layout.tile(key), { width: labelWidth, height: 32 }, area, occupied, neighbors);
      expect(label.x).toBeGreaterThanOrEqual(0);
      expect(label.y).toBeGreaterThanOrEqual(0);
      expect(label.x + label.width).toBeLessThanOrEqual(area.width);
      expect(label.y + label.height).toBeLessThanOrEqual(area.height);
      for (const box of occupied) {
        expect(label.x + label.width < box.x || label.x > box.x + box.width ||
          label.y + label.height < box.y || label.y > box.y + box.height).toBe(true);
      }
      occupied.push(label);
    }
  }
});
