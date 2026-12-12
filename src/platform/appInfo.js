import { Platform } from 'react-native';
import * as Application from 'expo-application';

export const app_info = {
  platform: Platform.OS,
  os_version: String(Platform.OS === 'android' ? Platform.constants.Release : Platform.Version),
  app_version: Application.nativeApplicationVersion || '',
  app_build: Application.nativeBuildVersion || '',
};
