import { Platform } from 'react-native';

export const uses_photo_stack = Platform.OS === 'ios';
export const supports_photo_transition = Platform.OS === 'android' || uses_photo_stack;

export function push_timeline_photo(navigation, params) {
  if (uses_photo_stack && params.animate_photo) {
    navigation.push('TimelinePhoto', { screen: 'Conversation', params });
  } else {
    navigation.push('Conversation', params);
  }
}

export function photo_layout_ready(viewport) {
  // A cached image can display before iOS applies the navigation bar inset.
  return !uses_photo_stack || viewport?.top > 0;
}

export function photo_transition_options(navigation) {
  if (uses_photo_stack) {
    return {
      contentStyle: { backgroundColor: 'transparent' },
      gestureEnabled: false,
      unstable_headerLeftItems: ({ tintColor }) => [{
        type: 'button',
        label: 'Back',
        icon: { type: 'sfSymbol', name: 'chevron.backward' },
        tintColor,
        onPress: () => navigation.goBack(),
      }],
    };
  }

  return { presentation: 'transparentModal' };
}
