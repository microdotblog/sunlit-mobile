import React from 'react';
import { StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react';
import { GestureDetector } from 'react-native-gesture-handler';

import { MAX_CARD_PHOTO_HEIGHT } from '../theme/theme';
import MediaPager from './MediaPager';
import PostMediaItem from './PostMediaItem';

export function carousel_height(post, width) {
  return Math.min(Math.round(width * post.aspect_ratio), MAX_CARD_PHOTO_HEIGHT);
}

function PhotoCarousel({ post, width, on_press, on_long_press, initial_index = 0, on_page_change, on_display, pager_gesture }) {
  const [page_index, set_page_index] = React.useState(initial_index);
  const height = carousel_height(post, width);
  const media = post.media;
  const has_pages = media.length > 1;

  const current_index = Math.min(page_index, Math.max(0, media.length - 1));

  function change_page(index) {
    set_page_index(index);
    on_page_change?.(index);
  }

  function render_item({ item, index }) {
    return (
      <PostMediaItem
        blurhash={index === 0 ? post.blurhash : null}
        height={height}
        index={index}
        is_current={index === current_index}
        media={item}
        on_display={index === initial_index ? on_display : undefined}
        on_long_press={on_long_press}
        on_press={() => on_press(index)}
        post_id={post.id}
        width={width}
      />
    );
  }

  const pager = (
    <MediaPager
      key={width}
      media={media}
      on_page_change={change_page}
      page_index={current_index}
      render_item={render_item}
      width={width}
    />
  );

  return (
    <View style={{ height, width }}>
      {has_pages && pager_gesture ? <GestureDetector gesture={pager_gesture}>{pager}</GestureDetector> : pager}
      {has_pages ? <PageDots count={media.length} index={current_index} /> : null}
    </View>
  );
}

function PageDots({ count, index }) {
  const dots = Array.from({ length: count }, (_, dot_index) => dot_index);

  return (
    <View pointerEvents="none" style={styles.dots}>
      {dots.map(dot_index => (
        <View
          key={dot_index}
          style={[styles.dot, dot_index === index ? styles.dot_active : null]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderRadius: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    position: 'absolute',
  },
  dot: {
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 3.5,
    height: 7,
    width: 7,
  },
  dot_active: {
    backgroundColor: '#FFFFFF',
  },
});

export default observer(PhotoCarousel);
