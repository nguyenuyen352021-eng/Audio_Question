import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FolderDetailHeader from './FolderDetailHeader';
import { theme } from './theme';

type Props = React.ComponentProps<typeof FolderDetailHeader> & {
  children: React.ReactNode;
  footerVisible?: boolean;
};

// A standalone detail screen. Navigation back to the library stays in its header.
export default function FolderDetailScreen({
  children,
  footerVisible = false,
  ...header
}: Props) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FolderDetailHeader {...header} />
      {children}
      <SafeAreaView
        edges={['bottom']}
        style={footerVisible ? styles.footerInset : undefined}
      />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  footerInset: { backgroundColor: theme.surface },
});
