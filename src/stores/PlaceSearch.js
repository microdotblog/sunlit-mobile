import { place_search } from '../platform/places';
import { get_current_location } from './currentLocation';
import { create_place_search_store } from './createPlaceSearchStore';

const PlaceSearch = create_place_search_store({
  get_location: get_current_location,
  ...place_search,
});

export default PlaceSearch;
