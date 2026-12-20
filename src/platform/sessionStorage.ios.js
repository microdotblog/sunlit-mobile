import { requireOptionalNativeModule } from 'expo';
import * as SecureStore from 'expo-secure-store';

export const legacy_session = requireOptionalNativeModule('SunlitLegacySession');
export const token_storage_options = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};
