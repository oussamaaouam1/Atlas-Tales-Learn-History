import { africaAspect, europeAspect, northAmericaAspect, southAmericaAspect } from './geography';

export const continentArt = {
  africa: require('../../../assets/map/placeholder-africa.webp'),
  europe: require('../../../assets/map/placeholder-europe.webp'),
  asia: require('../../../assets/map/placeholder-asia.webp'),
  northAmerica: require('../../../assets/map/placeholder-north-america.webp'),
  southAmerica: require('../../../assets/map/placeholder-south-america.webp'),
  oceania: require('../../../assets/map/placeholder-oceania.webp'),
  antarctica: require('../../../assets/map/placeholder-antarctica.webp'),
} as const;

export const continentAspect = {
  africa: africaAspect,
  europe: europeAspect,
  asia: 850 / 739,
  northAmerica: northAmericaAspect,
  southAmerica: southAmericaAspect,
  oceania: 850 / 761,
  antarctica: 850 / 749,
} as const;

/**
 * Art for the small tiles on the world view. Most continents reuse their painting; Antarctica's
 * painting is roughly square but its world tile is a long strip, so it is drawn at its own
 * proportions ('contain') instead of being stretched. The world tile uses a wide painting made for the strip
 * (BACKLOG #92); the zoomed-in continent view keeps the original.
 */
export const worldTileArt: Record<keyof typeof continentArt, number> = {
  ...continentArt,
  antarctica: require('../../../assets/map/placeholder-antarctica-wide.webp'),
};
export const worldTileFit: Record<keyof typeof continentArt, 'fill' | 'contain'> = {
  africa: 'fill', europe: 'fill', asia: 'fill', northAmerica: 'fill', southAmerica: 'fill', oceania: 'fill',
  antarctica: 'contain',
};
