import { describe, expect, it, mock } from 'bun:test';
import { observable, runInAction } from 'mobx';

import { create_activity_reporter } from './createActivityReporter';

const SIX_HOURS = 6 * 60 * 60 * 1000;

function build_reporter() {
  const values = new Map();
  const session = observable({ token: 'token-1', username: 'reader', loading: false });
  const state = { active: true, now: Date.now() };
  const storage = {
    getItemAsync: mock(async key => values.get(key) ?? null),
    setItemAsync: mock(async (key, value) => values.set(key, value)),
  };
  const make_id = mock(() => 'install-1');
  const post_activity = mock(async () => {});
  const dependencies = {
    auth: {
      is_loading: () => session.loading,
      is_signed_in: () => Boolean(session.token),
      get_token: () => session.token,
      get profile_username() {
        return session.username;
      },
    },
    is_active: () => state.active,
    now: () => state.now,
    storage,
    make_id,
    app_info: { platform: 'android', app_version: '1.0', app_build: '3', os_version: '16' },
    post_activity,
  };
  const update_session = changes => runInAction(() => Object.assign(session, changes));

  return { reporter: create_activity_reporter(dependencies), dependencies, post_activity, state, update_session };
}

describe('activity reporting', () => {
  it('waits for session restoration and reports the verified token on startup and sign-in', async () => {
    const { reporter, update_session, post_activity } = build_reporter();
    update_session({ loading: true });
    const stop = reporter.observe_session();

    try {
      await reporter.report();
      expect(post_activity).not.toHaveBeenCalled();

      update_session({ loading: false, token: 'refreshed' });
      await Bun.sleep(0);
      expect(post_activity).toHaveBeenCalledWith(expect.objectContaining({ token: 'refreshed' }));

      update_session({ token: '', username: null });
      await reporter.report();
      expect(post_activity).toHaveBeenCalledTimes(1);

      update_session({ token: 'token-2', username: 'another' });
      await Bun.sleep(0);
      expect(post_activity).toHaveBeenLastCalledWith(expect.objectContaining({ token: 'token-2', install_id: 'install-1' }));
    } finally {
      stop();
    }

    update_session({ token: 'token-3', username: 'third' });
    await Bun.sleep(0);
    expect(post_activity).toHaveBeenCalledTimes(2);
  });

  it('throttles successful reports per account for six hours across launches and reuses the installation ID', async () => {
    const { reporter, dependencies, state, update_session, post_activity } = build_reporter();

    await Promise.all([reporter.report(), reporter.report()]);
    const restarted = create_activity_reporter(dependencies);
    state.now += SIX_HOURS - 1;
    await restarted.report();
    expect(post_activity).toHaveBeenCalledTimes(1);

    update_session({ username: 'another', token: 'token-2' });
    await restarted.report();
    expect(post_activity).toHaveBeenCalledTimes(2);

    update_session({ username: 'reader', token: 'new-token' });
    await restarted.report();
    expect(post_activity).toHaveBeenCalledTimes(2);
    state.now += 1;
    await restarted.report();
    expect(post_activity).toHaveBeenCalledTimes(3);
    expect(post_activity).toHaveBeenLastCalledWith({ ...dependencies.app_info, token: 'new-token', install_id: 'install-1' });
    expect(dependencies.make_id).toHaveBeenCalledTimes(1);
  });

  it('skips background activity, including when the app backgrounds during a storage read', async () => {
    const { reporter, dependencies, state, post_activity } = build_reporter();
    state.active = false;
    await reporter.report();
    expect(dependencies.storage.getItemAsync).not.toHaveBeenCalled();

    state.active = true;
    dependencies.storage.getItemAsync.mockImplementationOnce(async () => {
      state.active = false;
      return null;
    });
    await reporter.report();
    expect(post_activity).not.toHaveBeenCalled();

    state.active = true;
    await reporter.report();
    expect(post_activity).toHaveBeenCalledTimes(1);
  });

  it('drops a stale session and reports the new account when it switches during setup', async () => {
    const { reporter, update_session, post_activity } = build_reporter();
    const first = reporter.report();
    update_session({ username: 'another', token: 'token-2' });
    await Promise.all([first, reporter.report()]);

    expect(post_activity).toHaveBeenCalledTimes(1);
    expect(post_activity).toHaveBeenCalledWith(expect.objectContaining({ token: 'token-2' }));
  });

  it('ignores failures and retries on the next foreground event', async () => {
    const { reporter, dependencies, post_activity } = build_reporter();
    dependencies.storage.getItemAsync.mockRejectedValueOnce(new Error('Storage unavailable'));
    post_activity.mockRejectedValueOnce(new Error('Offline'));

    await reporter.report();
    expect(post_activity).not.toHaveBeenCalled();
    await reporter.report();
    await reporter.report();
    await reporter.report();
    expect(post_activity).toHaveBeenCalledTimes(2);
    expect(dependencies.make_id).toHaveBeenCalledTimes(1);
  });
});
