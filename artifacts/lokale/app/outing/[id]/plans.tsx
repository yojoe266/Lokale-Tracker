import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Linking } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { VENUES } from '@/data/venues';

export default function PlansScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, plans, votes, reactions, activeParticipantId, submitVote, submitReaction } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const outing = outings.find(o => o.id === id);
  const outingPlans = plans.filter(p => p.outingId === id && p.generationRound === outing?.regenerationsUsed);
  const myVote = votes.find(v => v.participantId === activeParticipantId && outingPlans.some(p => p.id === v.planId));

  if (!outing || outingPlans.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.foreground }}>No plans generated yet.</Text>
      </View>
    );
  }

  const handleVote = (planId: string) => {
    if (!activeParticipantId) return;
    submitVote({
      planId,
      participantId: activeParticipantId,
      editedAt: new Date().toISOString(),
    });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleReaction = (venueId: string, value: 'up' | 'down') => {
    if (!activeParticipantId) return;
    submitReaction({
      venueId,
      participantId: activeParticipantId,
      value,
    });
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const openInMaps = (query: string) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    Linking.openURL(url);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Vote on a Plan</Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Select your favorite itinerary. You can change your vote until the host reveals results.
        </Text>

        {outingPlans.map((plan, index) => {
          const attraction = VENUES.find(v => v.id === plan.attractionId);
          const food = VENUES.find(v => v.id === plan.foodId);
          const isSelected = myVote?.planId === plan.id;

          const myAttractionReaction = reactions.find(r => r.participantId === activeParticipantId && r.venueId === plan.attractionId)?.value;
          const myFoodReaction = reactions.find(r => r.participantId === activeParticipantId && r.venueId === plan.foodId)?.value;

          return (
            <View 
              key={plan.id} 
              style={[
                styles.planCard, 
                { 
                  backgroundColor: colors.card,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderWidth: isSelected ? 2 : 1,
                }
              ]}
            >
              <View style={styles.planHeader}>
                <Text style={[styles.planTitle, { color: colors.cardForeground }]}>Plan {index + 1}</Text>
                {plan.accessibilityFlag === 'unconfirmed' && (
                  <View style={[styles.warningBadge, { backgroundColor: colors.destructive + '20' }]}>
                    <Text style={{ color: colors.destructive, fontSize: 10, fontWeight: 'bold' }}>Unconfirmed Accessibility</Text>
                  </View>
                )}
              </View>

              {/* Attraction */}
              {attraction && (
                <View style={styles.venueSection}>
                  <View style={styles.venueHeaderRow}>
                    <Text style={[styles.venueType, { color: colors.primary }]}>Activity</Text>
                    <View style={styles.reactionRow}>
                      <Pressable onPress={() => handleReaction(attraction.id, 'up')}>
                        <Feather name="thumbs-up" size={18} color={myAttractionReaction === 'up' ? colors.primary : colors.mutedForeground} />
                      </Pressable>
                      <Pressable onPress={() => handleReaction(attraction.id, 'down')} style={{ marginLeft: 12 }}>
                        <Feather name="thumbs-down" size={18} color={myAttractionReaction === 'down' ? colors.destructive : colors.mutedForeground} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.venueName, { color: colors.cardForeground }]}>{attraction.name}</Text>
                  <Text style={[styles.venueDesc, { color: colors.mutedForeground }]}>{attraction.description}</Text>
                  <Pressable onPress={() => openInMaps(attraction.address)} style={styles.mapsBtn}>
                    <Feather name="map" size={14} color={colors.secondary} />
                    <Text style={{ color: colors.secondary, fontSize: 14, marginLeft: 4 }}>Open in Maps</Text>
                  </Pressable>
                </View>
              )}

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {/* Food */}
              {food && (
                <View style={styles.venueSection}>
                  <View style={styles.venueHeaderRow}>
                    <Text style={[styles.venueType, { color: colors.primary }]}>Food & Drink</Text>
                    <View style={styles.reactionRow}>
                      <Pressable onPress={() => handleReaction(food.id, 'up')}>
                        <Feather name="thumbs-up" size={18} color={myFoodReaction === 'up' ? colors.primary : colors.mutedForeground} />
                      </Pressable>
                      <Pressable onPress={() => handleReaction(food.id, 'down')} style={{ marginLeft: 12 }}>
                        <Feather name="thumbs-down" size={18} color={myFoodReaction === 'down' ? colors.destructive : colors.mutedForeground} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.venueName, { color: colors.cardForeground }]}>{food.name}</Text>
                  <Text style={[styles.venueDesc, { color: colors.mutedForeground }]}>{food.description}</Text>
                  <Pressable onPress={() => openInMaps(food.address)} style={styles.mapsBtn}>
                    <Feather name="map" size={14} color={colors.secondary} />
                    <Text style={{ color: colors.secondary, fontSize: 14, marginLeft: 4 }}>Open in Maps</Text>
                  </Pressable>
                </View>
              )}

              <Pressable
                style={[
                  styles.voteBtn,
                  { backgroundColor: isSelected ? colors.primary : colors.muted }
                ]}
                onPress={() => handleVote(plan.id)}
              >
                <Text style={{ 
                  color: isSelected ? colors.primaryForeground : colors.mutedForeground,
                  fontWeight: '600',
                  fontSize: 16
                }}>
                  {isSelected ? 'Voted' : 'Vote for this plan'}
                </Text>
              </Pressable>

            </View>
          );
        })}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    fontFamily: 'Inter_700Bold',
  },
  headerSubtitle: {
    fontSize: 16,
    marginBottom: 24,
  },
  planCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    elevation: 2,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  planTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  warningBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  venueSection: {
    marginBottom: 8,
  },
  venueHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  venueType: {
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  reactionRow: {
    flexDirection: 'row',
  },
  venueName: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  venueDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  mapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  voteBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
});