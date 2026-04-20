/**
 * API base URL — MUST match the machine running the backend.
 * Run `ipconfig` on your PC and use the IPv4 address shown under your active network adapter.
 * Current machine IP: 10.238.234.6
 *
 * Examples:
 *   Physical Android device on same WiFi  → 'http://10.238.234.6:8000'
 *   Android Emulator (AVD)                → 'http://10.0.2.2:8000'
 *   iOS Simulator                         → 'http://localhost:8000'
 */
export const API_BASE_URL = 'http://192.168.43.197:8000'; // Updated to match current machine IP (found via ipconfig)

/**
 * Colors — premium dark theme palette.
 */
export const COLORS = {
  // Backgrounds
  background: '#0a0e27',
  surface: '#131740',
  surfaceLight: '#1c2151',
  card: '#1a1f4e',

  // Primary
  primary: '#6c5ce7',
  primaryLight: '#a29bfe',
  primaryDark: '#4834d4',

  // Accents
  accent: '#00cec9',
  accentLight: '#81ecec',

  // Status
  success: '#00b894',
  successLight: '#55efc4',
  warning: '#fdcb6e',
  warningDark: '#e17055',
  danger: '#d63031',
  dangerLight: '#ff7675',

  // Text
  textPrimary: '#ffffff',
  textSecondary: '#b2bec3',
  textMuted: '#636e72',

  // Misc
  border: '#2d3561',
  shadow: '#000000',
  overlay: 'rgba(0, 0, 0, 0.5)',
  gradient1: '#6c5ce7',
  gradient2: '#a29bfe',
};

/**
 * Font sizes.
 */
export const FONTS = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 20,
  xxl: 26,
  xxxl: 34,
};

/**
 * Spacing.
 */
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

/**
 * Medication status icons.
 */
export const STATUS_CONFIG = {
  pending: { icon: 'clock-outline', color: COLORS.warning, label: 'Pending' },
  taken: { icon: 'checkmark-circle', color: COLORS.success, label: 'Taken' },
  missed: { icon: 'close-circle', color: COLORS.danger, label: 'Missed' },
};
