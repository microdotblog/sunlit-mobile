import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';

import Icon from '../platform/Icon';
import { use_theme } from '../theme/theme';

const MAX_TAP_DISTANCE = 10;

export default function PostMediaItem({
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
  const [is_playing, set_is_playing] = React.useState(false);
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

    if (is_video && !is_playing) {
      set_is_playing(true);
    } else if (on_press) {
      on_press();
    }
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
      {is_video && is_playing ? (
        <InlineVideo content_fit={content_fit} uri={media.video_url} />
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
      {is_video && !is_playing ? (
        <View pointerEvents="none" style={styles.play_badge}>
          <Icon color="#FFFFFF" name="play" size={56} />
        </View>
      ) : null}
    </Pressable>
  );
}

function InlineVideo({ uri, content_fit }) {
  const player = useVideoPlayer(uri, video_player => {
    video_player.loop = true;
    video_player.play();
  });

  return (
    <VideoView
      contentFit={content_fit}
      nativeControls={false}
      player={player}
      style={StyleSheet.absoluteFill}
    />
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
