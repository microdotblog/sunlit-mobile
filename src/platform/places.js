import { fetch_nearby_features, search_place_features } from '../api/OpenStreetMap';
import { normalize_photon_features } from '../stores/models/places';

export const SHOW_PLACES_TAB = false;

export const place_search = {
  fetch_nearby: fetch_nearby_features,
  search_places: search_place_features,
  normalize_places: normalize_photon_features,
};

export function map_url_for_place({ name, latitude, longitude }) {
  return `geo:${latitude},${longitude}?q=${latitude},${longitude}(${encodeURIComponent(name)})`;
}
