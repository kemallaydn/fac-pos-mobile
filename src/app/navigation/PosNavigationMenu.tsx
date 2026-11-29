import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {NAV_ITEMS, type PosRoute} from './posNavigation';

type Props = Readonly<{
  route: PosRoute;
  tablet: boolean;
  palette: PosPalette;
  onSelectRoute: (route: PosRoute) => void;
  /** Already scoped and sanitized by the owning App shell. */
  visibleRoutes?: readonly PosRoute[];
}>;

/**
 * POS-ARCH-001: pure visual local navigation. Authorized session/store and
 * financial state remain owned by PosAppShell and backend contract boundaries.
 */
export default function PosNavigationMenu({
  route, tablet, palette, onSelectRoute, visibleRoutes,
}: Props) {
  const styles = StyleSheet.create({
    navBar: {
      flexDirection: tablet ? 'column' : 'row',
      padding: space.sm,
      borderTopWidth: tablet ? 0 : 1,
      borderTopColor: palette.border,
      backgroundColor: palette.surface,
    },
    navItem: {
      minHeight: layoutTokens.minTouchTarget,
      flex: tablet ? undefined : 1,
      alignItems: tablet ? 'flex-start' : 'center',
      justifyContent: 'center',
      paddingHorizontal: space.md,
      borderRadius: 12,
      marginBottom: tablet ? space.sm : 0,
    },
    navSelected: {backgroundColor: palette.accentSoft},
    navText: {fontSize: 14, fontWeight: '700', color: palette.muted},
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
            <Text style={[styles.navText, selected && styles.navTextSelected]}>
              {item.title}
            </Text>
            {tablet ? <Text style={styles.navHint}>{item.hint}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
