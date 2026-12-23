import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Application from 'expo-application';
import { observer } from 'mobx-react';

import Avatar from '../components/Avatar';
import { open_in_browser } from '../navigation/links';
import Icon from '../platform/Icon';
import { SHOW_PLACES_TAB } from '../platform/places';
import Auth from '../stores/Auth';
import Destinations from '../stores/Destinations';
import Places from '../stores/Places';
import Session from '../stores/Session';
import { use_theme } from '../theme/theme';

const CREDITS_URL = 'https://sunlit.io/';
const HELP_URL = 'https://help.micro.blog/';

function SettingsScreen({ navigation }) {
  const theme = use_theme();
  const version = `${Application.nativeApplicationVersion || ''} (${Application.nativeBuildVersion || ''})`;
  const destination = Destinations.selected_target();
  const check_in_destination = Destinations.selected_check_in_target();

  React.useEffect(() => {
    Destinations.load();
  }, []);

  function confirm_sign_out() {
    Alert.alert('Sign out of Micro.blog?', 'You can sign back in at any time.', [
      { style: 'cancel', text: 'Cancel' },
      {
        onPress: async () => {
          await Session.sign_out();
          navigation.popTo('Home');
        },
        style: 'destructive',
        text: 'Sign out',
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={{ backgroundColor: theme.colors.canvas }}>
      <View style={[styles.account, { backgroundColor: theme.colors.surface }]}>
        <Avatar size={48} uri={Auth.profile_photo || ''} />
        <View style={styles.account_copy}>
          <Text style={[styles.account_name, { color: theme.colors.ink }]}>{Auth.profile_name || Auth.profile_username}</Text>
          <Text style={[styles.account_username, { color: theme.colors.ink_soft }]}>@{Auth.profile_username}</Text>
        </View>
      </View>
      <SectionLabel title="Publishing" />
      <SettingsRow
        is_picker
        label="Publish new posts to"
        on_press={() => navigation.navigate('Destinations')}
        value={destination ? destination.name : ''}
      />
      {SHOW_PLACES_TAB && Auth.is_signed_in() ? (
        <>
          <SectionLabel title="Location check-ins" />
          <SettingsRow
            is_picker
            label="Check in to"
            on_press={() => navigation.navigate('Destinations', { purpose: 'check_ins' })}
            value={check_in_destination ? check_in_destination.name : ''}
          />
          <SettingsRow
            is_picker
            label="Schedule check-ins"
            on_press={() => navigation.navigate('CheckInDelay')}
            value={Places.delay().title}
          />
        </>
      ) : null}
      <SectionLabel title="About" />
      <SettingsRow label="sunlit.io" on_press={() => open_in_browser(CREDITS_URL)} />
      <SettingsRow label="help.micro.blog" on_press={() => open_in_browser(HELP_URL)} />
      <SettingsRow label="Version" value={version} />
      <Pressable
        accessibilityRole="button"
        onPress={confirm_sign_out}
        style={({ pressed }) => [
          styles.sign_out,
          { backgroundColor: pressed ? theme.colors.line : theme.colors.surface },
        ]}
      >
        <Text style={[styles.sign_out_label, { color: theme.colors.danger }]}>Sign out of Micro.blog</Text>
      </Pressable>
    </ScrollView>
  );
}

function SectionLabel({ title }) {
  const theme = use_theme();

  return <Text style={[styles.section_label, { color: theme.colors.ink }]}>{title}</Text>;
}

function SettingsRow({ label, value, on_press, is_picker = false }) {
  const theme = use_theme();

  return (
    <Pressable
      accessibilityRole={on_press ? 'button' : 'text'}
      android_ripple={on_press ? { color: theme.colors.selection } : undefined}
      disabled={!on_press}
      onPress={on_press}
      style={styles.row}
    >
      <Text style={[styles.row_label, { color: theme.colors.ink }]}>{label}</Text>
      {value || is_picker ? (
        <View style={styles.row_detail}>
          {value ? <Text style={[styles.row_value, { color: theme.colors.ink_soft }]}>{value}</Text> : null}
          {is_picker ? <Icon color={theme.colors.ink_soft} name="expand" scale_to_fit size={14} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  account: {
    alignItems: 'center',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 14,
    margin: 16,
    padding: 16,
  },
  account_copy: {
    flex: 1,
  },
  account_name: {
    fontSize: 17,
    fontWeight: '600',
  },
  account_username: {
    fontSize: 14,
  },
  section_label: {
    fontSize: 14,
    fontWeight: '700',
    paddingBottom: 8,
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  row: {
    alignItems: 'center',
    columnGap: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    rowGap: 4,
  },
  row_label: {
    fontSize: 16,
  },
  row_detail: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    maxWidth: '100%',
  },
  row_value: {
    flexShrink: 1,
    fontSize: 15,
  },
  sign_out: {
    alignSelf: 'center',
    borderRadius: 16,
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 24,
    minHeight: 52,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  sign_out_label: {
    fontSize: 16,
    textAlign: 'center',
  },
});

export default observer(SettingsScreen);
