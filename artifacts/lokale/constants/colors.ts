import tokens from "./tokens.json";

const t = tokens.color;

const palette = {
  text: t.ink.value,
  tint: t.primary["500"].value,
  background: t.background.value,
  foreground: t.ink.value,
  card: t.surface.elevated.value,
  cardForeground: t.ink.value,
  primary: t.primary["500"].value,
  primaryForeground: t.surface.white.value,
  primaryHover: t.primary["600"].value,
  primarySoft: t.primary.soft.value,
  primary50: t.primary["50"].value,
  secondary: t.secondary["500"].value,
  secondaryForeground: t.surface.white.value,
  secondary50: t.secondary["50"].value,
  secondary600: t.secondary["600"].value,
  muted: t.surface.warm.value,
  mutedForeground: t.text.body.value,
  accent: t.primary["50"].value,
  accentForeground: t.primary["500"].value,
  destructive: t.alert.value,
  destructiveForeground: t.surface.white.value,
  border: t.border.subtle.value,
  input: t.border.strong.value,
  surfaceWarm: t.surface.warm.value,
  ink: t.ink.value,
  textBody: t.text.body.value,
  textMuted: t.text.muted.value,
  white: t.surface.white.value,
};

const colors = {
  light: palette,
  radius: tokens.radius.md.value,
};

export default colors;
