import React from 'react';
import { requireNativeView } from 'expo';

import { SHOW_PLACES_TAB } from './places';

export const MapAttribution = null;
export const SHOW_SEARCH_MAPS = true;

const Snapshot = SHOW_PLACES_TAB ? requireNativeView('SunlitMaps') : null;

export default function PlaceMap({ latitude, longitude, size }) {
  return <Snapshot latitude={latitude} longitude={longitude} style={{ height: size, width: size }} />;
}
