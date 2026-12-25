import { resetStreakIntro, takeStreakIntro } from './streakIntro';


describe('streak chip intro (#167)', () => {
  test('the full sentence shows once per app session, on the first map', () => {
    resetStreakIntro();
    expect(takeStreakIntro()).toBe(true);
    expect(takeStreakIntro()).toBe(false);
    expect(takeStreakIntro()).toBe(false);
  });
});
