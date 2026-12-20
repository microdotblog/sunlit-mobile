import React from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { ShareIntentProvider } from 'expo-share-intent';
import * as WebBrowser from 'expo-web-browser';
import { observer } from 'mobx-react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { MessageState } from './components/ListStates';
import PushHandler from './components/PushHandler';
import ShareIntentHandler from './components/ShareIntentHandler';
import { linking } from './navigation/linking';
import RootNavigator from './navigation/RootNavigator';
import { AppStatusBar } from './platform/StatusBar';
import Activity from './stores/Activity';
import AppStore from './stores/App';
import Auth from './stores/Auth';
import { build_navigation_theme, use_theme } from './theme/theme';
import { update_widgets } from './widget/updateWidgets';

WebBrowser.maybeCompleteAuthSession();

const navigation_ref = createNavigationContainerRef();

function App() {
  const theme = use_theme();
  const [is_navigation_ready, set_is_navigation_ready] = React.useState(false);

  React.useEffect(() => {
    AppStore.start();
    const stop_reporting = Activity.observe_session();

    const subscription = AppState.addEventListener('change', next_state => {
      if (next_state === 'active') {
        Activity.report();
      } else if (next_state === 'background') {
        update_widgets();
      }
    });

    return () => {
      subscription.remove();
      stop_reporting();
      AppStore.stop();
    };
  }, []);

  return (
    <ShareIntentProvider>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider>
          <KeyboardProvider>
            <AppStatusBar style={theme.is_dark ? 'light' : 'dark'} />
            {AppStore.is_hydrating || Auth.is_storage_unavailable ? (
              <View style={[styles.loading, { backgroundColor: theme.colors.canvas }]}>
                {AppStore.is_hydrating ? (
                  <ActivityIndicator color={theme.colors.accent} size="large" />
                ) : (
                  <MessageState
                    title="Couldn’t access your saved session"
                    message="Make sure your device is unlocked and try again."
                    action_title="Try again"
                    on_action={() => AppStore.start()}
                  />
                )}
              </View>
            ) : (
              <NavigationContainer
                linking={linking}
                onReady={() => set_is_navigation_ready(true)}
                ref={navigation_ref}
                theme={build_navigation_theme(theme)}
              >
                <RootNavigator />
              </NavigationContainer>
            )}
            <ShareIntentHandler is_navigation_ready={is_navigation_ready} navigation_ref={navigation_ref} />
            <PushHandler is_navigation_ready={is_navigation_ready} navigation_ref={navigation_ref} />
            <ToastOverlay />
          </KeyboardProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ShareIntentProvider>
  );
}

const ToastOverlay = observer(function ToastOverlay() {
  const theme = use_theme();
  const insets = useSafeAreaInsets();

  if (Platform.OS !== 'ios' || !AppStore.toast_message) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.toast_overlay, { paddingTop: insets.top + 12 }]}>
      <View style={[styles.toast, { backgroundColor: theme.colors.surface }]}>
        <Text style={[styles.toast_label, { color: theme.colors.ink }]}>{AppStore.toast_message}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loading: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  toast_overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
  },
  toast: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  toast_label: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default observer(App);
