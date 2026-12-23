import { describe, expect, it, mock } from 'bun:test';

const open_url = mock();
const open_browser = mock();
mock.module('react-native', () => ({ Linking: { openURL: open_url }, Share: { share: mock() } }));
mock.module('expo-web-browser', () => ({ openBrowserAsync: open_browser }));

const { open_in_browser, open_link, resolve_profile_username } = await import('./links');

it('opens post links in the app unless the external browser is requested', async () => {
  const url = 'https://example.org/post';
  open_link({}, url);
  expect(open_browser).toHaveBeenCalledWith(url);
  expect(open_url).not.toHaveBeenCalled();

  await open_in_browser(url, { external: true });
  expect(open_url).toHaveBeenCalledWith(url);
  expect(open_browser).toHaveBeenCalledTimes(1);
});

describe('resolve_profile_username', () => {
  it('opens Micro.blog profile links in the app', () => {
    expect(resolve_profile_username('https://micro.blog/manton')).toBe('manton');
  });

  it('leaves other links for the browser', () => {
    expect(resolve_profile_username('https://micro.blog/about/api')).toBe(null);
    expect(resolve_profile_username('https://avgeek.social/@rpmik')).toBe(null);
    expect(resolve_profile_username('#fn1')).toBe(null);
  });
});
