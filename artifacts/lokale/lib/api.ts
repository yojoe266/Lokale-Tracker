import Constants from "expo-constants";
import { Platform } from "react-native";
import { setBaseUrl } from "@workspace/api-client-react";

// Resolve the API origin at app start. On web the Expo app is iframed under
// the same Replit domain as the api-server (via the shared proxy), so a
// relative `/api` path works. On native the app needs a fully-qualified URL,
// which Expo exposes via `EXPO_PUBLIC_DOMAIN` or the dev server host.
function resolveApiOrigin(): string | null {
  if (Platform.OS === "web") return null;

  const publicDomain = process.env.EXPO_PUBLIC_DOMAIN;
  if (publicDomain) return `https://${publicDomain}`;

  // Native dev fallback: derive the LAN host from Expo and assume the api-server
  // dev port (5000). This only matters when running outside Replit's shared
  // proxy; in Replit, EXPO_PUBLIC_DOMAIN is always set above.
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(":")[0];
    return `http://${host}:5000`;
  }

  return null;
}

export function configureApi(): void {
  const origin = resolveApiOrigin();
  if (origin) {
    setBaseUrl(origin);
  }
}
