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
  africa: 793 / 850,
  europe: 850 / 785,
  asia: 850 / 739,
  northAmerica: 816 / 850,
  southAmerica: 583 / 850,
  oceania: 850 / 761,
  antarctica: 850 / 749,
} as const;

export const worldArt = require('../../../assets/map/placeholder-world-atlas.webp');
export const worldMasks: Record<keyof typeof continentArt, number> = {
  africa: require('../../../assets/map/placeholder-world-africa-mask.webp'),
  europe: require('../../../assets/map/placeholder-world-europe-mask.webp'),
  asia: require('../../../assets/map/placeholder-world-asia-mask.webp'),
  northAmerica: require('../../../assets/map/placeholder-world-north-america-mask.webp'),
  southAmerica: require('../../../assets/map/placeholder-world-south-america-mask.webp'),
  oceania: require('../../../assets/map/placeholder-world-oceania-mask.webp'),
  antarctica: require('../../../assets/map/placeholder-world-antarctica-mask.webp'),
};
