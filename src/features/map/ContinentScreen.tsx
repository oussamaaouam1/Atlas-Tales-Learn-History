import type { RootScreenProps } from '../../navigation/types';
import { useIsFocused } from '@react-navigation/native';

import { playSfx, useBackgroundMusic } from '../../services/sound';
import { AtlasMap } from './AtlasMap';

export function ContinentScreen({ navigation, route }: RootScreenProps<'Continent'>) {
  useBackgroundMusic(useIsFocused());
  return <AtlasMap
    continent={route.params.continent}
    openContinent={continent => {
      playSfx('whoosh');
      navigation.setParams({ continent });
    }}
    openStory={slug => {
      playSfx('card');
      navigation.navigate('StoryCard', { slug });
    }}
    openPassport={() => navigation.navigate('Passport')}
    onBack={() => navigation.goBack()}
  />;
}
