import { describe, expect, it } from 'bun:test';

import { is_back_swipe, is_single_back, is_vertical_drag, matches_photo, photo_offset } from './timelinePhoto';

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

describe('timeline photo gestures', () => {
  const start = { absoluteX: 60, absoluteY: 574 };

  function swipe(dx, dy, velocityX) {
    return is_back_swipe(start, { absoluteX: start.absoluteX + dx, absoluteY: start.absoluteY + dy, velocityX });
  }

  it('counts movement before the pan recognizer activates', () => {
    const end = { absoluteX: 326, absoluteY: 574, translationX: 0, translationY: 0, velocityX: 0 };
    expect(is_back_swipe(start, end)).toBe(true);
  });

  it('yields to scrolling but allows vertical drift on a right swipe', () => {
    expect(is_vertical_drag(start, { absoluteX: 63, absoluteY: 570 })).toBe(false);
    expect(is_vertical_drag(start, { absoluteX: 67, absoluteY: 556 })).toBe(true);
    expect(is_vertical_drag(start, { absoluteX: 300, absoluteY: 597 })).toBe(false);
    expect(swipe(240, 23, 0)).toBe(true);
  });

  it('accepts a deliberate right swipe or a shorter quick flick', () => {
    expect(swipe(94, -20, 0)).toBe(true);
    expect(swipe(45, 8, 950)).toBe(true);
  });

  it('ignores short drags and vertical or diagonal scrolling', () => {
    expect(swipe(45, 8, 180)).toBe(false);
    expect(swipe(12, 0, 950)).toBe(false);
    expect(swipe(85, -220, 350)).toBe(false);
    expect(swipe(100, 90, 920)).toBe(false);
  });

  it('ignores left swipes and swipes that reverse direction before release', () => {
    expect(swipe(-120, 4, -850)).toBe(false);
    expect(swipe(100, 5, -520)).toBe(false);
  });
});
