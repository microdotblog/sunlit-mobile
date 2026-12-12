import React from 'react';
import { FlatList } from 'react-native';

export default function MediaPager({ media, width, page_index, on_page_change, render_item, is_zoomed = false }) {
  const initial_index = React.useRef(page_index);

  function handle_scroll_end(event) {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    on_page_change(Math.max(0, Math.min(index, media.length - 1)));
  }

  return (
    <FlatList
      data={media}
      getItemLayout={(_, index) => ({ index, length: width, offset: width * index })}
      horizontal
      initialScrollIndex={initial_index.current}
      keyExtractor={(item, index) => `${index}:${item.video_url || item.url}`}
      onMomentumScrollEnd={handle_scroll_end}
      pagingEnabled
      renderItem={render_item}
      scrollEnabled={!is_zoomed && media.length > 1}
      showsHorizontalScrollIndicator={false}
    />
  );
}
