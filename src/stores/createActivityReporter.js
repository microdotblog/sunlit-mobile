import { reaction } from 'mobx';

const INSTALL_ID_KEY = 'ActivityInstallID';
const REPORT_INTERVAL_MS = 6 * 60 * 60 * 1000;

export function create_activity_reporter({ auth, is_active, storage, make_id, app_info, post_activity, now = Date.now }) {
  const pending_accounts = new Set();
  let pending_report = null;

  function observe_session() {
    return reaction(current_username, report, { fireImmediately: true });
  }

  function current_username() {
    if (auth.is_loading() || !auth.is_signed_in()) {
      return null;
    }

    return auth.profile_username;
  }

  function report() {
    const username = current_username();

    if (!username || !is_active() || pending_accounts.has(username)) {
      return pending_report;
    }

    pending_accounts.add(username);
    pending_report = send_report(username, pending_report);
    return pending_report;
  }

  async function send_report(username, previous_report) {
    try {
      await previous_report;
      const last_sent_key = `ActivityLastSent-${username}`;
      const last_sent = Number(await storage.getItemAsync(last_sent_key));

      if (last_sent > 0 && now() - last_sent < REPORT_INTERVAL_MS) {
        return;
      }

      let install_id = await storage.getItemAsync(INSTALL_ID_KEY);
      if (!install_id) {
        install_id = make_id();
        await storage.setItemAsync(INSTALL_ID_KEY, install_id);
      }

      if (is_active() && current_username() === username) {
        await post_activity({ ...app_info, token: auth.get_token(), install_id });
        await storage.setItemAsync(last_sent_key, String(now()));
      }
    } catch {
      return;
    } finally {
      pending_accounts.delete(username);
    }
  }

  return { observe_session, report };
}
