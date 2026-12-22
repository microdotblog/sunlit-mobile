import React from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { createNativeBottomTabNavigator } from '@react-navigation/bottom-tabs/unstable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-screens/experimental';

import { sf_symbol } from './Icon';

export const Tabs = createNativeBottomTabNavigator();
export const tab_navigator_props = {
  screenLayout: ({ children, options }) => (
    <SafeAreaView edges={{ left: true, right: true, bottom: !options.headerShown }}>
      {children}
    </SafeAreaView>
  ),
};

export function tab_options(name, theme) {
  return {
    headerShown: true,
    lazy: false,
    tabBarActiveTintColor: theme.colors.accent,
    tabBarInactiveTintColor: theme.colors.ink_soft,
    tabBarControllerMode: Number.parseInt(Platform.Version, 10) >= 18 ? 'tabBar' : undefined,
    tabBarMinimizeBehavior: 'none',
    tabBarIcon: { type: 'sfSymbol', name: sf_symbol(name.toLowerCase()) },
  };
}

export function use_tab_width() {
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return width - left - right;
}

export function TabOverlay({ children }) {
  return (
    <SafeAreaView edges={{ bottom: true }} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {children}
    </SafeAreaView>
  );
}
