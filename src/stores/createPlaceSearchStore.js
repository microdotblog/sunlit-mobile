import { applySnapshot, flow, types } from 'mobx-state-tree';

import { filter_places, unique_places } from './models/places';

export const MIN_SEARCH_LENGTH = 2;

export function create_place_search_store({ get_location, fetch_nearby, search_places, normalize_places, cancel_search } = {}) {
  return types
    .model('PlaceSearch', {
      status: types.optional(types.enumeration('PlaceSearchStatus', ['idle', 'locating', 'loading', 'ready', 'error']), 'idle'),
      places: types.frozen([]),
      search_results: types.frozen(null),
      origin: types.frozen(null),
      query: types.optional(types.string, ''),
      is_searching: types.optional(types.boolean, false),
      error_message: types.maybeNull(types.string),
      error_code: types.maybeNull(types.string),
    })
    .volatile(() => ({
      generation: 0,
      search_token: 0,
    }))
    .actions(self => ({
      start: flow(function* () {
        self.generation += 1;
        self.search_token += 1;

        if (self.origin) {
          cancel_search?.();
        }

        const generation = self.generation;
        applySnapshot(self, { status: 'locating' });

        try {
          const origin = yield get_location();

          if (generation !== self.generation) {
            return;
          }

          self.origin = origin;
          self.status = 'loading';
          const items = yield fetch_nearby(origin);

          if (generation !== self.generation) {
            return;
          }

          self.places = normalize_places(items, origin);
          self.status = 'ready';
        } catch (error) {
          if (generation === self.generation) {
            self.status = 'error';
            self.error_message = error?.message || 'Could not find nearby places.';
            self.error_code = error?.code || null;
          }
        }
      }),

      set_query(query) {
        if (query === self.query) {
          return;
        }

        self.query = query;
        self.search_token += 1;

        if (self.is_searching && self.status !== 'loading') {
          cancel_search?.();
        }

        if (query.trim().length < MIN_SEARCH_LENGTH) {
          self.search_results = null;
          self.is_searching = false;
        } else {
          self.is_searching = Boolean(self.origin);
        }
      },

      search: flow(function* () {
        const query = self.query.trim();

        if (query.length < MIN_SEARCH_LENGTH || !self.origin || self.status === 'loading') {
          self.is_searching = false;
          return;
        }

        self.search_token += 1;
        const search_token = self.search_token;
        self.is_searching = true;

        try {
          const items = yield search_places({ query, ...self.origin });

          if (search_token !== self.search_token) {
            return;
          }

          const nearby_matches = filter_places(self.places, query);
          const found = normalize_places(items, self.origin);
          self.search_results = unique_places([...nearby_matches, ...found]);
        } catch (error) {
          if (search_token === self.search_token) {
            self.search_results = filter_places(self.places, query);
          }
        } finally {
          if (search_token === self.search_token) {
            self.is_searching = false;
          }
        }
      }),

      reset() {
        self.generation += 1;
        self.search_token += 1;

        if (self.origin) {
          cancel_search?.();
        }

        applySnapshot(self, {});
      },
    }))
    .views(self => ({
      visible_places() {
        if (self.query.trim().length >= MIN_SEARCH_LENGTH && self.search_results) {
          return self.search_results;
        } else {
          return filter_places(self.places, self.query);
        }
      },

      is_search_query() {
        return self.query.trim().length >= MIN_SEARCH_LENGTH;
      },
    }))
    .create();
}
