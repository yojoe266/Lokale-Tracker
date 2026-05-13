import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { VENUES } from '@/data/venues';
import { SurveyResponse } from '@/types';

export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, plans, votes, participants, activeParticipantId, submitSurvey, surveys } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const outing = outings.find(o => o.id === id);
  const outingPlans = plans.filter(p => p.outingId === id && p.generationRound === outing?.regenerationsUsed);
  const outingVotes = votes.filter(v => outingPlans.some(p => p.id === v.planId));
  const outingParticipants = participants.filter(p => p.outingId === id);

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

  const winningAttraction = VENUES.find(v => v.id === winningPlan?.attractionId);
  const winningFood = VENUES.find(v => v.id === winningPlan?.foodId);

  const handleSurvey = (response: SurveyResponse["response"]) => {
    if (!activeParticipantId) return;
    submitSurvey({
      outingId: id,
      participantId: activeParticipantId,
      response
    });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>Results are in!</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {voteCounts[winningPlan.id]} out of {outingParticipants.length} people voted for this plan.
            {isTie && " (It was a tie! The host's generation priority decided the winner.)"}
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.primary }]}>Winner</Text>
        <View style={[styles.winnerCard, { backgroundColor: colors.card, borderColor: colors.primary, borderWidth: 2 }]}>
          
          {winningAttraction && (
            <View style={styles.venueSection}>
              <Text style={[styles.venueType, { color: colors.primary }]}>Activity</Text>
              <Text style={[styles.venueName, { color: colors.cardForeground }]}>{winningAttraction.name}</Text>
              <Text style={[styles.venueDesc, { color: colors.mutedForeground }]}>{winningAttraction.description}</Text>
            </View>
          )}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {winningFood && (
            <View style={styles.venueSection}>
              <Text style={[styles.venueType, { color: colors.primary }]}>Food & Drink</Text>
              <Text style={[styles.venueName, { color: colors.cardForeground }]}>{winningFood.name}</Text>
              <Text style={[styles.venueDesc, { color: colors.mutedForeground }]}>{winningFood.description}</Text>
            </View>
          )}

        </View>

        {runnerUpPlan && (
          <View style={{ marginTop: 24 }}>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Runner Up ({voteCounts[runnerUpPlan.id]} votes)</Text>
            <View style={[styles.runnerUpCard, { backgroundColor: colors.muted }]}>
              <Text style={{ color: colors.mutedForeground, fontWeight: 'bold' }}>
                {VENUES.find(v => v.id === runnerUpPlan.attractionId)?.name} + {VENUES.find(v => v.id === runnerUpPlan.foodId)?.name}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.surveySection}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 32 }]}>Did you end up going?</Text>
          <View style={styles.surveyButtons}>
            {(['we_went', 'didnt_go', 'havent_decided'] as const).map(res => {
              const isSelected = existingSurvey?.response === res;
              const labels = {
                'we_went': 'Yes, we went!',
                'didnt_go': 'No, didn\'t go',
                'havent_decided': 'Haven\'t decided'
              };
              return (
                <Pressable
                  key={res}
                  style={[
                    styles.surveyBtn,
                    { 
                      backgroundColor: isSelected ? colors.primary : colors.card,
                      borderColor: isSelected ? colors.primary : colors.border
                    }
                  ]}
                  onPress={() => handleSurvey(res)}
                >
                  <Text style={{ 
                    color: isSelected ? colors.primaryForeground : colors.foreground,
                    fontWeight: isSelected ? '600' : '400'
                  }}>
                    {labels[res]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: 'Inter_700Bold',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  winnerCard: {
    borderRadius: 16,
    padding: 20,
  },
  venueSection: {
    gap: 4,
  },
  venueType: {
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  venueName: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  venueDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  runnerUpCard: {
    padding: 16,
    borderRadius: 12,
  },
  surveySection: {
    marginTop: 20,
  },
  surveyButtons: {
    gap: 12,
  },
  surveyBtn: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
});