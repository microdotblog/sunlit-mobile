import React from 'react';
import { Platform } from 'react-native';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { SFSymbol } from 'react-native-sfsymbols';

const ICONS = {
  timeline: { android: 'photo-library', ios: 'bubble.left.and.bubble.right' },
  mentions: { android: 'alternate-email', ios: 'at' },
  discover: { android: 'search', ios: 'magnifyingglass' },
  places: { android: 'place', ios: 'mappin.and.ellipse' },
  grid: { android: 'view-grid-outline', android_component: MaterialCommunityIcons, ios: 'square.grid.2x2' },
  list: { android: 'view-agenda-outline', android_component: MaterialCommunityIcons, ios: 'rectangle.grid.1x2' },
  search: { android: 'search', ios: 'magnifyingglass' },
  close: { android: 'close', ios: 'xmark' },
  back: { android: 'arrow-back', ios: 'chevron.left' },
  settings: { android: 'settings', ios: 'gear' },
  bookmark: { android: 'bookmark', ios: 'bookmark.fill' },
  star: { android: 'star', ios: 'star.fill' },
  star_outline: { android: 'star-border', ios: 'star' },
  share: { android: 'share', ios: 'square.and.arrow.up' },
  open_in_browser: { android: 'open-in-browser', ios: 'safari' },
  conversation: { android: 'chat-bubble-outline', ios: 'bubble.left' },
  reply: { android: 'reply', ios: 'arrowshape.turn.up.left' },
  send: { android: 'send', ios: 'arrowshape.turn.up.left.fill' },
  play: { android: 'play-circle-filled', ios: 'play.circle.fill' },
  person: { android: 'person', ios: 'person.crop.circle' },
  people: { android: 'people-outline', ios: 'person.2' },
  link: { android: 'link', ios: 'link' },
  more: { android: 'more-vert', ios: 'ellipsis.circle' },
  check: { android: 'check', ios: 'checkmark' },
  compose: { android: 'add-a-photo', ios: 'square.and.pencil' },
  add_photo: { android: 'add-photo-alternate', ios: 'photo.badge.plus' },
  add_section: { android: 'add-photo-alternate', ios: 'rectangle.stack.badge.plus' },
  crop: { android: 'crop', ios: 'crop' },
  delete: { android: 'delete-outline', ios: 'trash' },
  description: { android: 'notes', ios: 'text.bubble' },
  expand: { android: 'expand-more', ios: 'chevron.down' },
  video: { android: 'videocam', ios: 'video.fill' },
  uploads: { android: 'cloud-upload', ios: 'icloud.and.arrow.up' },
  add_location: { android: 'add-location-alt', ios: 'mappin.and.ellipse' },
  my_location: { android: 'my-location', ios: 'location' },
  schedule: { android: 'schedule', ios: 'clock' },
};

export function sf_symbol(name) {
  return ICONS[name].ios;
}

export default function Icon({ name, size = 24, color, scale_to_fit = false }) {
  const icon = ICONS[name];

  if (!icon) {
    throw new Error(`Unknown icon: ${name}`);
  }

  if (Platform.OS === 'ios') {
    return (
      <SFSymbol
        color={color}
        name={icon.ios}
        resizeMode={scale_to_fit ? 'scale-aspect-fit' : 'center'}
        style={{ height: size, width: size }}
      />
    );
  }

  const AndroidIcon = icon.android_component || MaterialIcons;
  return <AndroidIcon color={color} name={icon.android} size={size} />;
}
