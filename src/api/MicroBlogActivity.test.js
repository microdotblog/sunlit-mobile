import { afterEach, describe, expect, it, mock } from 'bun:test';

import { post_activity } from './MicroBlogActivity';

const original_fetch = globalThis.fetch;
const activity = {
  token: 'microblog-token',
  install_id: 'install-123',
  platform: 'android',
  os_version: '16',
  app_version: '1.0',
  app_build: '3',
};

afterEach(() => {
  globalThis.fetch = original_fetch;
});

describe('post_activity', () => {
  it('identifies the account by its token and reports Sunlit and Android separately', async () => {
    globalThis.fetch = mock(async () => new Response('{"status":"ok"}'));

    await post_activity(activity);

    const [url, options] = globalThis.fetch.mock.calls[0];
    expect(url).toBe('https://micro.blog/account/stats');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer microblog-token');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({
      app_name: 'Sunlit',
      platform: 'android',
      os_version: '16',
      app_version: '1.0',
      app_build: '3',
      install_id: 'install-123',
    });
  });

  it('propagates HTTP errors so the reporter can retry', async () => {
    globalThis.fetch = mock(async () => new Response('Token required', { status: 401 }));

    await expect(post_activity(activity)).rejects.toMatchObject({ status: 401 });
  });
});
