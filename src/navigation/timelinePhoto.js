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

export function is_back_swipe({ translationX, translationY, velocityX }) {
  'worklet';
  const horizontal = translationX > Math.abs(translationY) * 1.5;
  const quick_swipe = translationX >= 32 && velocityX >= 800;
  return horizontal && velocityX > -300 && (translationX >= 72 || quick_swipe);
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
