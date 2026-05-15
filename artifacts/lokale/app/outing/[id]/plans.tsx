import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Linking } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/Icon';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { useRedirectIfRemoved } from '@/hooks/useRedirectIfRemoved';
import { Fonts } from '@/lib/theme';

export default function PlansScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, plans, votes, reactions, activeParticipantId, submitVote, submitReaction, venuesByOuting } = useOutings();
  const venues = id ? (venuesByOuting[id] ?? []) : [];
  const colors = useColors();
  const insets = useSafeAreaInsets();

  useRedirectIfRemoved(id);

  const outing = useMemo(() => outings.find(o => o.id === id), [outings, id]);
  const outingPlans = useMemo(
    () => plans.filter(p => p.outingId === id && p.generationRound === outing?.regenerationsUsed),
    [plans, id, outing?.regenerationsUsed],
  );
  const myVote = useMemo(
    () => votes.find(v => v.participantId === activeParticipantId && outingPlans.some(p => p.id === v.planId)),
    [votes, activeParticipantId, outingPlans],
  );
  const voteCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    outingPlans.forEach(p => { counts[p.id] = 0; });
    votes.forEach(v => { if (counts[v.planId] !== undefined) counts[v.planId]++; });
    return counts;
  }, [outingPlans, votes]);

  // Pre-compute the per-plan derived state once per (plans, venues, vote,
  // reactions) change so the map callback below doesn't redo work on every
  // poll-driven re-render. Each entry is also self-stable: when nothing
  // visible has changed, the derived references are reused.
  const planRows = useMemo(() => {
    return outingPlans.map((plan, index) => {
      const attraction = venues.find(v => v.id === plan.attractionId);
      const food = venues.find(v => v.id === plan.foodId);
      const isSelected = myVote?.planId === plan.id;
      const myAttractionReaction = reactions.find(
        r => r.participantId === activeParticipantId && r.venueId === plan.attractionId,
      )?.value;
      const myFoodReaction = reactions.find(
        r => r.participantId === activeParticipantId && r.venueId === plan.foodId,
      )?.value;
      const aPrice = attraction?.priceLevel ?? 0;
      const fPrice = food?.priceLevel ?? 0;
      const combinedPrice = Math.max(aPrice, fPrice) || 1;
      const tally = voteCounts[plan.id] ?? 0;
      const vibeSet = Array.from(
        new Set([...(attraction?.vibes ?? []), ...(food?.vibes ?? [])]),
      ).slice(0, 3);
      return {
        plan,
        index,
        attraction,
        food,
        isSelected,
        myAttractionReaction,
        myFoodReaction,
        combinedPrice,
        tally,
        vibeSet,
      };
    });
  }, [outingPlans, venues, myVote?.planId, reactions, activeParticipantId, voteCounts]);

  if (!outing || outingPlans.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.foreground }}>No plans generated yet.</Text>
      </View>
    );
  }

  const handleVote = (planId: string) => {
    if (!activeParticipantId || !id) return;
    // Fire-and-forget; the polling refetch will reconcile if the request
    // fails silently. We still surface haptic feedback immediately.
    submitVote(id, {
      planId,
      participantId: activeParticipantId,
      editedAt: new Date().toISOString(),
    }).catch(() => {});
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleReaction = (venueId: string, value: 'up' | 'down') => {
    if (!activeParticipantId || !id) return;
    submitReaction(id, {
      venueId,
      participantId: activeParticipantId,
      value,
    }).catch(() => {});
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
        
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Vote on a plan</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textBody }]}>
          Pick the one you'd actually go to. You can change your vote until the host reveals results.
        </Text>

        {planRows.map(({ plan, index, attraction, food, isSelected, myAttractionReaction, myFoodReaction, combinedPrice, tally, vibeSet }) => {
          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                {
                  backgroundColor: colors.card,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderWidth: isSelected ? 1.5 : StyleSheet.hairlineWidth,
                },
              ]}
            >
              <View style={styles.planHeader}>
                <Text style={[styles.planTitle, { color: colors.cardForeground }]}>Plan {index + 1}</Text>
                <View style={[styles.tallyChip, { backgroundColor: colors.surfaceWarm }]}>
                  <Icon name="users" size={11} color={colors.ink} />
                  <Text style={[styles.tallyText, { color: colors.ink }]}>
                    {tally} {tally === 1 ? 'vote' : 'votes'}
                  </Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Text style={[styles.priceText, { color: colors.textBody }]}>
                  {'$'.repeat(combinedPrice)}
                </Text>
                {vibeSet.length > 0 && (
                  <View style={styles.vibeRow}>
                    {vibeSet.map(v => (
                      <View
                        key={v}
                        style={[styles.vibeTag, { backgroundColor: colors.primary50 }]}
                      >
                        <Text style={[styles.vibeTagText, { color: colors.ink }]}>{v}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {plan.accessibilityFlag === 'unconfirmed' && (
                <View style={[styles.warningBadge, { backgroundColor: colors.surfaceWarm, alignSelf: 'flex-start', marginBottom: 12 }]}>
                  <Text style={{ color: colors.destructive, fontSize: 10, fontFamily: Fonts.sansMedium, letterSpacing: 0.4 }}>
                    Unconfirmed accessibility
                  </Text>
                </View>
              )}

              {/* Attraction */}
              {attraction && (
                <View style={styles.venueSection}>
                  <View style={styles.venueHeaderRow}>
                    <Text style={[styles.venueType, { color: colors.primary }]}>ACTIVITY</Text>
                    <View style={styles.reactionRow}>
                      <Pressable onPress={() => handleReaction(attraction.id, 'up')}>
                        <Icon name="thumbs-up" size={18} color={myAttractionReaction === 'up' ? colors.secondary : colors.textMuted} />
                      </Pressable>
                      <Pressable onPress={() => handleReaction(attraction.id, 'down')} style={{ marginLeft: 12 }}>
                        <Icon name="thumbs-down" size={18} color={myAttractionReaction === 'down' ? colors.destructive : colors.textMuted} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.venueName, { color: colors.cardForeground }]}>{attraction.name}</Text>
                  <Text style={[styles.venueDesc, { color: colors.textBody }]}>{attraction.description}</Text>
                  <Pressable onPress={() => openInMaps(attraction.address)} style={styles.mapsBtn}>
                    <Icon name="map" size={14} color={colors.secondary} />
                    <Text style={{ color: colors.secondary, fontSize: 13, marginLeft: 4, fontFamily: Fonts.sansMedium }}>
                      Open in maps
                    </Text>
                  </Pressable>
                </View>
              )}

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              {/* Food */}
              {food && (
                <View style={styles.venueSection}>
                  <View style={styles.venueHeaderRow}>
                    <Text style={[styles.venueType, { color: colors.primary }]}>FOOD & DRINK</Text>
                    <View style={styles.reactionRow}>
                      <Pressable onPress={() => handleReaction(food.id, 'up')}>
                        <Icon name="thumbs-up" size={18} color={myFoodReaction === 'up' ? colors.secondary : colors.textMuted} />
                      </Pressable>
                      <Pressable onPress={() => handleReaction(food.id, 'down')} style={{ marginLeft: 12 }}>
                        <Icon name="thumbs-down" size={18} color={myFoodReaction === 'down' ? colors.destructive : colors.textMuted} />
                      </Pressable>
                    </View>
                  </View>
                  <Text style={[styles.venueName, { color: colors.cardForeground }]}>{food.name}</Text>
                  <Text style={[styles.venueDesc, { color: colors.textBody }]}>{food.description}</Text>
                  <Pressable onPress={() => openInMaps(food.address)} style={styles.mapsBtn}>
                    <Icon name="map" size={14} color={colors.secondary} />
                    <Text style={{ color: colors.secondary, fontSize: 13, marginLeft: 4, fontFamily: Fonts.sansMedium }}>
                      Open in maps
                    </Text>
                  </Pressable>
                </View>
              )}

              <Pressable
                style={[
                  styles.voteBtn,
                  isSelected
                    ? { backgroundColor: colors.primary }
                    : { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.textBody },
                ]}
                onPress={() => handleVote(plan.id)}
              >
                <Text style={{
                  color: isSelected ? colors.primaryForeground : colors.ink,
                  fontFamily: Fonts.sansMedium,
                  fontSize: 15,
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
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.14,
    marginBottom: 8,
    fontFamily: 'DMSans_600SemiBold',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 15,
    lineHeight: 23,
    marginBottom: 24,
    textAlign: 'center',
  },
  planCard: {
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  planTitle: {
    fontSize: 22,
    lineHeight: 26,
    fontFamily: 'DMSans_500Medium',
  },
  warningBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tallyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tallyText: {
    fontSize: 12,
    fontFamily: 'DMSans_500Medium',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  priceText: {
    fontSize: 14,
    fontFamily: 'DMSans_500Medium',
    letterSpacing: 1,
  },
  vibeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  vibeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  vibeTagText: {
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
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
    fontSize: 11,
    fontFamily: 'DMSans_500Medium',
    letterSpacing: 0.88,
  },
  reactionRow: {
    flexDirection: 'row',
  },
  venueName: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'DMSans_500Medium',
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
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  voteBtn: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
});