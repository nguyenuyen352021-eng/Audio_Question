import React from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from './theme';

type Props = {
  name: 'waveform' | 'folder' | 'play' | 'stop' | 'review';
  size?: number;
  color?: string;
};

// Native shapes keep icons consistent across system fonts and platforms.
export default function AppIcon({
  name,
  size = 24,
  color = theme.primary,
}: Props) {
  return (
    <View
      accessible={false}
      pointerEvents="none"
      style={[styles.frame, { width: size, height: size }]}
    >
      {name === 'waveform' && (
        <View style={[styles.waveform, { gap: size * 0.1 }]}>
          {[0.3, 0.65, 0.95, 0.65, 0.3].map((height, index) => (
            <View
              key={index}
              style={{
                width: size * 0.1,
                height: size * height,
                borderRadius: size * 0.05,
                backgroundColor: color,
              }}
            />
          ))}
        </View>
      )}
      {name === 'review' && (
        <View
          style={{
            width: size * 0.85,
            height: size * 0.85,
            borderRadius: size,
            borderWidth: size * 0.085,
            borderColor: color,
          }}
        >
          <View
            style={[
              styles.folderPart,
              {
                left: size * 0.31,
                top: size * 0.12,
                width: size * 0.08,
                height: size * 0.28,
                borderRadius: size * 0.04,
                backgroundColor: color,
              },
            ]}
          />
          <View
            style={[
              styles.folderPart,
              {
                left: size * 0.31,
                top: size * 0.33,
                width: size * 0.23,
                height: size * 0.08,
                borderRadius: size * 0.04,
                backgroundColor: color,
              },
            ]}
          />
        </View>
      )}
      {name === 'folder' && (
        <>
          <View
            style={[
              styles.folderPart,
              {
                left: size * 0.08,
                top: size * 0.12,
                width: size * 0.4,
                height: size * 0.24,
                borderTopLeftRadius: size * 0.08,
                borderTopRightRadius: size * 0.08,
                backgroundColor: color,
              },
            ]}
          />
          <View
            style={[
              styles.folderPart,
              {
                left: size * 0.08,
                top: size * 0.27,
                width: size * 0.84,
                height: size * 0.6,
                borderRadius: size * 0.08,
                borderWidth: size * 0.09,
                borderColor: color,
              },
            ]}
          />
        </>
      )}
      {name === 'play' && (
        <View
          style={[
            styles.triangle,
            {
              marginLeft: size * 0.12,
              borderTopWidth: size * 0.34,
              borderBottomWidth: size * 0.34,
              borderLeftWidth: size * 0.54,
              borderLeftColor: color,
            },
          ]}
        />
      )}
      {name === 'stop' && (
        <View
          style={{
            width: size * 0.6,
            height: size * 0.6,
            borderRadius: size * 0.12,
            backgroundColor: color,
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  folderPart: { position: 'absolute' },
  triangle: {
    width: 0,
    height: 0,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  frame: { alignItems: 'center', justifyContent: 'center' },
  waveform: { flexDirection: 'row', alignItems: 'center' },
});
