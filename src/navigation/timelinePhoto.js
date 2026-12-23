import React from 'react';

export const TimelinePhoto = React.createContext(null);

export function matches_photo(source, post, index) {
  if (!source || source.id !== post?.id || source.index !== index) {
    return false;
  }

  const media = post.media[index];
  return Boolean(media?.url && media.url === source.url && !media.video_url);
}

export function is_single_back(action) {
  return action.type === 'GO_BACK' || (action.type === 'POP' && action.payload?.count === 1);
}

export function is_vertical_drag(start, touch) {
  'worklet';
  const dy = Math.abs(touch.absoluteY - start.absoluteY);
  return dy > 8 && dy > Math.abs(touch.absoluteX - start.absoluteX);
}

export function is_back_swipe(start, end) {
  'worklet';
  // iOS can reset translation to zero when the pan activates.
  const dx = end.absoluteX - start.absoluteX;
  const dy = end.absoluteY - start.absoluteY;
  const horizontal = dx > Math.abs(dy) * 1.5;
  const quick_swipe = dx >= 32 && end.velocityX >= 800;
  return horizontal && end.velocityX > -300 && (dx >= 72 || quick_swipe);
}

export function photo_offset(source, destination, viewport) {
  if (!source?.width || !source.height || !destination?.width || !destination.height || !viewport?.height) {
    return null;
  }

  const matches_size = Math.abs(source.width - destination.width) < 1 && Math.abs(source.height - destination.height) < 1;
  const is_visible = frame => frame.bottom > viewport.top && frame.top < viewport.bottom;

  if (matches_size && is_visible(source) && is_visible(destination)) {
    return source.top - destination.top;
  } else {
    return null;
  }
}
