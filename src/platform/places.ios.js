import { requireOptionalNativeModule } from 'expo';

import { maps_url, normalize_places } from '../stores/models/places';

const maps = requireOptionalNativeModule('SunlitMaps');

export const SHOW_PLACES_TAB = Boolean(maps);

export const place_search = {
  fetch_nearby({ latitude, longitude }) {
    return maps.search('', latitude, longitude);
  },

  search_places({ query, latitude, longitude }) {
    return maps.search(query, latitude, longitude);
  },

  cancel_search() {
    maps.cancelSearch().catch(() => {});
  },

  normalize_places,
};

export function map_url_for_place({ name, latitude, longitude }) {
  return maps_url(name, latitude, longitude);
}
