import React from 'react';
import { useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaView } from 'react-native-safe-area-context';

import TabBar from '../navigation/TabBar';
import Icon from './Icon';

export const Tabs = createBottomTabNavigator();
export const tab_navigator_props = {
  tabBar: props => <TabBar {...props} />,
};

export function WelcomeSafeArea({ children }) {
  return <SafeAreaView edges={['top']} style={{ flex: 1 }}>{children}</SafeAreaView>;
}

export function tab_options({ name, account_button }) {
  return {
    headerRight: account_button,
    headerRightContainerStyle: { paddingRight: 16 },
    headerTitleAlign: 'left',
    tabBarIcon: ({ color }) => <Icon color={color} name={name.toLowerCase()} size={24} />,
  };
}

export function use_tab_width() {
  return useWindowDimensions().width;
}
