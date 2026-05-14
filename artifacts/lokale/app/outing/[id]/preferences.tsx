import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { useRedirectIfRemoved } from '@/hooks/useRedirectIfRemoved';
import { Fonts } from '@/lib/theme';

const BUDGET_OPTIONS = [1, 2, 3] as const;
const VIBES_OPTIONS = ["cozy", "lively", "scenic", "quiet", "trendy", "family-friendly", "romantic", "casual", "upscale", "outdoors"];
const DIETARY_OPTIONS = ["vegetarian", "vegan", "gluten-free", "halal", "kosher"];
const ACCESSIBILITY_OPTIONS = ["wheelchair", "stepFree", "quietSpace"];
const TRAVEL_OPTIONS = [15, 30, 45, 60];

export default function PreferencesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, preferences, activeParticipantId, submitPreferences } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  useRedirectIfRemoved(id);

  const outing = outings.find(o => o.id === id);
  const existingPref = preferences.find(p => p.participantId === activeParticipantId);

  const [budget, setBudget] = useState<1|2|3>(existingPref?.budget || 2);
  const [vibes, setVibes] = useState<string[]>(existingPref?.vibes || []);
  const [dietary, setDietary] = useState<string[]>(existingPref?.dietary || []);
  const [accessibility, setAccessibility] = useState<string[]>(existingPref?.accessibility || []);
  const [maxTravelMin, setMaxTravelMin] = useState<number>(existingPref?.maxTravelMin || 30);

  const toggleVibe = (vibe: string) => {
    if (vibes.includes(vibe)) {
      setVibes(vibes.filter(v => v !== vibe));
    } else if (vibes.length < 3) {
      setVibes([...vibes, vibe]);
    }
  };

  const toggleDietary = (d: string) => {
    if (dietary.includes(d)) setDietary(dietary.filter(item => item !== d));
    else setDietary([...dietary, d]);
  };

  const toggleAccessibility = (a: string) => {
    if (accessibility.includes(a)) setAccessibility(accessibility.filter(item => item !== a));
    else setAccessibility([...accessibility, a]);
  };

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!activeParticipantId || !id) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitPreferences({
        outingId: id,
        participantId: activeParticipantId,
        budget,
        vibes,
        dietary,
        accessibility,
        maxTravelMin,
        vetoIds: [],
        mustDoIds: [],
        editedAt: new Date().toISOString(),
      });
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      router.back();
    } catch {
      setSubmitError("Couldn't save your preferences. Try again in a moment.");
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>

        <Text style={[styles.lede, { color: colors.textBody }]}>
          Tell the host what works for you. The group needs at least two people's preferences to generate plans.
        </Text>

        <Text style={[styles.overline, { color: colors.textMuted }]}>Budget</Text>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>How much do you want to spend?</Text>
        <View style={styles.chipRow}>
          {BUDGET_OPTIONS.map(b => {
            const sel = budget === b;
            return (
              <Pressable
                key={b}
                style={[
                  styles.chip,
                  sel
                    ? { backgroundColor: colors.secondary }
                    : { backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => setBudget(b)}
              >
                <Text style={{ color: sel ? colors.white : colors.ink, fontFamily: Fonts.sansMedium, fontSize: 13 }}>
                  {'$'.repeat(b)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.overline, { color: colors.textMuted, marginTop: 28 }]}>Vibes</Text>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Pick up to three vibes</Text>
        <View style={styles.chipRow}>
          {VIBES_OPTIONS.map(v => {
            const sel = vibes.includes(v);
            return (
              <Pressable
                key={v}
                style={[
                  styles.chip,
                  sel
                    ? { backgroundColor: colors.secondary }
                    : { backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => toggleVibe(v)}
              >
                <Text style={{ color: sel ? colors.white : colors.ink, fontFamily: Fonts.sansMedium, fontSize: 13 }}>
                  {v}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.overline, { color: colors.textMuted, marginTop: 28 }]}>Dietary</Text>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Anything we should avoid?</Text>
        <View style={styles.chipRow}>
          {DIETARY_OPTIONS.map(d => {
            const sel = dietary.includes(d);
            return (
              <Pressable
                key={d}
                style={[
                  styles.chip,
                  sel
                    ? { backgroundColor: colors.secondary }
                    : { backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => toggleDietary(d)}
              >
                <Text style={{ color: sel ? colors.white : colors.ink, fontFamily: Fonts.sansMedium, fontSize: 13 }}>
                  {d}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.overline, { color: colors.textMuted, marginTop: 28 }]}>Accessibility</Text>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Accessibility needs</Text>
        <View style={styles.chipRow}>
          {ACCESSIBILITY_OPTIONS.map(a => {
            const sel = accessibility.includes(a);
            return (
              <Pressable
                key={a}
                style={[
                  styles.chip,
                  sel
                    ? { backgroundColor: colors.secondary }
                    : { backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => toggleAccessibility(a)}
              >
                <Text style={{ color: sel ? colors.white : colors.ink, fontFamily: Fonts.sansMedium, fontSize: 13 }}>
                  {a}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.overline, { color: colors.textMuted, marginTop: 28 }]}>Travel</Text>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Max travel time</Text>
        <View style={styles.chipRow}>
          {TRAVEL_OPTIONS.map(t => {
            const sel = maxTravelMin === t;
            return (
              <Pressable
                key={t}
                style={[
                  styles.chip,
                  sel
                    ? { backgroundColor: colors.secondary }
                    : { backgroundColor: colors.surfaceWarm, borderWidth: 1, borderColor: colors.border },
                ]}
                onPress={() => setMaxTravelMin(t)}
              >
                <Text style={{ color: sel ? colors.white : colors.ink, fontFamily: Fonts.sansMedium, fontSize: 13 }}>
                  {t} min
                </Text>
              </Pressable>
            );
          })}
        </View>

      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        {submitError && (
          <Text style={{ color: colors.destructive, marginBottom: 8, fontFamily: Fonts.sansRegular, textAlign: 'center' }}>
            {submitError}
          </Text>
        )}
        <Pressable
          style={[styles.submitBtn, { backgroundColor: colors.primary, opacity: submitting ? 0.6 : 1 }]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={[styles.submitBtnText, { color: colors.primaryForeground }]}>
            {submitting ? 'Saving…' : 'Save preferences'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  lede: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 24,
    fontFamily: 'DMSans_400Regular',
  },
  overline: {
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.88,
    fontFamily: 'DMSans_500Medium',
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 17,
    lineHeight: 22,
    marginBottom: 12,
    fontFamily: 'DMSans_500Medium',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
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
  submitBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: 'DMSans_500Medium',
  },
});