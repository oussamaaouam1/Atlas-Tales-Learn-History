import { ConvexError } from 'convex/values';

import { accountErrorKey } from './accountErrors';

describe('accountErrorKey', () => {
  test('maps server messages to translation keys', () => {
    expect(accountErrorKey(new ConvexError('Invalid email'))).toBe('email');
    expect(accountErrorKey(new ConvexError('Email sign-in is not set up yet'))).toBe('notSetUp');
    expect(accountErrorKey(new ConvexError('Please wait before asking for another code'))).toBe('wait');
    expect(accountErrorKey(new ConvexError('Too many codes, try again later'))).toBe('tooMany');
    expect(accountErrorKey(new ConvexError('Could not send the email, please try again'))).toBe('sendFailed');
  });

  test('anything else is generic', () => {
    expect(accountErrorKey(new Error('Network request failed'))).toBe('generic');
    expect(accountErrorKey('boom')).toBe('generic');
  });
});
