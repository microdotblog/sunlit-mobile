import React from 'react';
import { Image } from 'expo-image';

import { tiles_around, TILE_SIZE } from '../api/OpenStreetMap';
import { USER_AGENT } from '../api/request';

export { default as MapAttribution } from '../components/OsmAttribution';
export const SHOW_SEARCH_MAPS = false;

export default function PlaceMap({ latitude, longitude, size }) {
  const tile_display_size = size * 2;
  const ratio = tile_display_size / TILE_SIZE;
  const tiles = tiles_around({ latitude, longitude }, { half_extent: 0.25 });

  return tiles.map(tile => (
    <Image
      cachePolicy="disk"
      key={tile.url}
      source={{ headers: { 'User-Agent': USER_AGENT }, uri: tile.url }}
      style={{
        height: tile_display_size,
        left: size / 2 + tile.left * ratio,
        position: 'absolute',
        top: size / 2 + tile.top * ratio,
        width: tile_display_size,
      }}
    />
  ));
}
