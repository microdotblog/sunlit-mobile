import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { observer } from 'mobx-react';

import AppStore from '../stores/App';

const ShareSheetBackdrop = observer(function ShareSheetBackdrop() {
  if (!AppStore.is_sharing) {
    return null;
  }

  return <View collapsable={false} pointerEvents="box-only" style={StyleSheet.absoluteFill} />;
});

function screen_layout({ children }) {
  return (
    <>
      {children}
      <ShareSheetBackdrop />
    </>
  );
}

export const share_sheet_layout = Platform.OS === 'ios' ? screen_layout : undefined;
