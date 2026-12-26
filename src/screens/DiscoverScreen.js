import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { useIsFocused, useScrollToTop } from '@react-navigation/native';
import { observer } from 'mobx-react';

import { LoadingFooter, LoadingState, MessageState } from '../components/ListStates';
import ComposeButton from '../components/ComposeButton';
import { grid_layout } from '../components/PhotoGrid';
import PhotoTile from '../components/PhotoTile';
import TimelineCard from '../components/TimelineCard';
import { use_post_list } from '../components/usePostList';
import { use_video_viewability } from '../components/useVideoPlayback';
import UserRow from '../components/UserRow';
import { tab_actions_in_header } from '../platform/headers';
import Icon from '../platform/Icon';
import { use_tab_width } from '../platform/tabs';
import Auth from '../stores/Auth';
import Posts from '../stores/Posts';
import Users from '../stores/Users';
import { SEARCH_KEY } from '../stores/createUsersStore';
import { GRID_GAP, use_theme } from '../theme/theme';

const DISCOVER_KEY = 'discover';
const SEARCH_DELAY_MS = 300;
const PHOTO_MODES = [
  { id: 'grid', label: 'Show as grid' },
  { id: 'list', label: 'Show as list' },
];
const SIGNED_IN_MODES = [...PHOTO_MODES, { id: 'search', label: 'Search people' }];

function DiscoverScreen({ navigation }) {
  const theme = use_theme();
  const width = use_tab_width();
  const list_ref = React.useRef(null);
  const on_viewability_change = use_video_viewability(navigation);
  const [mode, set_mode] = React.useState('grid');
  const [query, set_query] = React.useState('');
  const is_signed_in = Auth.is_signed_in();
  const is_searching = is_signed_in && mode === 'search';
  const is_focused = useIsFocused();
  const list = use_post_list(DISCOVER_KEY, { enabled: is_focused });

  useScrollToTop(list_ref);

  React.useLayoutEffect(() => {
    function select_mode(next_mode) {
      if (next_mode === mode) {
        list_ref.current?.scrollToOffset({ animated: true, offset: 0 });
      } else {
        set_mode(next_mode);
      }
    }

    navigation.setOptions({
      headerTitleAlign: 'center',
      headerTitle: () => (
        <DiscoverModeControl mode={mode} modes={is_signed_in ? SIGNED_IN_MODES : PHOTO_MODES} on_select={select_mode} />
      ),
    });
  }, [navigation, mode, is_signed_in]);

  React.useEffect(() => {
    if (!is_signed_in) {
      set_mode(current => current === 'search' ? 'grid' : current);
      set_query('');
    }
  }, [is_signed_in]);

  React.useEffect(() => {
    if (!is_searching) {
      return;
    }

    const timeout_id = setTimeout(() => {
      Users.search(query);
    }, SEARCH_DELAY_MS);

    return () => {
      clearTimeout(timeout_id);
    };
  }, [query, is_searching]);

  if (is_searching) {
    return <SearchResults navigation={navigation} on_change_query={set_query} query={query} />;
  }

  if (!list || (list.is_loading && list.items.length === 0)) {
    return <LoadingState />;
  }

  const posts = list.posts();

  if (posts.length === 0 && list.error_message) {
    return (
      <MessageState
        action_title="Try again"
        message={list.error_message}
        on_action={() => Posts.refresh(DISCOVER_KEY)}
        title="Couldn't load Discover"
      />
    );
  }

  const { columns, tile_size } = grid_layout(width);
  const is_grid = mode === 'grid';

  function render_item({ item }) {
    if (is_grid) {
      return (
        <PhotoTile caption={`@${item.author.username}`} navigation={navigation} post={item} size={tile_size} />
      );
    }

    return <TimelineCard navigation={navigation} post={item} width={width} />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        ListFooterComponent={<LoadingFooter is_loading={list.is_loading_more} />}
        columnWrapperStyle={is_grid ? styles.grid_row : undefined}
        contentContainerStyle={is_grid ? styles.grid : null}
        data={posts}
        key={is_grid ? `grid-${columns}` : 'list'}
        keyExtractor={item => item.id}
        numColumns={is_grid ? columns : 1}
        onEndReached={() => Posts.load_more(DISCOVER_KEY)}
        onEndReachedThreshold={1.5}
        onViewableItemsChanged={is_grid ? undefined : on_viewability_change}
        ref={list_ref}
        refreshControl={
          <RefreshControl
            colors={[theme.colors.accent]}
            onRefresh={() => Posts.refresh(DISCOVER_KEY)}
            progressBackgroundColor={theme.colors.canvas}
            refreshing={list.is_refreshing}
          />
        }
        renderItem={render_item}
        style={{ backgroundColor: theme.colors.canvas }}
      />
      {tab_actions_in_header ? null : <ComposeButton navigation={navigation} />}
    </View>
  );
}

function DiscoverModeControl({ modes, mode, on_select }) {
  const theme = use_theme();
  const background = theme.is_dark ? theme.colors.surface : theme.colors.canvas;

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.mode_control, { backgroundColor: background, borderColor: theme.colors.line }]}
    >
      {modes.map(({ id, label }) => {
        const is_selected = mode === id;

        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="tab"
            accessibilityState={{ selected: is_selected }}
            key={id}
            onPress={() => on_select(id)}
            style={styles.segment}
          >
            <View style={[styles.indicator, { backgroundColor: is_selected ? theme.colors.line : background }]}>
              <Icon color={theme.colors.ink} name={id} size={22} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const SearchResults = observer(function SearchResults({ navigation, query, on_change_query }) {
  const theme = use_theme();
  const list = Users.get_list(SEARCH_KEY);
  const users = list ? list.users() : [];
  const has_query = query.trim().length >= 2;

  function render_body() {
    if (!has_query) {
      return null;
    }

    if (list?.is_loading && users.length === 0) {
      return <LoadingState />;
    }

    if (list?.error_message) {
      return <MessageState message={list.error_message} />;
    }

    if (list?.did_load && users.length === 0) {
      return <MessageState message="No people found." />;
    }

    return (
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={users}
        keyboardShouldPersistTaps="handled"
        keyExtractor={item => item.username}
        renderItem={({ item }) => (
          <UserRow on_press={() => navigation.push('Profile', { username: item.username })} user={item} />
        )}
      />
    );
  }

  return (
    <View style={[styles.search_screen, { backgroundColor: theme.colors.canvas }]}>
      <View style={[styles.search_field, { backgroundColor: theme.colors.surface }]}>
        <Icon color={theme.colors.ink_soft} name="search" size={20} />
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          onChangeText={on_change_query}
          placeholder="Search people"
          placeholderTextColor={theme.colors.ink_soft}
          returnKeyType="search"
          style={[styles.search_input, { color: theme.colors.ink }]}
          value={query}
        />
      </View>
      {render_body()}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  mode_control: {
    borderRadius: 25,
    borderWidth: 1,
    flexDirection: 'row',
  },
  segment: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  indicator: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  grid: {
    paddingTop: GRID_GAP,
  },
  grid_row: {
    gap: GRID_GAP,
    marginBottom: 10,
    paddingHorizontal: GRID_GAP,
  },
  search_screen: {
    flex: 1,
  },
  search_field: {
    alignItems: 'center',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 14,
  },
  search_input: {
    flex: 1,
    fontSize: 16,
    height: 48,
  },
});

export default observer(DiscoverScreen);
