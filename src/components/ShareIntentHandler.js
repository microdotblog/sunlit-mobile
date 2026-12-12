import React from 'react';
import { Alert } from 'react-native';
import { useShareIntentContext } from 'expo-share-intent';
import { observer } from 'mobx-react';

import AppStore from '../stores/App';
import Auth from '../stores/Auth';
import Composer from '../stores/Composer';
import { import_share } from '../stores/shareImport';

function ShareIntentHandler({ navigation_ref, is_navigation_ready }) {
  const { hasShareIntent, shareIntent, resetShareIntent, error } = useShareIntentContext();
  const is_ready = is_navigation_ready && !AppStore.is_hydrating;
  const is_signed_in = Auth.is_signed_in();

  React.useEffect(() => {
    if (error) {
      AppStore.show_toast('Sunlit could not open what you shared.');
      resetShareIntent();
    }
  }, [error]);

  React.useEffect(() => {
    if (!hasShareIntent || !is_ready) {
      return;
    }

    if (!is_signed_in) {
      AppStore.show_toast('Sign in to post to your blog from Sunlit');
      resetShareIntent();
      return;
    }

    if (Composer.is_posting) {
      AppStore.show_toast('Sunlit is still posting. Share again when it’s done.');
      resetShareIntent();
      return;
    }

    let is_cancelled = false;

    async function open_share() {
      try {
        const { assets, text } = await import_share(shareIntent);

        if (is_cancelled || !Auth.is_signed_in()) {
          return;
        }

        const choice = Composer.has_content() ? await choose_share_action() : 'replace';

        if (is_cancelled || !Auth.is_signed_in() || choice === 'keep') {
          return;
        }

        if (Composer.is_posting) {
          AppStore.show_toast('Sunlit is still posting. Share again when it’s done.');
          return;
        }

        if (choice === 'add') {
          Composer.add_share(assets, text);
          if (navigation_ref.getCurrentRoute()?.name === 'AltText') {
            return;
          }
        } else {
          Composer.start(assets, text);
        }

        navigation_ref.navigate('Composer', undefined, { pop: true });
      } catch (error) {
        if (!is_cancelled) {
          AppStore.show_toast(error?.message || 'Could not open what you shared');
        }
      } finally {
        if (!is_cancelled) {
          resetShareIntent();
        }
      }
    }

    open_share();

    return () => {
      is_cancelled = true;
    };
  }, [hasShareIntent, shareIntent, is_ready, is_signed_in]);

  return null;
}

function choose_share_action() {
  return new Promise(resolve => {
    Alert.alert('You have an unfinished post', 'Add what you shared to this post or replace it and discard your edits?', [
      { text: 'Keep editing', style: 'cancel', onPress: () => resolve('keep') },
      { text: 'Replace', style: 'destructive', onPress: () => resolve('replace') },
      { text: 'Add to post', onPress: () => resolve('add') },
    ]);
  });
}

export default observer(ShareIntentHandler);
