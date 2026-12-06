import type { PropsWithChildren } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  SafeAreaView,
  type Edge,
} from 'react-native-safe-area-context';

type ScreenContainerProps = PropsWithChildren<{
  backgroundColor?: string;
  edges?: Edge[];
  statusBarStyle?: 'dark' | 'light';
  style?: StyleProp<ViewStyle>;
}>;

export default function ScreenContainer({
  backgroundColor = '#FFFFFF',
  children,
  edges = ['top', 'bottom'],
  statusBarStyle = 'dark',
  style,
}: ScreenContainerProps) {
  return (
    <SafeAreaView
      edges={edges}
      style={[styles.container, { backgroundColor }, style]}
    >
      <StatusBar style={statusBarStyle} />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
