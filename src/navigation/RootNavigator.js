import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { observer } from 'mobx-react';

import { compact_header, use_tab_header_height } from '../platform/headers';
import Icon from '../platform/Icon';
import { SHOW_PLACES_TAB } from '../platform/places';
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
import TabBar from './TabBar';
import { TimelinePhoto } from './timelinePhoto';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function conversation_options({ route }) {
  const options = compact_header('Conversation');
  if (typeof route.params?.animate_photo === 'boolean') {
    options.animation = 'none';
    if (route.params.animate_photo) {
      options.presentation = 'transparentModal';
    }
  }
  return options;
}

const Home = observer(function Home() {
  const theme = use_theme();
  const header_height = use_tab_header_height();
  const is_signed_in = Auth.is_signed_in();

  return (
    <Tabs.Navigator
      screenOptions={({ navigation, route }) => ({
        headerRight: () => <AccountButton navigation={navigation} />,
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: theme.colors.canvas,
          height: route.name === 'Discover' ? undefined : header_height,
        },
        headerTitleAlign: 'left',
      })}
      tabBar={props => <TabBar {...props} />}
    >
      <Tabs.Screen
        component={TimelineScreen}
        name="Timeline"
        options={{ headerShown: is_signed_in, tabBarIcon: ({ color }) => <Icon color={color} name="timeline" size={24} /> }}
      />
      {is_signed_in ? (
        <Tabs.Screen
          component={MentionsScreen}
          name="Mentions"
          options={{ tabBarIcon: ({ color }) => <Icon color={color} name="mentions" size={24} /> }}
        />
      ) : null}
      {is_signed_in && SHOW_PLACES_TAB ? (
        <Tabs.Screen
          component={PlacesScreen}
          name="Places"
          options={{ tabBarIcon: ({ color }) => <Icon color={color} name="places" size={24} /> }}
        />
      ) : null}
      <Tabs.Screen
        component={DiscoverScreen}
        name="Discover"
        options={{ tabBarIcon: ({ color }) => <Icon color={color} name="discover" size={24} /> }}
      />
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

function RootStack({ show_places }) {
  const theme = use_theme();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.colors.canvas },
        headerTintColor: theme.colors.ink,
        statusBarStyle: theme.is_dark ? 'light' : 'dark',
      }}
    >
      <Stack.Screen component={Home} name="Home" options={{ headerShown: false }} />
      <Stack.Screen component={ConversationScreen} name="Conversation" options={conversation_options} />
      <Stack.Screen component={ProfileScreen} name="Profile" />
      <Stack.Screen component={FollowingScreen} name="Following" options={{ title: 'Following' }} />
      <Stack.Screen component={SettingsScreen} name="Settings" />
      <Stack.Screen
        component={ComposerScreen}
        name="Composer"
        options={({ navigation }) => ({
          headerLeft: () => <HeaderIconButton icon="close" label="Close" on_press={() => navigation.goBack()} />,
          presentation: 'fullScreenModal',
          title: 'New post',
        })}
      />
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
      <Stack.Screen component={ExternalBlogScreen} name="ExternalBlog" options={{ title: 'Add external blog' }} />
      <Stack.Screen component={UploadsScreen} name="Uploads" options={{ title: 'Micro.blog uploads' }} />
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
    </Stack.Navigator>
  );
}

export default observer(RootNavigator);
