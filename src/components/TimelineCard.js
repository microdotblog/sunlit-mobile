import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { observer } from 'mobx-react';
import Animated, { useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { TimelinePhoto } from '../navigation/timelinePhoto';
import ContextMenu from '../platform/ContextMenu';
import { push_timeline_photo, supports_photo_transition } from '../platform/photoTransition';
import { use_theme } from '../theme/theme';
import Avatar from './Avatar';
import PhotoCarousel from './PhotoCarousel';
import { build_post_actions, perform_post_action } from './postActions';

function TimelineCard({ post, width, navigation }) {
  const theme = use_theme();
  const actions = build_post_actions(post);
  const timeline_photo = React.useContext(TimelinePhoto);
  const reduce_motion = useReducedMotion();
  const card_ref = React.useRef(null);
  const card_opacity = useSharedValue(1);

  function open_conversation(index) {
    const media = post.media[index];
    if (!supports_photo_transition || !media?.url || media.video_url) {
      navigation.push('Conversation', { id: post.id, index });
      return;
    }

    if (!navigation.isFocused() || timeline_photo.current) {
      return;
    }

    const animate_photo = !reduce_motion && Boolean(card_ref.current);
    if (animate_photo) {
      timeline_photo.current = { id: post.id, index, url: media.url, card_ref, card_opacity };
    }

    push_timeline_photo(navigation, { id: post.id, index, animate_photo });
  }

  return (
    <Animated.View ref={card_ref} style={[styles.card, { backgroundColor: theme.colors.canvas, opacity: card_opacity }]}>
      <ContextMenu actions={actions} on_action={action_id => perform_post_action(navigation, post, action_id)}>
        {({ open_menu }) => (
          <PhotoCarousel
            on_long_press={open_menu}
            on_press={open_conversation}
            post={post}
            width={width}
          />
        )}
      </ContextMenu>
      <View pointerEvents="none" style={[styles.bubble, { backgroundColor: theme.colors.bubble }]}>
        <Avatar size={28} uri={post.author.avatar} />
        <Text numberOfLines={1} style={[styles.handle, { color: theme.colors.ink }]}>
          @{post.author.username}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 5,
  },
  bubble: {
    alignItems: 'center',
    borderRadius: 20,
    flexDirection: 'row',
    gap: 6,
    left: 8,
    maxWidth: '80%',
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 6,
    position: 'absolute',
    top: 8,
  },
  handle: {
    flexShrink: 1,
    fontSize: 14,
  },
});

export default observer(TimelineCard);
