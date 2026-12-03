import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

// Shared palette and sizing for every native screen and swipe action.
export const theme = {
  background: '#F5F7FC',
  surface: '#FFFFFF',
  primary: '#5157DB',
  primarySoft: '#EBECFF',
  text: '#202542',
  muted: '#59617A',
  border: '#D6D9EE',
  danger: '#B52F40',
  target: 48,
  radius: 16,
} as const;

export function interactiveStyle(
  style: StyleProp<ViewStyle>,
): PressableProps['style'] {
  return ({ pressed }) => [
    {
      minWidth: theme.target,
      minHeight: theme.target,
      justifyContent: 'center',
    },
    style,
    pressed && { opacity: 0.72 },
  ];
}
