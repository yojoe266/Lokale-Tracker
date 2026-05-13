import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';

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

  const handleSubmit = () => {
    if (!activeParticipantId) return;

    submitPreferences({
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
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Budget</Text>
        <View style={styles.chipRow}>
          {BUDGET_OPTIONS.map(b => (
            <Pressable
              key={b}
              style={[
                styles.chip,
                { backgroundColor: budget === b ? colors.primary : colors.card }
              ]}
              onPress={() => setBudget(b)}
            >
              <Text style={{ color: budget === b ? colors.primaryForeground : colors.foreground, fontWeight: budget === b ? '600' : '400' }}>
                {'$'.repeat(b)}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Vibes (Max 3)</Text>
        <View style={styles.chipRow}>
          {VIBES_OPTIONS.map(v => {
            const isSelected = vibes.includes(v);
            return (
              <Pressable
                key={v}
                style={[
                  styles.chip,
                  { backgroundColor: isSelected ? colors.primary : colors.card }
                ]}
                onPress={() => toggleVibe(v)}
              >
                <Text style={{ color: isSelected ? colors.primaryForeground : colors.foreground, fontWeight: isSelected ? '600' : '400' }}>
                  {v}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Dietary Requirements</Text>
        <View style={styles.chipRow}>
          {DIETARY_OPTIONS.map(d => {
            const isSelected = dietary.includes(d);
            return (
              <Pressable
                key={d}
                style={[
                  styles.chip,
                  { backgroundColor: isSelected ? colors.primary : colors.card }
                ]}
                onPress={() => toggleDietary(d)}
              >
                <Text style={{ color: isSelected ? colors.primaryForeground : colors.foreground, fontWeight: isSelected ? '600' : '400' }}>
                  {d}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Accessibility Needs</Text>
        <View style={styles.chipRow}>
          {ACCESSIBILITY_OPTIONS.map(a => {
            const isSelected = accessibility.includes(a);
            return (
              <Pressable
                key={a}
                style={[
                  styles.chip,
                  { backgroundColor: isSelected ? colors.primary : colors.card }
                ]}
                onPress={() => toggleAccessibility(a)}
              >
                <Text style={{ color: isSelected ? colors.primaryForeground : colors.foreground, fontWeight: isSelected ? '600' : '400' }}>
                  {a}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 24 }]}>Max Travel Time</Text>
        <View style={styles.chipRow}>
          {TRAVEL_OPTIONS.map(t => (
            <Pressable
              key={t}
              style={[
                styles.chip,
                { backgroundColor: maxTravelMin === t ? colors.primary : colors.card }
              ]}
              onPress={() => setMaxTravelMin(t)}
            >
              <Text style={{ color: maxTravelMin === t ? colors.primaryForeground : colors.foreground, fontWeight: maxTravelMin === t ? '600' : '400' }}>
                {t} min
              </Text>
            </Pressable>
          ))}
        </View>

      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        <Pressable style={[styles.submitBtn, { backgroundColor: colors.primary }]} onPress={handleSubmit}>
          <Text style={[styles.submitBtnText, { color: colors.primaryForeground }]}>Save Preferences</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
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
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
});