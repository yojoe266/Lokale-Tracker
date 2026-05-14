import { useRouter } from "expo-router";
import { StyleSheet, Text, View, FlatList, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useOutings } from "../contexts/OutingsContext";
import { useColors } from "../hooks/useColors";
import { Fonts } from "../lib/theme";
import { Outing } from "../types";

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  closed: "Voting",
  revealed: "Revealed",
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const { outings, activeParticipantId, participants } = useOutings();
  const activeParticipant = participants.find(p => p.id === activeParticipantId);

  const renderItem = ({ item }: { item: Outing }) => (
    <Pressable
      onPress={() => router.push(`/outing/${item.id}`)}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle, { color: colors.cardForeground }]}>{item.title}</Text>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: item.status === 'open' ? colors.secondary50 : colors.surfaceWarm },
          ]}
        >
          <Text
            style={{
              color: item.status === 'open' ? colors.secondary600 : colors.textBody,
              fontSize: 11,
              letterSpacing: 0.88,
              textTransform: 'uppercase',
              fontFamily: Fonts.sansMedium,
            }}
          >
            {STATUS_LABEL[item.status] ?? item.status}
          </Text>
        </View>
      </View>
      <Text style={[styles.cardLocation, { color: colors.textBody }]}>
        <Feather name="map-pin" size={14} /> {item.locationLabel}
      </Text>
      <Text style={[styles.cardLocation, { color: colors.textBody }]}>
        <Feather name="clock" size={14} /> {item.timeSegment}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : insets.top }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.foreground }]}>Lokale</Text>
        <Text style={[styles.subtitle, { color: colors.textBody }]}>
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
            <Feather name="map" size={48} color={colors.textMuted} />
            <Text style={{ color: colors.foreground, fontSize: 22, marginTop: 16, fontFamily: Fonts.serif }}>
              No outings yet.
            </Text>
            <Text style={{ color: colors.textBody, fontSize: 15, marginTop: 8 }}>
              Plan something this weekend.
            </Text>
          </View>
        }
      />
      <View
        style={{
          position: 'absolute',
          right: 20,
          left: 20,
          bottom: insets.bottom + 20,
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          onPress={() => router.push('/join')}
          style={{
            flex: 1,
            height: 48,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: 8,
          }}
        >
          <Feather name="log-in" size={16} color={colors.foreground} />
          <Text style={{ color: colors.foreground, fontFamily: Fonts.sansMedium, fontSize: 15 }}>
            Join with code
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/create')}
          style={{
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  title: { fontSize: 40, lineHeight: 42, letterSpacing: -0.4, fontFamily: Fonts.serif },
  subtitle: { fontSize: 15, marginTop: 4 },
  listContent: { padding: 20, paddingBottom: 100 },
  card: {
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  cardTitle: { fontSize: 17, fontFamily: Fonts.sansMedium, flex: 1, marginRight: 12 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  cardLocation: { fontSize: 14, marginBottom: 4 },
});
