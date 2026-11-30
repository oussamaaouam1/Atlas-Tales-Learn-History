import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ContentLanguage, LanguageProvider, useLanguage } from './LanguageProvider';

function Probe() {
  const { language, t } = useLanguage();
  return <Text>{`${language}|${t('end.didYouKnow')}`}</Text>;
}

test('a part of the screen speaks the story language, whatever the app language', async () => {
  await render(
    <LanguageProvider initialLanguage="en">
      <Probe />
      <ContentLanguage language="ar">
        <Probe />
      </ContentLanguage>
    </LanguageProvider>,
  );
  expect(screen.getByText('en|Did you know?')).toBeTruthy();
  expect(screen.getByText(/^ar\|/)).toBeTruthy();
  expect(screen.queryAllByText(/Did you know\?/)).toHaveLength(1);
});
