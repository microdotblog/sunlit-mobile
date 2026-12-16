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
      <View style={[styles.pin, { backgroundColor: theme.colors.accent }]} />
    </View>
  );
}

const PIN_SIZE = 12;

const styles = StyleSheet.create({
  frame: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  pin: {
    borderColor: '#FFFFFF',
    borderRadius: PIN_SIZE / 2,
    borderWidth: 2,
    height: PIN_SIZE,
    left: '50%',
    marginLeft: -PIN_SIZE / 2,
    marginTop: -PIN_SIZE / 2,
    position: 'absolute',
    top: '50%',
    width: PIN_SIZE,
  },
});
