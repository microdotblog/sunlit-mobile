import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { observer } from 'mobx-react';

import { back_button_options, compact_header, use_tab_header_height } from '../platform/headers';
import { photo_transition_options, uses_photo_stack } from '../platform/photoTransition';
import { SHOW_PLACES_TAB } from '../platform/places';
import { share_sheet_layout } from '../platform/shareSheet';
import { Tabs, tab_navigator_props, tab_options } from '../platform/tabs';
import AltTextScreen from '../screens/AltTextScreen';
import CheckInDelayScreen from '../screens/CheckInDelayScreen';
import CheckInScreen from '../screens/CheckInScreen';
import ComposerScreen from '../screens/ComposerScreen';
import ConversationScreen from '../screens/ConversationScreen';
import DestinationsScreen from '../screens/DestinationsScreen';
import DiscoverScreen from '../screens/DiscoverScreen';
import ExternalBlogScreen from '../screens/ExternalBlogScreen';
import FollowingScreen from '../screens/FollowingScreen';
import ImageViewerScreen from '../screens/ImageViewerScreen';
import MentionsScreen from '../screens/MentionsScreen';
import PlacesScreen from '../screens/PlacesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SettingsScreen from '../screens/SettingsScreen';
import TimelineScreen from '../screens/TimelineScreen';
import UploadsScreen from '../screens/UploadsScreen';
import Auth from '../stores/Auth';
import { use_theme } from '../theme/theme';
import { AccountButton, HeaderIconButton } from './headers';
import { TimelinePhoto } from './timelinePhoto';

const Stack = createNativeStackNavigator();

function conversation_options({ route }) {
  const options = compact_header('Conversation');
  const animate_photo = route.params?.animate_photo;

  if (animate_photo === true) {
    return { ...options, animation: 'none', ...photo_transition_options() };
  } else if (animate_photo === false) {
    return { ...options, animation: 'none' };
  } else {
    return options;
  }
}

const Home = observer(function Home() {
  const theme = use_theme();
  const header_height = use_tab_header_height();
  const is_signed_in = Auth.is_signed_in();

  function screen_options({ navigation, route }) {
    const account_button = is_signed_in ? () => <AccountButton navigation={navigation} /> : undefined;

    return {
      ...tab_options({ name: route.name, theme, navigation, account_button }),
      headerShadowVisible: false,
      headerStyle: {
        backgroundColor: theme.colors.canvas,
        height: route.name === 'Discover' ? undefined : header_height,
      },
    };
  }

  return (
    <Tabs.Navigator {...tab_navigator_props} screenOptions={screen_options}>
      <Tabs.Screen
        component={TimelineScreen}
        name="Timeline"
        navigationKey={is_signed_in ? 'signed-in' : 'welcome'}
        options={{ headerShown: is_signed_in }}
      />
      {is_signed_in ? <Tabs.Screen component={MentionsScreen} name="Mentions" /> : null}
      {is_signed_in && SHOW_PLACES_TAB ? <Tabs.Screen component={PlacesScreen} name="Places" /> : null}
      <Tabs.Screen component={DiscoverScreen} name="Discover" />
    </Tabs.Navigator>
  );
});

function RootNavigator() {
  const timeline_photo = React.useRef(null);

  return (
    <TimelinePhoto.Provider value={timeline_photo}>
      <RootStack show_places={SHOW_PLACES_TAB && Auth.is_signed_in()} />
    </TimelinePhoto.Provider>
  );
}

function use_stack_options() {
  const theme = use_theme();

  return {
    headerBackButtonDisplayMode: 'minimal',
    headerShadowVisible: false,
    headerStyle: { backgroundColor: theme.colors.canvas },
    headerTintColor: theme.colors.ink,
    statusBarStyle: theme.is_dark ? 'light' : 'dark',
  };
}

function detail_screens() {
  return (
    <Stack.Group screenOptions={back_button_options}>
      <Stack.Screen component={ConversationScreen} name="Conversation" options={conversation_options} />
      <Stack.Screen component={ProfileScreen} name="Profile" />
      <Stack.Screen component={FollowingScreen} name="Following" options={{ title: 'Following' }} />
      <Stack.Screen component={SettingsScreen} name="Settings" />
      <Stack.Screen
        component={ImageViewerScreen}
        name="ImageViewer"
        options={{
          animation: 'fade',
          headerShown: false,
          presentation: 'fullScreenModal',
          statusBarStyle: 'light',
        }}
      />
    </Stack.Group>
  );
}

function PhotoStack() {
  const options = use_stack_options();

  return (
    <Stack.Navigator screenLayout={share_sheet_layout} screenOptions={options}>
      {detail_screens()}
    </Stack.Navigator>
  );
}

function RootStack({ show_places }) {
  const options = use_stack_options();
  const after_composer_dismiss = React.useRef(null);

  function on_transition_end({ data }) {
    if (data.closing || !after_composer_dismiss.current) {
      return;
    }

    const show_confirmation = after_composer_dismiss.current;
    after_composer_dismiss.current = null;
    show_confirmation();
  }

  return (
    <Stack.Navigator
      screenLayout={share_sheet_layout}
      screenListeners={{ transitionEnd: on_transition_end }}
      screenOptions={options}
    >
      <Stack.Screen component={Home} name="Home" options={{ headerShown: false }} />
      {detail_screens()}
      {uses_photo_stack ? (
        <Stack.Screen
          component={PhotoStack}
          name="TimelinePhoto"
          options={{ animation: 'none', gestureEnabled: false, headerShown: false, presentation: 'transparentModal' }}
        />
      ) : null}
      <Stack.Screen name="Composer" options={{ presentation: 'fullScreenModal', title: 'New post' }}>
        {props => <ComposerScreen {...props} after_dismiss={after_composer_dismiss} />}
      </Stack.Screen>
      <Stack.Screen component={AltTextScreen} name="AltText" options={{ presentation: 'modal', title: 'Description' }} />
      {show_places ? (
        <Stack.Group>
          <Stack.Screen
            component={CheckInScreen}
            name="CheckIn"
            options={({ navigation }) => ({
              headerLeft: () => <HeaderIconButton icon="close" label="Close" on_press={() => navigation.goBack()} />,
              presentation: 'fullScreenModal',
              title: 'New check-in',
            })}
          />
          <Stack.Screen component={CheckInDelayScreen} name="CheckInDelay" options={{ presentation: 'modal', title: 'Schedule check-ins' }} />
        </Stack.Group>
      ) : null}
      <Stack.Screen component={DestinationsScreen} name="Destinations" options={{ presentation: 'modal', title: 'Post to' }} />
      <Stack.Group screenOptions={back_button_options}>
        <Stack.Screen component={ExternalBlogScreen} name="ExternalBlog" options={{ title: 'Add external blog' }} />
        <Stack.Screen component={UploadsScreen} name="Uploads" options={{ title: 'Micro.blog uploads' }} />
      </Stack.Group>
    </Stack.Navigator>
  );
}

export default observer(RootNavigator);
