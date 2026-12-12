import React from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Easing, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { is_single_back, matches_photo, photo_offset, TimelinePhoto } from './timelinePhoto';

const DURATION_MS = 300;
const LOAD_WAIT_MS = 450;

export function use_timeline_transition({ navigation, animate_photo, post, initial_index }) {
  const timeline_photo = React.useContext(TimelinePhoto);
  const [source] = React.useState(() => animate_photo ? timeline_photo.current : null);
  const viewport_ref = React.useRef(null);
  const photo_ref = React.useRef(null);
  const page = React.useRef(initial_index);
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

  function measure_offset() {
    if (!displayed.current || !matches_photo(source, post, page.current)) {
      return null;
    }

    return photo_offset(
      source.card_ref.current?.getBoundingClientRect(),
      photo_ref.current?.getBoundingClientRect(),
      viewport_ref.current?.getBoundingClientRect(),
    );
  }

  function finish_opening() {
    if (phase.current === 'opening') {
      phase.current = 'open';
      set_moving(false);
    }
  }

  function open() {
    displayed.current = true;
    if (phase.current !== 'waiting') {
      return;
    }

    phase.current = 'opening';
    offset.value = measure_offset();

    progress.value = withTiming(1, { duration: DURATION_MS, easing: Easing.linear }, finished => {
      if (finished) {
        scheduleOnRN(finish_opening);
      }
    });
  }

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
    is_moving,
    photo_style,
    canvas_style,
    details_style,
    on_display: source ? open : undefined,
    on_page_change: index => { page.current = index; },
  };
}
