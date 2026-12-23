import React from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { createNativeBottomTabNavigator } from '@react-navigation/bottom-tabs/unstable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from 'react-native-screens/experimental';

import ComposeButton from '../components/ComposeButton';
import { sf_symbol } from './Icon';

export const Tabs = createNativeBottomTabNavigator();
export const tab_navigator_props = {
  screenLayout: ({ children, options }) => options.headerShown ? (
    <SafeAreaView edges={{ left: true, right: true }}>{children}</SafeAreaView>
  ) : children,
};

export function WelcomeSafeArea({ children }) {
  return <SafeAreaView edges={{ top: true, bottom: true, left: true, right: true }}>{children}</SafeAreaView>;
}

export function tab_options({ name, theme, navigation, account_button }) {
  const options = {
    headerLeft: account_button,
    headerShown: true,
    lazy: false,
    tabBarActiveTintColor: theme.colors.accent,
    tabBarInactiveTintColor: theme.colors.ink_soft,
    tabBarControllerMode: Number.parseInt(Platform.Version, 10) >= 18 ? 'tabBar' : undefined,
    tabBarMinimizeBehavior: 'none',
    tabBarIcon: { type: 'sfSymbol', name: sf_symbol(name.toLowerCase()) },
  };

  if (account_button && ['Timeline', 'Mentions', 'Discover'].includes(name)) {
    options.headerRight = () => <ComposeButton in_header navigation={navigation} />;
  } else if (name === 'Places') {
    options.unstable_headerRightItems = () => [{
      type: 'button',
      label: 'New check-in',
      icon: { type: 'sfSymbol', name: sf_symbol('add_location') },
      tintColor: theme.colors.ink,
      onPress: () => navigation.navigate('CheckIn'),
    }];
  }

  return options;
}

export function use_tab_width() {
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  return width - left - right;
}
