import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import * as Haptics from 'expo-haptics';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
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

  const handleAddInvitee = () => {
    if (!inviteeName.trim()) return;
    setInvitees([...invitees, { name: inviteeName.trim(), id: Date.now().toString() }]);
    setInviteeName('');
  };

  const handleRemoveInvitee = (id: string) => {
    setInvitees(invitees.filter(i => i.id !== id));
  };

  const handleCreate = () => {
    if (!title.trim() || !locationLabel.trim() || !hostName.trim()) {
      return;
    }

    const hostId = `p_${Date.now()}`;
    const host: Participant = {
      id: hostId,
      displayName: hostName.trim(),
      token: `${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
      isHost: true,
      withdrew: false,
      outingId: '', // Set below
    };

    const newInvitees: Participant[] = invitees.map((inv) => ({
      id: `p_${inv.id}`,
      displayName: inv.name,
      token: `${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
      isHost: false,
      withdrew: false,
      outingId: '', // Set below
    }));

    const outingId = `o_${Date.now()}`;
    host.outingId = outingId;
    newInvitees.forEach(inv => inv.outingId = outingId);

    const outing: Outing = {
      id: outingId,
      title: title.trim(),
      description: description.trim(),
      locationLabel: locationLabel.trim(),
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
  };

  const isFormValid = title.trim() && locationLabel.trim() && hostName.trim();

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
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>The Basics</Text>
        
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Outing Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="e.g. Saturday Hangout"
          placeholderTextColor={colors.mutedForeground}
          value={title}
          onChangeText={setTitle}
        />

        <Text style={[styles.label, { color: colors.mutedForeground }]}>Description (Optional)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 80 }]}
          placeholder="What's the vibe?"
          placeholderTextColor={colors.mutedForeground}
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <Text style={[styles.label, { color: colors.mutedForeground }]}>Location</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="e.g. San Francisco, Mission District"
          placeholderTextColor={colors.mutedForeground}
          value={locationLabel}
          onChangeText={setLocationLabel}
        />

        <Text style={[styles.label, { color: colors.mutedForeground }]}>Time Segment</Text>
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

        <View style={styles.divider} />

        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Who's going?</Text>
        
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Your Name (Host)</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
          placeholder="Enter your name"
          placeholderTextColor={colors.mutedForeground}
          value={hostName}
          onChangeText={setHostName}
        />

        <Text style={[styles.label, { color: colors.mutedForeground }]}>Invitees</Text>
        <View style={styles.inviteeInputContainer}>
          <TextInput
            style={[styles.input, styles.inviteeInput, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
            placeholder="Add friend's name"
            placeholderTextColor={colors.mutedForeground}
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
              <View key={inv.id} style={[styles.inviteeChip, { backgroundColor: colors.muted }]}>
                <Text style={{ color: colors.foreground, marginRight: 8 }}>{inv.name}</Text>
                <Pressable onPress={() => handleRemoveInvitee(inv.id)}>
                  <Feather name="x" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

      </KeyboardAwareScrollViewCompat>

      <View style={[styles.footer, { backgroundColor: colors.background, paddingBottom: insets.bottom + 16, borderTopColor: colors.border }]}>
        <Pressable
          style={[
            styles.createBtn,
            { backgroundColor: isFormValid ? colors.primary : colors.muted }
          ]}
          onPress={handleCreate}
          disabled={!isFormValid}
        >
          <Text style={[styles.createBtnText, { color: isFormValid ? colors.primaryForeground : colors.mutedForeground }]}>
            Create Outing
          </Text>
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
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    fontFamily: 'Inter_700Bold',
  },
  label: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 20,
    fontSize: 16,
  },
  segmentContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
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
    borderRadius: 12,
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
    borderRadius: 16,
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
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtnText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
});