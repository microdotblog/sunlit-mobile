import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import { post_activity } from '../api/MicroBlogActivity';
import { app_info } from '../platform/appInfo';
import Auth from './Auth';
import { create_activity_reporter } from './createActivityReporter';

const Activity = create_activity_reporter({
  auth: Auth,
  is_active: () => AppState.currentState === 'active',
  storage: SecureStore,
  make_id: () => Crypto.randomUUID(),
  app_info,
  post_activity,
});

export default Activity;
