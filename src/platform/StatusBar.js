import React from 'react';
import { Platform, StatusBar } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

export function AppStatusBar({ style }) {
  return Platform.OS === 'ios' ? null : <ExpoStatusBar style={style} />;
}

export const ViewerStatusBar = Platform.OS === 'ios' ? ScreenStatusBar : StatusBar;

function ScreenStatusBar({ hidden }) {
  const navigation = useNavigation();

  React.useLayoutEffect(() => {
    navigation.setOptions({ statusBarHidden: hidden });
  }, [navigation, hidden]);

  return null;
}
