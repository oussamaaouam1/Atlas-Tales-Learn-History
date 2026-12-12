/**
 * Passport artwork (BUILD_GUIDE §19: art only, never text). Drafts made with GPT image generation;
 * prompts in assets/_prompts/placeholder-passport.md, masters in assets/_masters.
 * Stamp emblems are white on transparent so the code can print them in any ink colour.
 * Bundled images are numbers (Metro asset ids), accepted by expo-image and react-native-svg.
 */
const EMBLEMS: Record<string, number> = {
  'test-tariq-711': require('../../../assets/passport/placeholder-stamp-test-tariq-711.webp'),
  'zheng-he-1405': require('../../../assets/passport/placeholder-stamp-zheng-he-1405.webp'),
  'mansa-musa-1324': require('../../../assets/passport/placeholder-stamp-mansa-musa-1324.webp'),
  'tenochtitlan-1325': require('../../../assets/passport/placeholder-stamp-tenochtitlan-1325.webp'),
  'machu-picchu-1450': require('../../../assets/passport/placeholder-stamp-machu-picchu-1450.webp'),
  'wayfinders-1000': require('../../../assets/passport/placeholder-stamp-wayfinders-1000.webp'),
  'aotearoa-1300': require('../../../assets/passport/placeholder-stamp-aotearoa-1300.webp'),
  'house-of-wisdom-830': require('../../../assets/passport/placeholder-stamp-house-of-wisdom-830.webp'),
  'ibn-battuta-1325': require('../../../assets/passport/placeholder-stamp-ibn-battuta-1325.webp'),
  'al-idrisi-1154': require('../../../assets/passport/placeholder-stamp-al-idrisi-1154.webp'),
  'terracotta-army-210bc': require('../../../assets/passport/placeholder-stamp-terracotta-army-210bc.webp'),
  'tutankhamun-1922': require('../../../assets/passport/placeholder-stamp-tutankhamun-1922.webp'),
  'leonardo-1452': require('../../../assets/passport/placeholder-stamp-leonardo-1452.webp'),
  'vinland-1021': require('../../../assets/passport/placeholder-stamp-vinland-1021.webp'),
  'pakal-palenque-615': require('../../../assets/passport/placeholder-stamp-pakal-palenque-615.webp'),
  'budj-bim-6600': require('../../../assets/passport/placeholder-stamp-budj-bim-6600.webp'),
  'great-zimbabwe-1300': require('../../../assets/passport/placeholder-stamp-great-zimbabwe-1300.webp'),
  'hokusai-1831': require('../../../assets/passport/placeholder-stamp-hokusai-1831.webp'),
  'apollo-11-1969': require('../../../assets/passport/placeholder-stamp-apollo-11-1969.webp'),
  'endurance-1915': require('../../../assets/passport/placeholder-stamp-endurance-1915.webp'),
  'everest-survey-1852': require('../../../assets/passport/placeholder-stamp-everest-survey-1852.webp'),
  'antikythera-mechanism-100bc': require('../../../assets/passport/placeholder-stamp-antikythera-mechanism-100bc.webp'),
  'sejong-hangul-1443': require('../../../assets/passport/placeholder-stamp-sejong-hangul-1443.webp'),
  'marie-curie-1898': require('../../../assets/passport/placeholder-stamp-marie-curie-1898.webp'),
  'rapa-nui-moai-1200': require('../../../assets/passport/placeholder-stamp-rapa-nui-moai-1200.webp'),
  'gutenberg-1450': require('../../../assets/passport/placeholder-stamp-gutenberg-1450.webp'),
  'wright-brothers-1903': require('../../../assets/passport/placeholder-stamp-wright-brothers-1903.webp'),
  'benin-bronzes-1500': require('../../../assets/passport/placeholder-stamp-benin-bronzes-1500.webp'),
  'jantar-mantar-1724': require('../../../assets/passport/placeholder-stamp-jantar-mantar-1724.webp'),
};

/** The story's stamp emblem, or undefined (the stamp then shows a compass rose drawn in code). */
export function stampArt(slug: string): number | undefined {
  return EMBLEMS[slug];
}

export const inkTexture: number = require('../../../assets/passport/placeholder-ink-grunge.webp');
export const rubberStamp: number = require('../../../assets/passport/placeholder-rubber-stamp.webp');
export const passportLeather: number = require('../../../assets/passport/placeholder-passport-leather.webp');
