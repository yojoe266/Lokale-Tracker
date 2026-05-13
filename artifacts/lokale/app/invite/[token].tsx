import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';

export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { participants, outings, setActiveParticipant, isLoaded } = useOutings();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [error, setError] = useState(false);

  const participant = participants.find(p => p.token === token);
  const outing = outings.find(o => o.id === participant?.outingId);

  useEffect(() => {
    if (isLoaded) {
      if (!participant || !outing) {
        setError(true);
      }
    }
  }, [isLoaded, participant, outing]);

  if (!isLoaded) return null;

  if (error || !participant || !outing) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.foreground }}>Invalid or expired invite link.</Text>
        <Pressable 
          style={[styles.btn, { backgroundColor: colors.primary, marginTop: 20 }]}
          onPress={() => router.replace('/')}
        >
          <Text style={{ color: colors.primaryForeground }}>Go to Home</Text>
        </Pressable>
      </View>
    );
  }

  const handleJoin = () => {
    setActiveParticipant(participant.id);
    router.replace(`/outing/${outing.id}`);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.content}>
        <Text style={[styles.greeting, { color: colors.mutedForeground }]}>
          Hi {participant.displayName},
        </Text>
        <Text style={[styles.title, { color: colors.foreground }]}>
          You've been invited to "{outing.title}"!
        </Text>
        
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>Location</Text>
          <Text style={[styles.cardValue, { color: colors.cardForeground }]}>{outing.locationLabel}</Text>
          
          <Text style={[styles.cardLabel, { color: colors.mutedForeground, marginTop: 12 }]}>Time</Text>
          <Text style={[styles.cardValue, { color: colors.cardForeground }]}>{outing.timeSegment}</Text>
        </View>

        <Pressable 
          style={[styles.joinBtn, { backgroundColor: colors.primary }]}
          onPress={handleJoin}
        >
          <Text style={[styles.joinBtnText, { color: colors.primaryForeground }]}>Join & View Outing</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  greeting: {
    fontSize: 18,
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    fontFamily: 'Inter_700Bold',
    marginBottom: 32,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 40,
  },
  cardLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: '600',
  },
  joinBtn: {
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: 'center',
  },
  joinBtnText: {
    fontSize: 18,
    fontWeight: '600',
  },
  btn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  }
});