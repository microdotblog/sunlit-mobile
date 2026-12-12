import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 1000;

function clamp_pan(offset, image_size, viewport, scale) {
  'worklet';
  const limit = Math.max(0, (image_size * scale - viewport) / 2);
  return Math.max(-limit, Math.min(limit, offset));
}

export default function ZoomablePage({ media, width, height, on_tap, on_dismiss, on_zoom_change }) {
  const [is_zoomed, set_is_zoomed] = React.useState(false);
  const [image_size, set_image_size] = React.useState({ width: media.width, height: media.height });
  const fit = image_size.width && image_size.height ? Math.min(width / image_size.width, height / image_size.height) : 0;
  const image_width = image_size.width * fit;
  const image_height = image_size.height * fit;
  const scale = useSharedValue(1);
  const saved_scale = useSharedValue(1);
  const translate_x = useSharedValue(0);
  const translate_y = useSharedValue(0);
  const saved_translate_x = useSharedValue(0);
  const saved_translate_y = useSharedValue(0);
  const dismiss_y = useSharedValue(0);

  function update_zoom(next_is_zoomed) {
    set_is_zoomed(next_is_zoomed);
    on_zoom_change(next_is_zoomed);
  }

  const pinch = Gesture.Pinch()
    .onUpdate(event => {
      scale.value = Math.min(Math.max(saved_scale.value * event.scale, 1), MAX_SCALE);
      translate_x.value = clamp_pan(translate_x.value, image_width, width, scale.value);
      translate_y.value = clamp_pan(translate_y.value, image_height, height, scale.value);
    })
    .onEnd(() => {
      if (scale.value <= 1.01) {
        scale.value = withTiming(1);
        translate_x.value = withTiming(0);
        translate_y.value = withTiming(0);
        saved_scale.value = 1;
        saved_translate_x.value = 0;
        saved_translate_y.value = 0;
        scheduleOnRN(update_zoom, false);
      } else {
        saved_scale.value = scale.value;
        saved_translate_x.value = translate_x.value;
        saved_translate_y.value = translate_y.value;
        scheduleOnRN(update_zoom, true);
      }
    });

  const zoomed_pan = Gesture.Pan()
    .enabled(is_zoomed)
    .onUpdate(event => {
      translate_x.value = clamp_pan(saved_translate_x.value + event.translationX, image_width, width, scale.value);
      translate_y.value = clamp_pan(saved_translate_y.value + event.translationY, image_height, height, scale.value);
    })
    .onEnd(() => {
      saved_translate_x.value = translate_x.value;
      saved_translate_y.value = translate_y.value;
    });

  const dismiss_pan = Gesture.Pan()
    .enabled(!is_zoomed)
    .maxPointers(1)
    .activeOffsetY([-12, 12])
    .failOffsetX([-12, 12])
    .onUpdate(event => {
      dismiss_y.value = event.translationY;
    })
    .onEnd((event, success) => {
      const should_dismiss =
        Math.abs(event.translationY) > DISMISS_DISTANCE || Math.abs(event.velocityY) > DISMISS_VELOCITY;

      if (success && should_dismiss) {
        scheduleOnRN(on_dismiss);
      } else {
        dismiss_y.value = withSpring(0);
      }
    });

  const double_tap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event, success) => {
      if (!success) {
        return;
      }

      if (scale.value > 1) {
        scale.value = withTiming(1);
        translate_x.value = withTiming(0);
        translate_y.value = withTiming(0);
        saved_scale.value = 1;
        saved_translate_x.value = 0;
        saved_translate_y.value = 0;
        scheduleOnRN(update_zoom, false);
      } else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        saved_scale.value = DOUBLE_TAP_SCALE;
        scheduleOnRN(update_zoom, true);
      }
    });

  const single_tap = Gesture.Tap().onEnd((event, success) => {
    if (success) {
      scheduleOnRN(on_tap);
    }
  });

  const gesture = Gesture.Simultaneous(
    pinch,
    is_zoomed ? zoomed_pan : dismiss_pan,
    Gesture.Exclusive(double_tap, single_tap),
  );

  const image_style = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(dismiss_y.value) / (DISMISS_DISTANCE * 4), 0.5),
    transform: [
      { translateX: clamp_pan(translate_x.value, image_width, width, scale.value) },
      { translateY: clamp_pan(translate_y.value, image_height, height, scale.value) + dismiss_y.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.page, { height, width }]}>
        <Animated.View style={[StyleSheet.absoluteFill, image_style]}>
          <Image
            accessibilityLabel={media.alt || undefined}
            cachePolicy="memory-disk"
            contentFit="contain"
            onLoad={({ source }) => set_image_size({ width: source.width, height: source.height })}
            source={{ uri: media.url }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: {
    overflow: 'hidden',
  },
});
