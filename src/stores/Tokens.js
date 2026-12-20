import { applySnapshot, flow, types } from 'mobx-state-tree';
import * as SecureStore from 'expo-secure-store';

import { token_storage_options } from '../platform/sessionStorage';

const TOKENS_STORAGE_KEY = 'Tokens';

function save_tokens(snapshot) {
  return SecureStore.setItemAsync(TOKENS_STORAGE_KEY, JSON.stringify(snapshot), token_storage_options);
}

export const TokensStore = types
  .model('Tokens', {
    user_token: types.maybeNull(types.string),
    pending_oauth_state: types.maybeNull(types.string),
    profile: types.frozen(null),
  })
  .volatile(() => ({
    did_hydrate: false,
  }))
  .actions(self => ({
    hydrate: flow(function* (force = false) {
      if (self.did_hydrate && !force) {
        return 'loaded';
      }

      let data;
      try {
        data = yield SecureStore.getItemAsync(TOKENS_STORAGE_KEY);
      } catch {
        self.did_hydrate = false;
        return 'unavailable';
      }

      try {
        applySnapshot(self, data === null ? {} : JSON.parse(data));
      } catch {
        applySnapshot(self, {});
      }

      self.did_hydrate = true;
      return data === null ? 'missing' : 'loaded';
    }),

    import_session: flow(function* (user_token, profile) {
      const snapshot = { user_token, pending_oauth_state: null, profile };
      yield save_tokens(snapshot);
      applySnapshot(self, snapshot);
    }),

    persist: flow(function* () {
      const snapshot = {
        user_token: self.user_token,
        pending_oauth_state: self.pending_oauth_state,
        profile: self.profile,
      };

      if (!snapshot.user_token && !snapshot.pending_oauth_state) {
        yield SecureStore.deleteItemAsync(TOKENS_STORAGE_KEY);
        return;
      }

      yield save_tokens(snapshot);
    }),

    set_user_token: flow(function* (token = '') {
      const trimmed_token = `${token || ''}`.trim();
      self.user_token = trimmed_token || null;
      yield self.persist();
      return self.user_token;
    }),

    clear_user_token: flow(function* () {
      self.user_token = null;
      self.profile = null;
      yield self.persist();
    }),

    set_profile: flow(function* (profile = null) {
      self.profile = profile;
      yield self.persist();
    }),

    set_pending_oauth_state: flow(function* (state = '') {
      const trimmed_state = `${state || ''}`.trim();
      self.pending_oauth_state = trimmed_state || null;
      yield self.persist();
      return self.pending_oauth_state;
    }),

    clear_pending_oauth_state: flow(function* () {
      self.pending_oauth_state = null;
      yield self.persist();
    }),

    clear_all: flow(function* () {
      applySnapshot(self, {});
      yield SecureStore.deleteItemAsync(TOKENS_STORAGE_KEY);
    }),
  }))
  .views(self => ({
    get_user_token() {
      return `${self.user_token || ''}`.trim();
    },

    has_user_token() {
      return self.get_user_token().length > 0;
    },

    get_profile() {
      return self.profile;
    },

    get_pending_oauth_state() {
      return `${self.pending_oauth_state || ''}`.trim();
    },

    has_pending_oauth_state() {
      return self.get_pending_oauth_state().length > 0;
    },
  }));

export default TokensStore.create();
