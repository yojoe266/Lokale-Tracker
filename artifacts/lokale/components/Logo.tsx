import React from "react";
import { Asset } from "expo-asset";
import { Image } from "expo-image";
import { SvgUri } from "react-native-svg";

const LOGO_ASPECT = 560 / 140;

const SVG_MODULE = require("../assets/images/logo.svg");
const PNG_MODULE = require("../assets/images/logo.png");

const SVG_URI = Asset.fromModule(SVG_MODULE).uri;

export type LogoProps = {
  height?: number;
  usePng?: boolean;
};

export function Logo({ height = 40, usePng = false }: LogoProps) {
  const width = height * LOGO_ASPECT;
  if (usePng) {
    return (
      <Image
        source={PNG_MODULE}
        style={{ width, height }}
        contentFit="contain"
        accessibilityLabel="Lokale"
      />
    );
  }
  return (
    <SvgUri
      uri={SVG_URI}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMid meet"
    />
  );
}
