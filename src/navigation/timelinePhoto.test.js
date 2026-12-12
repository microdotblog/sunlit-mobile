import { describe, expect, it } from 'bun:test';

import { is_single_back, matches_photo, photo_offset } from './timelinePhoto';

describe('matches_photo', () => {
  const source = { id: '42', index: 1, url: 'coast.jpg' };
  const post = { id: '42', media: [{ url: 'sand.jpg' }, { url: 'coast.jpg' }] };

  it('matches the selected carousel page after a refresh', () => {
    expect(matches_photo(source, post, 1)).toBe(true);
    expect(matches_photo(source, post, 0)).toBe(false);
  });

  it('rejects another post, a replaced photo, and a video with the same poster', () => {
    expect(matches_photo(source, { ...post, id: '43' }, 1)).toBe(false);
    expect(matches_photo(source, { ...post, media: [{}, { url: 'sky.jpg' }] }, 1)).toBe(false);
    expect(matches_photo(source, { ...post, media: [{}, { url: 'coast.jpg', video_url: 'coast.mp4' }] }, 1)).toBe(false);
    expect(matches_photo(source, null, 1)).toBe(false);
    expect(matches_photo(null, post, 1)).toBe(false);
  });
});

describe('photo_offset', () => {
  const viewport = { top: 80, bottom: 800, height: 720 };
  const photo = top => ({ top, bottom: top + 240, width: 360, height: 240 });

  it('aligns the photo with the tapped card and accounts for scrolling before Back', () => {
    expect(photo_offset(photo(410), photo(80), viewport)).toBe(330);
    expect(photo_offset(photo(410), photo(-20), viewport)).toBe(430);
    expect(photo_offset(photo(-20), photo(80), viewport)).toBe(-100);
    expect(photo_offset(photo(80), photo(80), viewport)).toBe(0);
  });

  it('falls back to a fade for missing, offscreen, or resized photos', () => {
    expect(photo_offset(null, photo(80), viewport)).toBeNull();
    expect(photo_offset(photo(80), null, viewport)).toBeNull();
    expect(photo_offset(photo(80), photo(-160), viewport)).toBeNull();
    expect(photo_offset(photo(800), photo(80), viewport)).toBeNull();
    expect(photo_offset(photo(80), { ...photo(80), width: 400 }, viewport)).toBeNull();
  });
});

describe('is_single_back', () => {
  it('animates back once and leaves resets and multi-screen pops alone', () => {
    expect(is_single_back({ type: 'GO_BACK' })).toBe(true);
    expect(is_single_back({ type: 'POP', payload: { count: 1 } })).toBe(true);
    expect(is_single_back({ type: 'POP', payload: { count: 2 } })).toBe(false);
    expect(is_single_back({ type: 'RESET' })).toBe(false);
  });
});
