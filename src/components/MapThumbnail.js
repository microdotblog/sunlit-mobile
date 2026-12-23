import React from 'react';
import { StyleSheet, View } from 'react-native';

import PlaceMap from '../platform/PlaceMap';
import { use_theme } from '../theme/theme';

export default function MapThumbnail({ latitude, longitude, size = 56 }) {
  const theme = use_theme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { backgroundColor: theme.colors.pane, height: size, width: size }]}
    >
      <PlaceMap latitude={latitude} longitude={longitude} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 10,
    overflow: 'hidden',
  },
});
