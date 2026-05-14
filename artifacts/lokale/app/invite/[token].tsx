import React, { useEffect, useState } from 'react';
import { Image, View, Text, StyleSheet, Pressable } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useOutings } from '@/contexts/OutingsContext';
import { useColors } from '@/hooks/useColors';
import { Fonts } from '@/lib/theme';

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
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 24 }]}> 
        <Text style={{ color: colors.foreground, fontSize: 17, fontFamily: Fonts.sansMedium, textAlign: 'center' }}>
          That invite link isn't valid anymore.
        </Text>
        <Pressable
          style={[styles.btn, { backgroundColor: colors.primary, marginTop: 20 }]}
          onPress={() => router.replace('/')}
        >
          <Text style={{ color: colors.primaryForeground, fontFamily: Fonts.sansMedium }}>Go home</Text>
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
        <Image source={{ uri: "/lokale-logo.png" }} style={styles.logo} resizeMode="contain" />
        <Text style={[styles.greeting, { color: colors.textBody }]}> 
          Hi {participant.displayName},
        </Text>
        <Text style={[styles.title, { color: colors.foreground }]}> 
          You're invited to {outing.title}.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}> 
          <Text style={[styles.cardLabel, { color: colors.textBody }]}>LOCATION</Text>
          <Text style={[styles.cardValue, { color: colors.cardForeground }]}>{outing.locationLabel}</Text>

          <Text style={[styles.cardLabel, { color: colors.textBody, marginTop: 16 }]}>TIME</Text>
          <Text style={[styles.cardValue, { color: colors.cardForeground }]}>{outing.timeSegment}</Text>
        </View>

        <Pressable
          style={[styles.joinBtn, { backgroundColor: colors.primary }]}
          onPress={handleJoin}
        >
          <Text style={[styles.joinBtnText, { color: colors.primaryForeground }]}>Join & view outing</Text>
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
  logo: {
    width: 260,
    height: 64,
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  greeting: {
    fontSize: 15,
    marginBottom: 8,
  },
  title: {
    fontSize: 40,
    lineHeight: 42,
    letterSpacing: -0.4,
    fontFamily: 'DMSerifDisplay_400Regular',
    marginBottom: 32,
  },
  card: {
    padding: 16,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 40,
  },
  cardLabel: {
    fontSize: 11,
    letterSpacing: 0.88,
    fontFamily: 'DMSans_500Medium',
    marginBottom: 6,
  },
  cardValue: {
    fontSize: 17,
    fontFamily: 'DMSans_500Medium',
  },
  joinBtn: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  joinBtnText: {
    fontSize: 15,
    fontFamily: 'DMSans_500Medium',
  },
  btn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  }
});
