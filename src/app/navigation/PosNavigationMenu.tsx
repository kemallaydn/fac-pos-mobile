import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {NAV_ITEMS, type PosRoute} from './posNavigation';

type Props = Readonly<{
  route: PosRoute;
  tablet: boolean;
  palette: PosPalette;
  /** Actual RN font scale from useWindowDimensions; optional for direct callers. */
  fontScale?: number;
  onSelectRoute: (route: PosRoute) => void;
  /** Already scoped and sanitized by the owning App shell. */
  visibleRoutes?: readonly PosRoute[];
}>;

/**
 * POS-ARCH-001: pure visual local navigation. Authorized session/store and
 * financial state remain owned by PosAppShell and backend contract boundaries.
 */
export default function PosNavigationMenu({
  route, tablet, palette, onSelectRoute, visibleRoutes, fontScale = 1,
}: Props) {
  // Four equal phone columns cannot safely hold 200% system text.
  // Two rows keep full labels and the same minimum touch height.
  const twoRowPhone = !tablet && Number.isFinite(fontScale) && fontScale >= 1.6;
  const styles = StyleSheet.create({
    navBar: {
      flexDirection: tablet ? 'column' : 'row',
      flexWrap: twoRowPhone ? 'wrap' : 'nowrap',
      padding: space.sm,
      borderTopWidth: tablet ? 0 : 1,
      borderTopColor: palette.border,
      backgroundColor: palette.surface,
    },
    navItem: {
      minHeight: layoutTokens.minTouchTarget,
      width: twoRowPhone ? '50%' : undefined,
      flex: tablet || twoRowPhone ? undefined : 1,
      alignItems: tablet ? 'flex-start' : 'center',
      justifyContent: 'center',
      paddingHorizontal: space.md,
      paddingVertical: twoRowPhone ? space.sm : undefined,
      borderRadius: 12,
      marginBottom: tablet ? space.sm : 0,
    },
    navSelected: {backgroundColor: palette.accentSoft},
    navText: {fontSize: 14, fontWeight: '700', color: palette.muted,
      flexShrink: 1, textAlign: tablet ? 'left' : 'center'},
    navTextSelected: {color: palette.accent},
    navHint: {color: palette.muted, fontSize: 12, marginTop: space.xs},
  });

  return (
    <View style={styles.navBar} accessibilityLabel="Ana gezinme">
      {NAV_ITEMS.filter(item => !visibleRoutes || visibleRoutes.includes(item.id)).map(item => {
        const selected = route === item.id;
        return (
          <Pressable
            key={item.id}
            testID={'nav-' + item.id}
            accessibilityRole="tab"
            accessibilityLabel={item.title}
            accessibilityState={{selected}}
            accessibilityHint={item.hint}
            onPress={() => onSelectRoute(item.id)}
            style={[styles.navItem, selected && styles.navSelected]}>
            <Text allowFontScaling={true}
              style={[styles.navText, selected && styles.navTextSelected]}>
              {item.title}
            </Text>
            {tablet ? <Text allowFontScaling={true} style={styles.navHint}>
              {item.hint}
            </Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
