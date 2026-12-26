import React from 'react';
import { useIsFocused } from '@react-navigation/native';
import { createVideoPlayer } from 'expo-video';

import { create_video_playback } from './videoPlayback';

const playback = create_video_playback(createVideoPlayer, requestAnimationFrame);

export function use_video_playback(post_id, index, uri, is_current) {
  const is_focused = useIsFocused();
  const visible = is_focused && is_current;
  const player = React.useSyncExternalStore(
    playback.subscribe,
    () => visible ? playback.player_for(post_id, index, uri) : null,
  );

  React.useLayoutEffect(() => {
    if (player) {
      return playback.show(player);
    }
  }, [player]);

  function play() {
    if (visible) {
      playback.start(post_id, index, uri);
    }
  }

  return { player, play };
}

export function use_video_viewability(navigation) {
  return React.useCallback(({ changed }) => {
    if (navigation.isFocused()) {
      for (const { key, isViewable } of changed) {
        if (!isViewable) {
          playback.stop(key);
        }
      }
    }
  }, [navigation]);
}

export function stop_video(post_id) {
  playback.stop(post_id);
}
