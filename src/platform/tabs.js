import React from 'react';
import { useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import TabBar from '../navigation/TabBar';
import Icon from './Icon';

export const Tabs = createBottomTabNavigator();
export const tab_navigator_props = {
  tabBar: props => <TabBar {...props} />,
};

export function tab_options(name) {
  return {
    headerRightContainerStyle: { paddingRight: 16 },
    headerTitleAlign: 'left',
    tabBarIcon: ({ color }) => <Icon color={color} name={name.toLowerCase()} size={24} />,
  };
}

export function use_tab_width() {
  return useWindowDimensions().width;
}

export function TabOverlay({ children }) {
  return children;
}
