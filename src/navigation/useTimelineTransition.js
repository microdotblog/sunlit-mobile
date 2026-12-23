import React from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Gesture } from 'react-native-gesture-handler';
import { Easing, measure, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { photo_layout_ready } from '../platform/photoTransition';
import { is_back_swipe, is_single_back, is_vertical_drag, matches_photo, photo_offset, TimelinePhoto } from './timelinePhoto';

const DURATION_MS = 200;
const LOAD_WAIT_MS = 450;

export function use_timeline_transition({ navigation, animate_photo, post, initial_index, can_swipe_back }) {
  const timeline_photo = React.useContext(TimelinePhoto);
  const [source] = React.useState(() => animate_photo ? timeline_photo.current : null);
  const viewport_ref = React.useRef(null);
  const photo_ref = useAnimatedRef();
  const page = useSharedValue(initial_index);
  const swipe_start = useSharedValue(null);
  const [is_moving, set_moving] = React.useState(() => matches_photo(source, post, initial_index));
  const phase = React.useRef(is_moving ? 'waiting' : 'open');
  const progress = useSharedValue(is_moving ? 0 : 1);
  const offset = useSharedValue(null);
  const displayed = React.useRef(false);
  const card_opacity = source?.card_opacity;

  useAnimatedReaction(
    () => offset.value !== null && progress.value > 0 && progress.value < 1,
    (moving_photo, previous) => {
      if (card_opacity && moving_photo !== previous) {
        card_opacity.value = moving_photo ? 0 : 1;
      }
    },
  );

  React.useLayoutEffect(() => {
    if (!source) {
      return;
    }

    if (timeline_photo.current === source) {
      timeline_photo.current = null;
    }

    const timeout = setTimeout(() => {
      if (phase.current === 'waiting') {
        phase.current = 'open';
        progress.value = 1;
        set_moving(false);
      }
    }, LOAD_WAIT_MS);

    return () => {
      clearTimeout(timeout);
      source.card_opacity.value = 1;
    };
  }, [source, timeline_photo, progress]);

  function measure_offset(viewport = viewport_ref.current?.getBoundingClientRect()) {
    if (!displayed.current || !matches_photo(source, post, page.value)) {
      return null;
    }

    return photo_offset(
      source.card_ref.current?.getBoundingClientRect(),
      photo_ref.current?.getBoundingClientRect(),
      viewport,
    );
  }

  function finish_opening() {
    if (phase.current === 'opening') {
      phase.current = 'open';
      set_moving(false);
    }
  }

  function on_display() {
    displayed.current = true;
    open();
  }

  function open() {
    if (phase.current !== 'waiting' || !displayed.current) {
      return;
    }

    const viewport = viewport_ref.current?.getBoundingClientRect();
    if (!photo_layout_ready(viewport)) {
      return;
    }

    phase.current = 'opening';
    offset.value = measure_offset(viewport);

    progress.value = withTiming(1, { duration: DURATION_MS, easing: Easing.linear }, finished => {
      if (finished) {
        scheduleOnRN(finish_opening);
      }
    });
  }

  function go_back() {
    if (phase.current === 'open' && navigation.isFocused() && navigation.canGoBack()) {
      navigation.goBack();
    }
  }

  const swipe_back = Gesture.Pan()
    .enabled(can_swipe_back && !is_moving)
    .maxPointers(1)
    .activeOffsetX(8)
    .failOffsetX(-8)
    .onTouchesDown((event, manager) => {
      if (event.numberOfTouches !== 1) {
        swipe_start.value = null;
        manager.fail();
        return;
      }

      const touch = event.allTouches[0];
      swipe_start.value = touch;
      if (page.value > 0) {
        const photo = measure(photo_ref);
        const y = touch.absoluteY;
        if (photo && y >= photo.pageY && y < photo.pageY + photo.height) {
          swipe_start.value = null;
          manager.fail();
        }
      }
    })
    .onTouchesMove((event, manager) => {
      if (swipe_start.value && is_vertical_drag(swipe_start.value, event.allTouches[0])) {
        manager.fail();
      }
    })
    .onEnd((event, success) => {
      if (success && swipe_start.value && is_back_swipe(swipe_start.value, event)) {
        scheduleOnRN(go_back);
      }
    });

  usePreventRemove(Boolean(source), ({ data }) => {
    if (!is_single_back(data.action) || !navigation.isFocused() || phase.current === 'waiting') {
      navigation.dispatch(data.action);
      return;
    }

    if (phase.current === 'closing') {
      return;
    }

    const distance = phase.current === 'opening' ? offset.value : measure_offset();
    phase.current = 'closing';
    set_moving(true);
    offset.value = distance;

    function finish_closing() {
      if (navigation.isFocused()) {
        navigation.dispatch(data.action);
      } else {
        progress.value = 1;
        phase.current = 'open';
        set_moving(false);
      }
    }

    const duration = DURATION_MS * progress.value;
    progress.value = withTiming(0, { duration, easing: Easing.linear }, finished => {
      if (finished) {
        scheduleOnRN(finish_closing);
      }
    });
  });

  const canvas_style = useAnimatedStyle(() => ({
    opacity: Math.min(progress.value * 1.6, 1),
  }));
  const photo_style = useAnimatedStyle(() => {
    const t = progress.value;
    const position = t * t * (3 - 2 * t);
    return {
      opacity: offset.value === null ? t : 1,
      transform: [{ translateY: (1 - position) * (offset.value ?? 0) }],
    };
  });
  const details_style = useAnimatedStyle(() => {
    const opacity = Math.max(0, (progress.value - 0.45) / 0.55);
    return { opacity, transform: [{ translateY: (1 - opacity) * 12 }] };
  });

  return {
    viewport_ref,
    photo_ref,
    swipe_back,
    pager_gesture: can_swipe_back ? Gesture.Native().requireExternalGestureToFail(swipe_back) : undefined,
    is_moving,
    photo_style,
    canvas_style,
    details_style,
    on_display: source ? on_display : undefined,
    on_layout: source ? open : undefined,
    on_page_change: index => { page.value = index; },
  };
}
