import { Platform, Share } from 'react-native';

export function share_url(url) {
  return Share.share(Platform.OS === 'ios' ? { url } : { message: url });
}
