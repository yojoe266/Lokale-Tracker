import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Confetti } from '@/components/Confetti';
import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { useRedirectIfRemoved } from '@/hooks/useRedirectIfRemoved';
import { Fonts } from '@/lib/theme';
import { SurveyResponse } from '@/types';

export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, plans, votes, participants, activeParticipantId, submitSurvey, surveys, venuesByOuting } = useOutings();
  const venues = id ? (venuesByOuting[id] ?? []) : [];
  const colors = useColors();

  useRedirectIfRemoved(id);

  const [confettiKey, setConfettiKey] = useState(0);
  useFocusEffect(
    React.useCallback(() => {
      setConfettiKey((k) => k + 1);
      return () => {};
    }, []),
  );

  const outing = outings.find(o => o.id === id);
  const outingPlans = plans.filter(p => p.outingId === id && p.generationRound === outing?.regenerationsUsed);
  const outingVotes = votes.filter(v => outingPlans.some(p => p.id === v.planId));
  const outingParticipants = participants.filter(p => p.outingId === id && !p.removed);

  const existingSurvey = surveys.find(s => s.outingId === id && s.participantId === activeParticipantId);

  if (!outing || outingPlans.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.foreground }}>No results available.</Text>
      </View>
    );
  }

  // Count votes
  const voteCounts: Record<string, number> = {};
  outingPlans.forEach(p => voteCounts[p.id] = 0);
  outingVotes.forEach(v => voteCounts[v.planId]++);

  // Sort plans by vote count
  const sortedPlans = [...outingPlans].sort((a, b) => voteCounts[b.id] - voteCounts[a.id]);

  const winningPlan = sortedPlans[0];
  const runnerUpPlan = sortedPlans.length > 1 && voteCounts[sortedPlans[1].id] > 0 ? sortedPlans[1] : null;

  const isTie = sortedPlans.length > 1 && voteCounts[sortedPlans[0].id] === voteCounts[sortedPlans[1].id] && voteCounts[sortedPlans[0].id] > 0;

  const winningAttraction = venues.find(v => v.id === winningPlan?.attractionId);
  const winningFood = venues.find(v => v.id === winningPlan?.foodId);

  const handleSurvey = (response: SurveyResponse["response"]) => {
    if (!activeParticipantId || !id) return;
    submitSurvey({
      outingId: id,
      participantId: activeParticipantId,
      response,
    }).catch(() => {});
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 48, paddingBottom: 120 }}>
        
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>The plan.</Text>
          <Text style={[styles.subtitle, { color: colors.textBody }]}>
            {voteCounts[winningPlan.id]} of {outingParticipants.length} voted for this one.
            {isTie && " It was a tie — the host's first pick decided it."}
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.primary }]}>THE PLAN</Text>
        <View style={[styles.winnerCard, { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 1.5 }]}>

          {winningAttraction && (
            <View style={styles.venueSection}>
              <Text style={[styles.venueType, { color: colors.primary }]}>ACTIVITY</Text>
              <Text style={[styles.venueName, { color: colors.cardForeground }]}>{winningAttraction.name}</Text>
              <Text style={[styles.venueDesc, { color: colors.textBody }]}>{winningAttraction.description}</Text>
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {winningFood && (
            <View style={styles.venueSection}>
              <Text style={[styles.venueType, { color: colors.primary }]}>FOOD & DRINK</Text>
              <Text style={[styles.venueName, { color: colors.cardForeground }]}>{winningFood.name}</Text>
              <Text style={[styles.venueDesc, { color: colors.textBody }]}>{winningFood.description}</Text>
            </View>
          )}

        </View>

        {runnerUpPlan && (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.sectionTitle, { color: colors.textBody }]}>RUNNER UP — {voteCounts[runnerUpPlan.id]} VOTES</Text>
            <View style={[styles.runnerUpCard, { backgroundColor: colors.surfaceWarm }]}>
              <Text style={{ color: colors.ink, fontFamily: Fonts.sansMedium }}>
                {venues.find(v => v.id === runnerUpPlan.attractionId)?.name} + {venues.find(v => v.id === runnerUpPlan.foodId)?.name}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.surveySection}>
          <Text style={[styles.sectionSubtitle, { color: colors.foreground, marginTop: 32 }]}>Did you end up going?</Text>
          <View style={styles.surveyButtons}>
            {(['we_went', 'didnt_go', 'havent_decided'] as const).map(res => {
              const isSelected = existingSurvey?.response === res;
              const labels = {
                'we_went': 'Yes, we went.',
                'didnt_go': "No, didn't go",
                'havent_decided': "Haven't decided",
              };
              return (
                <Pressable
                  key={res}
                  style={[
                    styles.surveyBtn,
                    {
                      backgroundColor: isSelected ? colors.secondary50 : colors.card,
                      borderColor: isSelected ? colors.secondary : colors.border,
                    },
                  ]}
                  onPress={() => handleSurvey(res)}
                >
                  <Text style={{
                    color: isSelected ? colors.secondary600 : colors.ink,
                    fontFamily: isSelected ? Fonts.sansMedium : Fonts.sansRegular,
                  }}>
                    {labels[res]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

      </ScrollView>
      <Confetti key={confettiKey} trigger={confettiKey} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    marginBottom: 24,
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 0.88,
    fontFamily: 'DMSans_500Medium',
    marginBottom: 8,
  },
  title: {
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -0.4,
    fontFamily: 'DMSerifDisplay_400Regular',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
    letterSpacing: 0.88,
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'DMSans_500Medium',
    marginBottom: 12,
  },
  winnerCard: {
    borderRadius: 10,
    padding: 16,
  },
  venueSection: {
    gap: 4,
  },
  venueType: {
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
    letterSpacing: 0.88,
  },
  venueName: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: 'DMSans_500Medium',
  },
  venueDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  runnerUpCard: {
    padding: 14,
    borderRadius: 10,
  },
  surveySection: {
    marginTop: 20,
  },
  surveyButtons: {
    gap: 10,
  },
  surveyBtn: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
});