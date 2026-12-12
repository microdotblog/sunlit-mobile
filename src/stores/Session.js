import Auth from './Auth';
import Composer from './Composer';
import { SESSION_EXPIRED_MESSAGE } from './createAuthStore';
import Destinations from './Destinations';
import ExternalBlogs from './ExternalBlogs';
import PlaceSearch from './PlaceSearch';
import Places from './Places';
import Posts from './Posts';
import Push from './Push';
import ReplyDrafts from './ReplyDrafts';
import Uploads from './Uploads';
import Users from './Users';
import { on_session_expired } from './sessionEvents';
import { update_widgets } from '../widget/updateWidgets';

let stop_listening = null;

const Session = {
  start() {
    if (stop_listening) {
      return;
    }

    stop_listening = on_session_expired(() => {
      Session.expire();
    });
  },

  stop() {
    if (stop_listening) {
      stop_listening();
      stop_listening = null;
    }
  },

  async expire() {
    if (!Auth.is_signed_in()) {
      return;
    }

    Push.discard_device_token();
    await Auth.clear_invalid_session(SESSION_EXPIRED_MESSAGE);
    await Session.reset_stores();
    update_widgets();
  },

  async sign_out() {
    Push.unregister();
    await Auth.sign_out();
    await Session.reset_stores();
    update_widgets();
  },

  async reset_stores() {
    Composer.reset();
    Places.reset();
    PlaceSearch.reset();
    Posts.reset();
    Users.reset();
    ReplyDrafts.reset();
    Uploads.reset();
    await Promise.all([
      Destinations.reset(),
      ExternalBlogs.reset().catch(error => console.error('Could not forget external blogs.', error)),
    ]);
  },
};

export default Session;
