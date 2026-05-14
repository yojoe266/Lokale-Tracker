import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
} from "@expo-google-fonts/dm-sans";
import {
  DMSerifDisplay_400Regular,
  useFonts,
} from "@expo-google-fonts/dm-serif-display";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { Text } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OutingsProvider } from "@/contexts/OutingsContext";
import { useColors } from "@/hooks/useColors";
import { configureApi } from "@/lib/api";
import { Fonts } from "@/lib/theme";

configureApi();

SplashScreen.preventAutoHideAsync();

// Set DM Sans as the default font for every <Text> in the app, so unstyled
// text matches the brand without touching every component.
const TextAny = Text as unknown as { defaultProps?: { style?: object } };
TextAny.defaultProps = TextAny.defaultProps || {};
TextAny.defaultProps.style = [
  { fontFamily: Fonts.sansRegular },
  TextAny.defaultProps.style,
];

const queryClient = new QueryClient();

function RootLayoutNav() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerBackTitle: "Back",
        headerTintColor: colors.foreground,
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { fontFamily: Fonts.sansMedium, fontSize: 17 },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="index" options={{ title: "My outings" }} />
      <Stack.Screen
        name="create"
        options={{ title: "New outing", presentation: "modal" }}
      />
      <Stack.Screen
        name="outing/[id]/index"
        options={{ title: "Outing", headerBackTitle: "Outings" }}
      />
      <Stack.Screen
        name="outing/[id]/preferences"
        options={{ title: "Preferences", presentation: "modal" }}
      />
      <Stack.Screen name="outing/[id]/plans" options={{ title: "Vote on a plan" }} />
      <Stack.Screen name="outing/[id]/results" options={{ title: "Results" }} />
      <Stack.Screen
        name="invite/[token]"
        options={{ headerShown: false, presentation: "modal" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSerifDisplay_400Regular,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView>
            <KeyboardProvider>
              <OutingsProvider>
                <RootLayoutNav />
              </OutingsProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
