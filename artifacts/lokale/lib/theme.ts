import { TextStyle } from "react-native";

import tokens from "@/constants/tokens.json";

export const C = {
  primary: tokens.color.primary["500"].value,
  primaryHover: tokens.color.primary["600"].value,
  primarySoft: tokens.color.primary.soft.value,
  primary50: tokens.color.primary["50"].value,
  secondary: tokens.color.secondary["500"].value,
  secondaryHover: tokens.color.secondary["600"].value,
  secondary50: tokens.color.secondary["50"].value,
  surfaceWarm: tokens.color.surface.warm.value,
  surfaceElev: tokens.color.surface.elevated.value,
  background: tokens.color.background.value,
  ink: tokens.color.ink.value,
  textBody: tokens.color.text.body.value,
  textMuted: tokens.color.text.muted.value,
  borderSubtle: tokens.color.border.subtle.value,
  borderStrong: tokens.color.border.strong.value,
  alert: tokens.color.alert.value,
  white: tokens.color.surface.white.value,
};

export const S = {
  xs: tokens.spacing.xs.value,
  sm: tokens.spacing.sm.value,
  md: tokens.spacing.md.value,
  lg: tokens.spacing.lg.value,
  xl: tokens.spacing.xl.value,
  xxl: tokens.spacing["2xl"].value,
  xxxl: tokens.spacing["3xl"].value,
};

export const R = {
  sm: tokens.radius.sm.value,
  md: tokens.radius.md.value,
  lg: tokens.radius.lg.value,
  xl: tokens.radius.xl.value,
  pill: tokens.radius.pill.value,
};

export const Fonts = {
  serif: "DMSerifDisplay_400Regular",
  sansRegular: "DMSans_400Regular",
  sansMedium: "DMSans_500Medium",
  sansSemiBold: "DMSans_600SemiBold",
} as const;

type ScaleKey = keyof typeof tokens.typography.scale;

export const typeStyle = (key: ScaleKey): TextStyle => {
  const s = tokens.typography.scale[key];
  const fontFamily =
    s.fontFamily === "DM Serif Display"
      ? Fonts.serif
      : s.fontWeight === "600"
        ? Fonts.sansSemiBold
        : s.fontWeight === "500"
          ? Fonts.sansMedium
          : Fonts.sansRegular;
  const style: TextStyle = {
    fontFamily,
    fontSize: s.fontSize,
    lineHeight: s.lineHeight,
    letterSpacing: s.letterSpacing ?? 0,
    color: C.ink,
  };
  if ("textTransform" in s && s.textTransform) {
    style.textTransform = s.textTransform as TextStyle["textTransform"];
  }
  return style;
};
