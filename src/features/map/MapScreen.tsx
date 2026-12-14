import type { RootScreenProps } from '../../navigation/types';
import { useIsFocused } from '@react-navigation/native';

import { playSfx, useBackgroundMusic } from '../../services/sound';
import { AtlasMap } from './AtlasMap';

export function MapScreen({ navigation }: RootScreenProps<'Map'>) {
  useBackgroundMusic(useIsFocused());
  return <AtlasMap
    openContinent={continent => {
      playSfx('whoosh');
      navigation.navigate('Continent', { continent });
    }}
    openStory={slug => {
      playSfx('card');
      navigation.navigate('StoryCard', { slug });
    }}
    openPassport={() => navigation.navigate('Passport')}
    openSettings={() => navigation.navigate('Settings')}
  />;
}
