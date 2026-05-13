import { useRouter } from "expo-router";
import { StyleSheet, Text, View, FlatList, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useOutings } from "../contexts/OutingsContext";
import { useColors } from "../hooks/useColors";
import { Outing } from "../types";

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { outings, activeParticipantId, participants } = useOutings();
  const activeParticipant = participants.find(p => p.id === activeParticipantId);

  const renderItem = ({ item }: { item: Outing }) => (
    <Pressable
      onPress={() => router.push(`/outing/${item.id}`)}
      style={[styles.card, { backgroundColor: colors.card }]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: colors.cardForeground }]}>{item.title}</Text>
        <View style={[styles.statusBadge, { backgroundColor: item.status === 'open' ? colors.primary : colors.muted }]}>
          <Text style={{ color: item.status === 'open' ? colors.primaryForeground : colors.mutedForeground, fontSize: 12, fontWeight: '600' }}>
            {item.status.toUpperCase()}
          </Text>
        </View>
      </View>
      <Text style={[styles.cardLocation, { color: colors.mutedForeground }]}>
        <Feather name="map-pin" size={14} /> {item.locationLabel}
      </Text>
      <Text style={[styles.cardLocation, { color: colors.mutedForeground }]}>
        <Feather name="clock" size={14} /> {item.timeSegment}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : insets.top }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Lokale</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Welcome back, {activeParticipant?.displayName || 'Guest'}
        </Text>
      </View>
      <FlatList
        data={outings}
        keyExtractor={i => i.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <Feather name="map" size={48} color={colors.mutedForeground} />
            <Text style={{ color: colors.foreground, fontSize: 18, marginTop: 16 }}>No outings yet.</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 14, marginTop: 8 }}>Create one to get started!</Text>
          </View>
        }
      />
      <Pressable
        onPress={() => router.push('/create')}
        style={{
          position: 'absolute',
          right: 20,
          bottom: insets.bottom + 20,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Feather name="plus" size={24} color={colors.primaryForeground} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  title: { fontSize: 32, fontWeight: 'bold' },
  subtitle: { fontSize: 16, marginTop: 4 },
  listContent: { padding: 20, paddingBottom: 100 },
  card: { padding: 20, borderRadius: 16, marginBottom: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  cardTitle: { fontSize: 18, fontWeight: '600', flex: 1 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  cardLocation: { fontSize: 14, marginBottom: 4 },
});
