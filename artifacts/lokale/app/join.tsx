import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Platform, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { Logo } from '@/components/Logo';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { Fonts } from '@/lib/theme';

export default function JoinScreen() {
  const { joinOutingByCode } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isValid = code.trim().length >= 4 && displayName.trim().length > 0;
  const canSubmit = isValid && !submitting;

  const handleJoin = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await joinOutingByCode(code, displayName);
      if (!result.ok) {
        setError(
          result.reason === "removed"
            ? "The host removed you from this outing. Reach out to them if you think this was a mistake."
            : "We couldn't find an outing with that code. Double-check it and try again.",
        );
        setSubmitting(false);
        return;
      }
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      router.replace(`/outing/${result.outingId}`);
    } catch (err) {
      setError("Couldn't reach the server. Check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <KeyboardAwareScrollViewCompat
        style={styles.container}
        contentContainerStyle={{
          paddingTop: 20,
          paddingBottom: insets.bottom + 100,
          paddingHorizontal: 20,
        }}
        bottomOffset={100}
      >
        <View style={styles.brandHeader}>
          <Logo height={54} />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>Join an outing</Text>
        <Text style={[styles.subtitle, { color: colors.textBody }]}>
          Ask the host for the room code, then enter it below.
        </Text>

        <Text style={[styles.label, { color: colors.textBody }]}>Room code</Text>
        <TextInput
          style={[
            styles.input,
            styles.codeInput,
            { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border },
          ]}
          placeholder="e.g. ABC234"
          placeholderTextColor={colors.textMuted}
          value={code}
          onChangeText={(t) => {
            setCode(t.toUpperCase());
            if (error) setError(null);
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={8}
        />

        <Text style={[styles.label, { color: colors.textBody }]}>Your name</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="What should the group call you?"
          placeholderTextColor={colors.textMuted}
          value={displayName}
          onChangeText={setDisplayName}
        />

        {error && (
          <Text style={{ color: colors.destructive, marginTop: 4, fontFamily: Fonts.sansRegular }}>
            {error}
          </Text>
        )}
      </KeyboardAwareScrollViewCompat>

      <View
        style={[
          styles.footer,
          { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border },
        ]}
      >
        <Pressable
          style={[styles.btn, { backgroundColor: canSubmit ? colors.primary : colors.muted }]}
          onPress={handleJoin}
          disabled={!canSubmit}
        >
          {submitting ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={[styles.btnText, { color: canSubmit ? colors.primaryForeground : colors.textBody }]}>
              Join outing
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  brandHeader: { alignItems: 'center', marginTop: 8, marginBottom: 24 },
  title: {
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.14,
    fontFamily: 'DMSans_600SemiBold',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    marginBottom: 24,
    fontFamily: Fonts.sansRegular,
    textAlign: 'center',
  },
  label: {
    fontSize: 12,
    letterSpacing: 0.24,
    marginBottom: 8,
    fontFamily: Fonts.sansMedium,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
    fontSize: 15,
    fontFamily: Fonts.sansRegular,
  },
  codeInput: {
    fontSize: 22,
    letterSpacing: 4,
    fontFamily: Fonts.sansMedium,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  btn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 15,
    fontFamily: 'DMSans_500Medium',
  },
});
