import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { create_auth_store, SESSION_EXPIRED_MESSAGE } from './createAuthStore';

let saved;
const storage = {
  getItemAsync: mock(async () => saved),
  setItemAsync: mock(async (key, value) => {
    saved = value;
  }),
  deleteItemAsync: mock(async () => {
    saved = null;
  }),
};
mock.module('expo-secure-store', () => storage);
const { TokensStore } = await import('./Tokens');

function upgrade() {
  let legacy_token = 'old-token';
  const legacy_session = {
    readToken: mock(async () => legacy_token),
    keepReplacementToken: mock(async token => {
      legacy_token = token;
    }),
    finishMigration: mock(async () => {
      legacy_token = null;
    }),
  };
  const verify = mock(async () => ({ username: 'jean', name: 'Jean', token: 'new-token' }));

  function launch() {
    return create_auth_store({
      get_initial_url: async () => null,
      is_micro_blog_callback_url: () => false,
      tokens: TokensStore.create(),
      legacy_session,
      verify_micro_blog_token: verify,
    });
  }

  return { auth: launch(), launch, legacy_session, verify };
}

describe('Sunlit session migration', () => {
  beforeEach(() => {
    saved = null;
    storage.setItemAsync.mockClear();
  });

  it('saves the verified token and profile together and stays signed out after logout', async () => {
    const { auth, launch, legacy_session, verify } = upgrade();
    await auth.hydrate();

    expect(verify).toHaveBeenCalledWith('old-token');
    expect(storage.setItemAsync).toHaveBeenCalledTimes(1);
    expect(JSON.parse(saved)).toMatchObject({
      user_token: 'new-token',
      profile: { profile_username: 'jean', profile_name: 'Jean' },
    });
    expect(auth.get_token()).toBe('new-token');
    expect(auth.profile_username).toBe('jean');
    expect(legacy_session.finishMigration).toHaveBeenCalledTimes(1);

    const reopened = launch();
    await reopened.hydrate();
    expect(legacy_session.readToken).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenLastCalledWith('new-token');
    await reopened.sign_out();
    const signed_out = launch();
    await signed_out.hydrate();
    expect(signed_out.is_signed_in()).toBe(false);
    expect(verify).toHaveBeenCalledTimes(2);
  });

  it('leaves a pending OAuth session alone', async () => {
    saved = JSON.stringify({ pending_oauth_state: 'in-progress' });
    const { auth, legacy_session, verify } = upgrade();
    await auth.hydrate();
    expect(legacy_session.readToken).not.toHaveBeenCalled();
    expect(verify).not.toHaveBeenCalled();
    expect(JSON.parse(saved).pending_oauth_state).toBe('in-progress');
  });

  it('does not import an old account when an existing RN session expires', async () => {
    saved = JSON.stringify({ user_token: 'existing-token' });
    const { auth, launch, legacy_session, verify } = upgrade();
    verify.mockRejectedValueOnce(Object.assign(new Error('Expired'), { status: 403 }));
    await auth.hydrate();
    expect(legacy_session.readToken).not.toHaveBeenCalled();
    expect(auth.is_signed_in()).toBe(false);
    await launch().hydrate();
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('does not import over malformed token data', async () => {
    saved = '{';
    const { auth, legacy_session } = upgrade();
    await auth.hydrate();
    expect(legacy_session.readToken).not.toHaveBeenCalled();
    expect(saved).toBe('{');
  });

  it('does nothing on a fresh install', async () => {
    const { auth, legacy_session, verify } = upgrade();
    legacy_session.readToken.mockResolvedValueOnce(null);
    await auth.hydrate();
    expect(auth.is_signed_in()).toBe(false);
    expect(auth.can_retry_session).toBe(false);
    expect(auth.error_message).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('does not restore a session after sign-out during verification', async () => {
    const { auth, verify } = upgrade();
    verify.mockImplementationOnce(async () => {
      await auth.sign_out();
      return { username: 'jean' };
    });
    await auth.hydrate();
    expect(verify).toHaveBeenCalledWith('old-token');
    expect(auth.is_signed_in()).toBe(false);
    expect(saved).toBeNull();
  });

  it('does not fall back to a previous account if the RN record is unreadable', async () => {
    const { auth, legacy_session, verify } = upgrade();
    storage.getItemAsync.mockRejectedValueOnce(new Error('Locked'));
    await auth.hydrate();
    expect(auth.is_storage_unavailable).toBe(true);
    saved = JSON.stringify({ user_token: 'existing-token' });
    await auth.hydrate();
    expect(auth.is_storage_unavailable).toBe(false);
    expect(legacy_session.readToken).not.toHaveBeenCalled();
    expect(verify).toHaveBeenCalledWith('existing-token');
  });

  it('keeps the existing credential until verification and storage both succeed', async () => {
    const { auth, legacy_session, verify } = upgrade();
    legacy_session.readToken.mockRejectedValueOnce(new Error('Locked'));
    verify.mockRejectedValueOnce(new Error('Offline'));
    storage.setItemAsync.mockRejectedValueOnce(new Error('Storage unavailable'));

    for (let attempt = 0; attempt < 3; attempt++) {
      await auth.hydrate();
      expect(auth.can_retry_session).toBe(true);
      expect(auth.is_signed_in()).toBe(false);
      expect(auth.profile_username).toBeNull();
      expect(saved).toBeNull();
      expect(legacy_session.finishMigration).not.toHaveBeenCalled();
    }

    expect(legacy_session.keepReplacementToken).toHaveBeenCalledWith('new-token');
    await auth.hydrate();
    expect(verify).toHaveBeenLastCalledWith('new-token');
    expect(auth.can_retry_session).toBe(false);
    expect(auth.get_token()).toBe('new-token');
    expect(legacy_session.finishMigration).toHaveBeenCalledTimes(1);
  });

  it('retires a rejected token and never tries it again', async () => {
    const { auth, launch, verify } = upgrade();
    verify.mockRejectedValueOnce(Object.assign(new Error('Invalid token'), { status: 401 }));
    await auth.hydrate();
    expect(auth.error_message).toBe(SESSION_EXPIRED_MESSAGE);
    expect(auth.can_retry_session).toBe(false);
    expect(auth.is_signed_in()).toBe(false);
    await launch().hydrate();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(storage.setItemAsync).not.toHaveBeenCalled();
  });

  it('honors a new manual sign-in after the old session failed to load', async () => {
    const { auth, launch, legacy_session, verify } = upgrade();
    verify.mockRejectedValueOnce(new Error('Offline'));
    await auth.hydrate();
    await auth.sign_in_with_token('manual-token');
    expect(legacy_session.finishMigration).toHaveBeenCalled();
    expect(auth.can_retry_session).toBe(false);
    await auth.sign_out();
    await launch().hydrate();
    expect(verify).toHaveBeenCalledTimes(2);
  });
});
