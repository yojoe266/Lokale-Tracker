import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, ScrollView, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

import { searchVenues } from '@workspace/api-client-react';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { useRedirectIfRemoved } from '@/hooks/useRedirectIfRemoved';
import { generatePlans } from '@/lib/recommend';
import { Fonts } from '@/lib/theme';

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  closed: 'Voting',
  revealed: 'Revealed',
};

export default function OutingDashboardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outings, participants, preferences, activeParticipantId, applyGenerateResult, revealResults, removeParticipant } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [codeCopied, setCodeCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  useRedirectIfRemoved(id);

  const outing = outings.find(o => o.id === id);
  const isHost = outing?.hostId === activeParticipantId;
  const activeParticipant = participants.find(p => p.id === activeParticipantId);
  const outingParticipants = participants.filter(p => p.outingId === id && !p.removed);

  if (!outing) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.foreground }}>Outing not found.</Text>
      </View>
    );
  }

  const handleCopyCode = async () => {
    if (!outing) return;
    await Clipboard.setStringAsync(outing.code);
    setCodeCopied(true);
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setTimeout(() => setCodeCopied(false), 1800);
  };

  const handleGeneratePlans = async () => {
    if (!outing.coord) {
      setGenerateError("This outing is missing a resolved location. Recreate it to generate plans.");
      return;
    }
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setGenerating(true);
    setGenerateError(null);
    try {
      const segment = outing.timeSegment.startsWith('Morning')
        ? 'Morning'
        : outing.timeSegment.startsWith('Afternoon')
          ? 'Afternoon'
          : 'Evening';
      const result = await searchVenues({
        lat: outing.coord.lat,
        lng: outing.coord.lng,
        timeSegment: segment,
      });
      const venues = [...result.attractions, ...result.foods];
      if (venues.length === 0) {
        setGenerateError("We couldn't find venues near this location. Try a different spot.");
        setGenerating(false);
        return;
      }
      const outingPrefs = preferences.filter(p => outingParticipants.some(op => op.id === p.participantId));
      const newPlans = generatePlans(outing, outingPrefs, outing.regenerationsUsed + 1, venues);
      if (newPlans.length === 0) {
        setGenerateError("No plans matched everyone's filters. Loosen preferences and try again.");
        setGenerating(false);
        return;
      }
      applyGenerateResult({ outingId: outing.id, venues, plans: newPlans });
      router.push(`/outing/${id}/plans`);
    } catch (err) {
      setGenerateError("Couldn't reach the venue search. Check your connection and try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleReveal = () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    revealResults(outing.id);
    router.push(`/outing/${id}/results`);
  };

  const confirmRemove = (participantId: string, displayName: string) => {
    const doRemove = () => {
      removeParticipant(participantId);
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      if (participantId === activeParticipantId) {
        router.replace('/');
      }
    };
    if (Platform.OS === 'web') {
      // Use the browser confirm — Alert.alert on web only shows the title
      // without action buttons, so this is the reliable parity path.
      const ok = typeof window !== 'undefined' && window.confirm(
        `Remove ${displayName} from this outing? Their preferences will be excluded from plan generation.`
      );
      if (ok) doRemove();
      return;
    }
    Alert.alert(
      `Remove ${displayName}?`,
      'They will be excluded from the participant list and plan generation.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: doRemove },
      ],
    );
  };

  const prefsSubmittedCount = preferences.filter(p => outingParticipants.some(op => op.id === p.participantId)).length;
  const canGenerate = prefsSubmittedCount >= 2;

  const hasSubmitted = preferences.some(p => p.participantId === activeParticipantId);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.foreground }]}>{outing.title}</Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: outing.status === 'open' ? colors.secondary50 : colors.surfaceWarm },
            ]}
          >
            <Text
              style={{
                color: outing.status === 'open' ? colors.secondary600 : colors.textBody,
                fontSize: 11,
                letterSpacing: 0.88,
                textTransform: 'uppercase',
                fontFamily: Fonts.sansMedium,
              }}
            >
              {STATUS_LABEL[outing.status] ?? outing.status}
            </Text>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <Feather name="map-pin" size={16} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.cardForeground }]}>{outing.locationLabel}</Text>
          </View>
          <View style={styles.infoRow}>
            <Feather name="clock" size={16} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.cardForeground }]}>{outing.timeSegment}</Text>
          </View>
        </View>

        {isHost && outing.status === 'open' && (
          <View style={[styles.codeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.codeLabel, { color: colors.textBody }]}>ROOM CODE</Text>
            <View style={styles.codeRow}>
              <Text style={[styles.codeValue, { color: colors.foreground }]}>{outing.code}</Text>
              <Pressable
                style={[styles.copyBtn, { backgroundColor: colors.surfaceWarm }]}
                onPress={handleCopyCode}
              >
                <Feather name={codeCopied ? 'check' : 'copy'} size={14} color={colors.ink} />
                <Text style={{ color: colors.ink, fontSize: 12, marginLeft: 6, fontFamily: Fonts.sansMedium }}>
                  {codeCopied ? 'Copied' : 'Copy'}
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.codeHelp, { color: colors.textMuted }]}>
              Share this code so friends can join from the home screen.
            </Text>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Group</Text>
        </View>

        <View style={styles.participantList}>
          {outingParticipants.map(p => {
            const hasPref = preferences.some(pref => pref.participantId === p.id);
            return (
              <View key={p.id} style={[styles.participantRow, { borderBottomColor: colors.border }]}>
                <View style={styles.participantNameRow}>
                  <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
                    <Text style={{ color: colors.ink, fontFamily: Fonts.sansMedium }}>
                      {p.displayName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.participantName, { color: colors.foreground }]}>
                    {p.displayName} {p.isHost && "(host)"}
                  </Text>
                </View>
                <View style={styles.participantActions}>
                  {hasPref ? (
                    <Feather name="check-circle" size={20} color={colors.secondary} />
                  ) : (
                    <Feather name="clock" size={20} color={colors.textMuted} />
                  )}
                  {isHost && !p.isHost && outing.status === 'open' && (
                    <Pressable
                      onPress={() => confirmRemove(p.id, p.displayName)}
                      hitSlop={8}
                      accessibilityLabel={`Remove ${p.displayName} from outing`}
                      style={styles.kebabBtn}
                    >
                      <Feather name="more-vertical" size={18} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>
              </View>
            );
          })}
        </View>

      </ScrollView>

      <View style={[styles.footer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        {outing.status === 'open' ? (
          <>
            {!hasSubmitted ? (
              <Pressable onPress={() => router.push(`/outing/${id}/preferences`)} style={[styles.actionBtn, { backgroundColor: colors.primary }]}>
                <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>Submit preferences</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.push(`/outing/${id}/preferences`)}
                style={[styles.actionBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.textBody }]}
              >
                <Text style={[styles.actionBtnText, { color: colors.ink }]}>Edit preferences</Text>
              </Pressable>
            )}

            {isHost && (
              <>
                <Pressable
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: canGenerate && !generating ? colors.secondary : colors.surfaceWarm,
                      marginTop: 12,
                      opacity: canGenerate && !generating ? 1 : 0.6,
                    },
                  ]}
                  onPress={handleGeneratePlans}
                  disabled={!canGenerate || generating}
                >
                  <Text style={[styles.actionBtnText, { color: canGenerate ? colors.secondaryForeground : colors.textBody }]}>
                    {generating
                      ? 'Finding venues…'
                      : `Generate plans${!canGenerate ? ` — need ${2 - prefsSubmittedCount} more` : ''}`}
                  </Text>
                </Pressable>
                {generateError && (
                  <Text style={{ color: colors.destructive, marginTop: 8, fontFamily: Fonts.sansRegular, textAlign: 'center' }}>
                    {generateError}
                  </Text>
                )}
              </>
            )}
          </>
        ) : outing.status === 'closed' ? (
          <>
            <Pressable onPress={() => router.push(`/outing/${id}/plans`)} style={[styles.actionBtn, { backgroundColor: colors.primary }]}>
              <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>View plans & vote</Text>
            </Pressable>
            {isHost && (
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.secondary, marginTop: 12 }]}
                onPress={handleReveal}
              >
                <Text style={[styles.actionBtnText, { color: colors.secondaryForeground }]}>Reveal results</Text>
              </Pressable>
            )}
          </>
        ) : (
          <Pressable onPress={() => router.push(`/outing/${id}/results`)} style={[styles.actionBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>View results</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.14,
    flex: 1,
    marginRight: 16,
    fontFamily: 'DMSans_600SemiBold',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  infoCard: {
    padding: 16,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
    marginBottom: 32,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 16,
    fontWeight: '500',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    fontFamily: 'DMSans_500Medium',
  },
  participantList: {
    gap: 0,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  participantNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  participantName: {
    fontSize: 16,
    fontWeight: '500',
  },
  participantActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kebabBtn: {
    padding: 4,
    marginLeft: 4,
  },
  codeCard: {
    padding: 16,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 24,
  },
  codeLabel: {
    fontSize: 11,
    letterSpacing: 0.88,
    fontFamily: 'DMSans_500Medium',
    marginBottom: 10,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  codeValue: {
    fontSize: 32,
    letterSpacing: 6,
    fontFamily: 'DMSans_600SemiBold',
  },
  codeHelp: {
    fontSize: 12,
    fontFamily: 'DMSans_400Regular',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  actionBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'DMSans_500Medium',
  },
});