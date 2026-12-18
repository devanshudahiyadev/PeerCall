import { Platform, type TextStyle } from 'react-native';

// Dark theme, copied from the PeerCall design system (project/tokens.json).
export const colors = {
  bg: '#0B0F14',
  surface: '#141A21',
  surfaceRaised: '#1D2530',
  border: '#2A3441',
  ink: '#F2F5F8',
  inkMuted: '#9AA6B2',
  accent: '#2BD4A4',
  onAccent: '#04130E',
  danger: '#E5484D',
  onDanger: '#FFFFFF',
  warning: '#F5B841',
  onWarning: '#1A1200',
  control: 'rgba(255,255,255,0.14)',
  controlOff: '#F2F5F8',
  scrim: 'rgba(0,0,0,0.55)',
} as const;

const mono = Platform.select({ android: 'monospace', default: 'Courier' });

export const typography = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  roomId: { fontSize: 28, lineHeight: 34, fontWeight: '600', fontFamily: mono },
  address: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    fontFamily: mono,
  },
} satisfies Record<string, TextStyle>;

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  6: 24,
  8: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;
