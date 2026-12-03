import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FolderDetailHeader from './FolderDetailHeader';
import { theme } from './theme';

type Props = React.ComponentProps<typeof FolderDetailHeader> & {
  children: React.ReactNode;
};

// A standalone detail screen. Navigation back to the library stays in its header.
export default function FolderDetailScreen({ children, ...header }: Props) {
  return (
    <SafeAreaView style={styles.screen}>
      <FolderDetailHeader {...header} />
      {children}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
});
