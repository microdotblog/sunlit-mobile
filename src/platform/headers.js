import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { HeaderTitle } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function use_tab_header_height() {
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();

  if (Platform.OS !== 'android') {
    return undefined;
  }

  if (Math.min(width, height) >= 600) {
    return top + 64;
  } else if (width > height) {
    return top + 48;
  } else {
    return top + 56;
  }
}

export const tab_title_style = Platform.select({
  ios: { fontSize: 22, fontWeight: '600' },
});

export function compact_header(title) {
  if (Platform.OS === 'android') {
    return {
      // An empty native title removes the toolbar's extra inset after the back button.
      title: '',
      headerTitle: ({ tintColor }) => (
        <HeaderTitle style={{ marginStart: -4 }} tintColor={tintColor}>{title}</HeaderTitle>
      ),
    };
  } else {
    return { title };
  }
}
