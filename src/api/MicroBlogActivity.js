import { request_json } from './request';

const REQUEST_TIMEOUT_MS = 5000;

export async function post_activity({ token, install_id, platform, os_version, app_version, app_build }) {
  const controller = new AbortController();
  const timeout_id = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    await request_json('/account/stats', {
      method: 'POST',
      token,
      json: { app_name: 'Sunlit', platform, os_version, app_version, app_build, install_id },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout_id);
  }
}
