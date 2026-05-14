import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Platform, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import * as Haptics from 'expo-haptics';
import { resolveLocation } from '@workspace/api-client-react';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { Fonts } from '@/lib/theme';
import { Outing, Participant, TimeSegment } from '@/types';

export default function CreateOutingScreen() {
  const { createOuting } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [timeSegment, setTimeSegment] = useState<TimeSegment>('Afternoon 12p-5p');

  const [hostName, setHostName] = useState('');
  const [inviteeName, setInviteeName] = useState('');
  const [invitees, setInvitees] = useState<{name: string, id: string}[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleAddInvitee = () => {
    if (!inviteeName.trim()) return;
    setInvitees([...invitees, { name: inviteeName.trim(), id: Date.now().toString() }]);
    setInviteeName('');
  };

  const handleRemoveInvitee = (id: string) => {
    setInvitees(invitees.filter(i => i.id !== id));
  };

  const handleCreate = async () => {
    if (!title.trim() || !locationLabel.trim() || !hostName.trim() || submitting) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const resolved = await resolveLocation({ query: locationLabel.trim() });

      const hostId = `p_${Date.now()}`;
      const host: Participant = {
        id: hostId,
        displayName: hostName.trim(),
        token: `${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
        isHost: true,
        withdrew: false,
        outingId: '',
      };

      const newInvitees: Participant[] = invitees.map((inv) => ({
        id: `p_${inv.id}`,
        displayName: inv.name,
        token: `${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
        isHost: false,
        withdrew: false,
        outingId: '',
      }));

      const outingId = `o_${Date.now()}`;
      host.outingId = outingId;
      newInvitees.forEach(inv => inv.outingId = outingId);

      const outing: Outing = {
        id: outingId,
        title: title.trim(),
        description: description.trim(),
        locationLabel: resolved.label,
        coord: { lat: resolved.lat, lng: resolved.lng },
        timeSegment,
        deadline: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        hostId,
        inviteeIds: newInvitees.map(i => i.id),
        regenerationsUsed: 0,
        status: 'open',
        createdAt: new Date().toISOString(),
      };

      createOuting(outing, host, newInvitees);

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      router.replace(`/outing/${outingId}`);
    } catch (err) {
      setSubmitError(
        "We couldn't find that location. Try a more specific city or address.",
      );
      setSubmitting(false);
    }
  };

  const isFormValid = title.trim() && locationLabel.trim() && hostName.trim();
  const canSubmit = isFormValid && !submitting;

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
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>The basics</Text>

        <Text style={[styles.label, { color: colors.textBody }]}>Outing title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="e.g. Saturday hangout"
          placeholderTextColor={colors.textMuted}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.textBody }]}>Description (optional)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 80 }]}
          placeholder="What's the vibe?"
          placeholderTextColor={colors.textMuted}
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <Text style={[styles.label, { color: colors.textBody }]}>Location</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="e.g. San Francisco, Mission District"
          placeholderTextColor={colors.textMuted}
          value={locationLabel}
          onChangeText={setLocationLabel}
        />
        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          We use this to find real activities and food spots nearby.
        </Text>

        <Text style={[styles.label, { color: colors.textBody }]}>Time segment</Text>
        <View style={styles.segmentContainer}>
          {(['Morning 8a-12p', 'Afternoon 12p-5p', 'Evening 5p-12a'] as TimeSegment[]).map((seg) => (
            <Pressable
              key={seg}
              style={[
                styles.segmentBtn,
                {
                  backgroundColor: timeSegment === seg ? colors.primary : colors.card,
                  borderColor: timeSegment === seg ? colors.primary : colors.border
                }
              ]}
              onPress={() => setTimeSegment(seg)}
            >
              <Text style={{
                color: timeSegment === seg ? colors.primaryForeground : colors.foreground,
                fontSize: 14,
                fontWeight: timeSegment === seg ? '600' : '400'
              }}>
                {seg.split(' ')[0]}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Who's going?</Text>

        <Text style={[styles.label, { color: colors.textBody }]}>Your name (host)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="Enter your name"
          placeholderTextColor={colors.textMuted}
          value={hostName}
          onChangeText={setHostName}
        />

        <Text style={[styles.label, { color: colors.textBody }]}>Invitees</Text>
        <View style={styles.inviteeInputContainer}>
          <TextInput
            style={[styles.input, styles.inviteeInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
            placeholder="Add a friend's name"
            placeholderTextColor={colors.textMuted}
            value={inviteeName}
            onChangeText={setInviteeName}
            onSubmitEditing={handleAddInvitee}
          />
          <Pressable
            style={[styles.addButton, { backgroundColor: colors.secondary }]}
            onPress={handleAddInvitee}
          >
            <Feather name="plus" size={20} color={colors.secondaryForeground} />
          </Pressable>
        </View>

        {invitees.length > 0 && (
          <View style={styles.inviteeList}>
            {invitees.map((inv) => (
              <View key={inv.id} style={[styles.inviteeChip, { backgroundColor: colors.surfaceWarm }]}>
                <Text style={{ color: colors.ink, marginRight: 8 }}>{inv.name}</Text>
                <Pressable onPress={() => handleRemoveInvitee(inv.id)}>
                  <Feather name="x" size={16} color={colors.textBody} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {submitError && (
          <Text style={{ color: colors.destructive, marginTop: 8, fontFamily: Fonts.sansRegular }}>
            {submitError}
          </Text>
        )}

      </KeyboardAwareScrollViewCompat>

      <View style={[styles.footer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        <Pressable
          style={[
            styles.createBtn,
            { backgroundColor: canSubmit ? colors.primary : colors.muted }
          ]}
          onPress={handleCreate}
          disabled={!canSubmit}
        >
          {submitting ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={[styles.createBtnText, { color: canSubmit ? colors.primaryForeground : colors.textBody }]}>
              Create outing
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 26,
    marginBottom: 16,
    fontFamily: Fonts.sansMedium,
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
  helperText: {
    fontSize: 12,
    marginTop: -12,
    marginBottom: 20,
    fontFamily: Fonts.sansRegular,
  },
  segmentContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 24,
  },
  inviteeInputContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  inviteeInput: {
    flex: 1,
    marginBottom: 0,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  inviteeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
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
  createBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    fontSize: 15,
    fontFamily: 'DMSans_500Medium',
  },
});
