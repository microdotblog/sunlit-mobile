import React from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { HeaderTitle } from '@react-navigation/elements';
import { BorderlessButton } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SFSymbol } from 'react-native-sfsymbols';

import { sf_symbol } from './Icon';

export const tab_actions_in_header = Platform.OS === 'ios';
export const allow_tab_title_scaling = Platform.OS !== 'ios';
export const more_button_style = Platform.OS === 'ios' ? { marginRight: 0, width: 36 } : undefined;

export function TabHeaderButton({ accessibilityHint, accessibilityLabel, children, onPress }) {
  const accessibility = { accessibilityHint, accessibilityLabel, accessibilityRole: 'button' };

  // iOS 26 treats taps on plain views as scroll-to-top taps on the navigation bar.
  if (Platform.OS === 'ios' && Number.parseInt(Platform.Version, 10) >= 26) {
    return (
      <BorderlessButton hitSlop={8} onPress={onPress}>
        <View accessible {...accessibility}>{children}</View>
      </BorderlessButton>
    );
  }

  return <Pressable {...accessibility} hitSlop={8} onPress={onPress}>{children}</Pressable>;
}

export function editor_header_options({ on_cancel, label, on_confirm, disabled = false, accent }, fallback) {
  if (Platform.OS !== 'ios') {
    return fallback;
  }

  const options = {
    unstable_headerRightItems: () => [{
      type: 'button',
      label,
      variant: Number.parseInt(Platform.Version, 10) >= 26 ? 'prominent' : 'done',
      tintColor: accent,
      disabled,
      onPress: on_confirm,
    }],
  };

  if (on_cancel) {
    options.unstable_headerLeftItems = ({ tintColor }) => [{
      type: 'button',
      label: 'Cancel',
      tintColor,
      onPress: on_cancel,
    }];
  }

  return options;
}

export function back_button_options({ navigation }) {
  if (Platform.OS !== 'ios') {
    return {};
  }

  return {
    headerLeft: ({ canGoBack, tintColor }) => canGoBack ? (
      <Pressable accessibilityLabel="Back" accessibilityRole="button" hitSlop={4} onPress={() => navigation.goBack()}>
        <SFSymbol
          color={tintColor}
          name="chevron.backward"
          size={20}
          style={{ height: 36, width: 36 }}
          weight="medium"
        />
      </Pressable>
    ) : null,
  };
}

export function header_right_buttons(buttons, render_buttons) {
  if (Platform.OS !== 'ios') {
    return { headerRight: render_buttons };
  }

  return {
    unstable_headerRightItems: ({ tintColor }) => buttons.map(({ icon, label, on_press, size }) => {
      if (size) {
        return {
          type: 'custom',
          element: (
            <Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={4} onPress={on_press}>
              <SFSymbol color={tintColor} name={sf_symbol(icon)} size={size} style={{ height: 36, width: 36 }} weight="medium" />
            </Pressable>
          ),
        };
      }

      return {
        type: 'button',
        label,
        accessibilityLabel: label,
        icon: { type: 'sfSymbol', name: sf_symbol(icon) },
        tintColor,
        onPress: on_press,
      };
    }),
  };
}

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
