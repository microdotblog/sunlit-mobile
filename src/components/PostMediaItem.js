import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { VideoView } from 'expo-video';

import Icon from '../platform/Icon';
import { use_theme } from '../theme/theme';
import { use_video_playback } from './useVideoPlayback';

const MAX_TAP_DISTANCE = 10;

export default function PostMediaItem(props) {
  if (props.media.video_url) {
    return <VideoItem {...props} />;
  }
  return <MediaItem {...props} />;
}

function VideoItem(props) {
  const { post_id, index, is_current, media, on_press } = props;
  const { player, play } = use_video_playback(post_id, index, media.video_url, is_current);

  return <MediaItem {...props} on_press={player ? on_press : play} player={player} />;
}

function MediaItem({
  player,
  media,
  blurhash = null,
  width,
  height,
  content_fit = 'cover',
  on_display,
  on_press,
  on_long_press,
}) {
  const theme = use_theme();
  const press_start = React.useRef(null);
  const is_video = Boolean(media.video_url);
  const placeholder = resolve_placeholder(blurhash);
  const background_color = content_fit === 'contain' || !media.url ? '#000000' : theme.colors.surface;

  function start_press({ nativeEvent }) {
    press_start.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, moved: false };
  }

  function track_movement({ nativeEvent }) {
    const start = press_start.current;
    if (start && Math.hypot(nativeEvent.pageX - start.x, nativeEvent.pageY - start.y) > MAX_TAP_DISTANCE) {
      start.moved = true;
    }
  }

  function handle_press(event) {
    if (event.nativeEvent.pageX != null) {
      track_movement(event);
      if (press_start.current?.moved) {
        return;
      }
    }

    on_press?.();
  }

  return (
    <Pressable
      accessibilityLabel={media.alt || (is_video ? 'Play video' : undefined)}
      accessibilityRole="imagebutton"
      delayLongPress={350}
      onLongPress={on_long_press}
      onPress={handle_press}
      onPressMove={track_movement}
      onTouchStart={start_press}
      style={[styles.frame, { backgroundColor: background_color, height, width }]}
    >
      {player ? (
        <VideoView
          contentFit={content_fit}
          nativeControls={false}
          player={player}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      ) : media.url ? (
        <Image
          accessibilityIgnoresInvertColors
          cachePolicy="memory-disk"
          contentFit={content_fit}
          onDisplay={on_display}
          placeholder={placeholder}
          placeholderContentFit="cover"
          recyclingKey={media.url}
          source={{ uri: media.url }}
          style={StyleSheet.absoluteFill}
          transition={on_display ? 0 : 160}
        />
      ) : null}
      {is_video && !player ? (
        <View pointerEvents="none" style={styles.play_badge}>
          <Icon color="#FFFFFF" name="play" size={56} />
        </View>
      ) : null}
    </Pressable>
  );
}

function resolve_placeholder(blurhash) {
  if (blurhash) {
    return { blurhash };
  } else {
    return undefined;
  }
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
  play_badge: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
