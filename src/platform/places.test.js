import { describe, expect, it, mock } from 'bun:test';

import { create_place_search_store } from '../stores/createPlaceSearchStore';
import { build_check_in_post } from '../stores/models/places';
import * as android from './places.js';

const maps = {
  cancelSearch: mock(async () => {}),
  search: mock(async () => []),
};

mock.module('expo', () => ({
  requireOptionalNativeModule: name => name === 'SunlitMaps' ? maps : null,
}));

const ios = await import('./places.ios.js');
const origin = { latitude: 45.5231, longitude: -122.6765 };
const cafe = { name: 'Coffee & Tea', address: 'SE Grand Ave', latitude: 45.5232, longitude: -122.6766 };

function create_store() {
  return create_place_search_store({ get_location: async () => origin, ...ios.place_search });
}

describe('Places on iOS', () => {
  it('enables the tab and check-in settings only on iOS', () => {
    expect(ios.SHOW_PLACES_TAB).toBe(true);
    expect(android.SHOW_PLACES_TAB).toBe(false);
  });

  it('finds nearby venues, sorts by distance and posts only the selected venue', async () => {
    const store = create_store();
    maps.search.mockResolvedValueOnce([
      { name: 'Far Park', latitude: 45.53, longitude: -122.6765 },
      { ...cafe, name: '  ' },
      { ...cafe, latitude: 123 },
      cafe,
    ]);
    await store.start();

    expect(maps.search).toHaveBeenLastCalledWith('', origin.latitude, origin.longitude);
    expect(store.places.map(place => place.name)).toEqual(['Coffee & Tea', 'Far Park']);
    const [place] = store.places;
    expect(place.address).toBe(cafe.address);
    expect(ios.map_url_for_place(place)).toBe('https://maps.apple.com/?q=Coffee%20%26%20Tea&ll=45.5232,-122.6766');
    const post = build_check_in_post({ place, published: new Date() });
    expect(post.properties.checkin[0].properties).toEqual({
      name: [cafe.name],
      latitude: [cafe.latitude],
      longitude: [cafe.longitude],
      url: [ios.map_url_for_place(place)],
    });
  });

  it('keeps different branches of a venue when combining nearby and typed searches', async () => {
    const store = create_store();
    maps.search.mockResolvedValueOnce([cafe]);
    await store.start();
    maps.search.mockResolvedValueOnce([{ ...cafe, latitude: 45.532 }, { ...cafe, latitude: 45.5233 }]);
    store.set_query(' coffee ');
    await store.search();

    expect(maps.search).toHaveBeenLastCalledWith('coffee', origin.latitude, origin.longitude);
    expect(store.visible_places().map(place => place.latitude)).toEqual([cafe.latitude, 45.532]);
  });

  it('cancels a superseded query and discards results after leaving the screen', async () => {
    const store = create_store();
    await store.start();
    maps.cancelSearch.mockClear();
    store.set_query('co');
    const first = store.search();
    store.set_query('coffee');
    expect(maps.cancelSearch).toHaveBeenCalledTimes(1);
    maps.search.mockResolvedValueOnce([cafe]);
    const second = store.search();
    store.reset();
    await Promise.all([first, second]);

    expect(maps.cancelSearch).toHaveBeenCalledTimes(2);
    expect(store.status).toBe('idle');
    expect(store.origin).toBeNull();
    expect(store.search_results).toBeNull();
  });
});
