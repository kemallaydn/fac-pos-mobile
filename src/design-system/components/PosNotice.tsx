import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../posTheme';

export type PosNoticeTone = 'neutral' | 'caution' | 'hold';

export type PosNoticeProps = Readonly<{
  palette: PosPalette;
  testID: string;
  tone: PosNoticeTone;
  title: string;
  message: string;
}>;

/**
 * POS-DS-001: purely presentational status surface.
 * HOLD/UNKNOWN is a warning, not a claim of failure, approval or charge state.
 * No money or provider result is accepted or interpreted by this component.
 */
export default function PosNotice({
  palette, testID, tone, title, message,
}: PosNoticeProps) {
  const warning = tone !== 'neutral';
  const styles = StyleSheet.create({
    container: {
      padding: space.md,
      backgroundColor: warning ? palette.cautionSoft : palette.surfaceAlt,
      borderRadius: 10,
    },
    heading: {
      color: warning ? palette.caution : palette.ink,
      fontSize: 15,
      fontWeight: '800',
    },
    description: {
      color: warning ? palette.caution : palette.muted,
      lineHeight: 21,
      marginTop: space.xs,
    },
  });
  return (
    <View
      testID={testID}
      style={styles.container}
      accessible={true}
      accessibilityLabel={title + '. ' + message}
      accessibilityLiveRegion={tone === 'hold' ? 'assertive' : 'polite'}>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.description}>{message}</Text>
    </View>
  );
}
