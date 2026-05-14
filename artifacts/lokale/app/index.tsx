import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View, FlatList, Pressable, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Logo } from "../components/Logo";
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
  const {
    outings,
    activeParticipantId,
    participants,
    myParticipantIdByOuting,
    removeParticipant,
    deleteOuting,
  } = useOutings();
  const activeParticipant = participants.find(p => p.id === activeParticipantId);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  };
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  // Resolve which device-side participant belongs to this outing so we know
  // whether the long-press should delete-for-all (host) or just leave
  // (guest). We key off the device link for THIS outing — not the global
  // active participant — so long-press still works for outings the user
  // isn't currently focused on.
  const findMyParticipant = (outingId: string) => {
    const myId = myParticipantIdByOuting[outingId];
    if (!myId) return undefined;
    return participants.find(p => p.outingId === outingId && p.id === myId);
  };

  const handleLongPress = (outing: Outing) => {
    const me = findMyParticipant(outing.id);
    const myId = myParticipantIdByOuting[outing.id];
    // Treat "host" as: this device's participant for this outing is the
    // outing's host. Falling back to the outing's hostId means we still get
    // the right answer even when the participants list hasn't loaded yet.
    const isHost = me ? me.isHost : myId === outing.hostId;

    const doDelete = async () => {
      try {
        if (isHost) {
          await deleteOuting(outing.id);
          showToast(`Deleted "${outing.title}"`);
        } else if (myId) {
          await removeParticipant(outing.id, myId);
          showToast(`Left "${outing.title}"`);
        }
      } catch {
        showToast("Couldn't update the outing. Try again in a moment.");
      }
    };

    const title = isHost ? `Delete "${outing.title}"?` : `Leave "${outing.title}"?`;
    const body = isHost
      ? "This deletes the outing for the whole group. Everyone will lose access."
      : "You will leave this outing and it will disappear from your list. The rest of the group will still see it.";
    const primaryLabel = isHost ? "Delete outing" : "Leave outing";

    if (Platform.OS === 'web') {
      const ok = typeof window !== 'undefined' && window.confirm(`${title}\n\n${body}`);
      if (ok) doDelete();
      return;
    }
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel' },
      { text: primaryLabel, style: 'destructive', onPress: doDelete },
    ]);
  };

  // Some Pressable platforms (notably web) fire a trailing `onPress` after
  // `onLongPress` resolves. Stamp a per-card timestamp when the long-press
  // handler fires; an `onPress` arriving within the short window is treated
  // as that trailing event and suppressed. The TTL guarantees the flag
  // self-clears so a later, unrelated tap is never swallowed — important
  // for the right-click path on web where no trailing `onPress` arrives at
  // all and a persistent flag would poison the next real click.
  const longPressAtRef = useRef<Record<string, number>>({});
  const PRESS_SUPPRESS_MS = 350;

  const renderItem = ({ item }: { item: Outing }) => {
    const itemParticipants = participants.filter(p => p.outingId === item.id && !p.removed);
    const visible = itemParticipants.slice(0, 4);
    const overflow = itemParticipants.length - visible.length;
    const isOpen = item.status === 'open';
    const me = findMyParticipant(item.id);
    const a11yHint = me?.isHost
      ? 'Long press to delete this outing for the whole group'
      : 'Long press to leave this outing';
    const triggerLongPress = () => {
      longPressAtRef.current[item.id] = Date.now();
      handleLongPress(item);
    };
    return (
      <Pressable
        onPress={() => {
          const last = longPressAtRef.current[item.id];
          if (last && Date.now() - last < PRESS_SUPPRESS_MS) {
            delete longPressAtRef.current[item.id];
            return;
          }
          router.push(`/outing/${item.id}`);
        }}
        onLongPress={triggerLongPress}
        delayLongPress={400}
        accessibilityHint={a11yHint}
        // On web, Pressable's onLongPress doesn't fire for right-click; wire
        // the native context menu so right-click opens the same prompt.
        {...(Platform.OS === 'web'
          ? {
              onContextMenu: (e: { preventDefault: () => void }) => {
                e.preventDefault();
                triggerLongPress();
              },
            }
          : {})}
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: colors.cardForeground }]}>{item.title}</Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: isOpen ? colors.secondary50 : colors.surfaceWarm },
            ]}
          >
            <Text
              style={{
                color: isOpen ? colors.secondary600 : colors.textBody,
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
        <View style={styles.metaRow}>
          <Feather name="map-pin" size={13} color={colors.textMuted} />
          <Text style={[styles.metaText, { color: colors.textBody }]} numberOfLines={1}>
            {item.locationLabel}
          </Text>
        </View>
        <View style={[styles.metaRow, { marginTop: 4 }]}>
          <View
            style={[
              styles.timeChip,
              { backgroundColor: colors.surfaceWarm, borderColor: colors.border },
            ]}
          >
            <Feather name="clock" size={11} color={colors.ink} />
            <Text style={[styles.timeChipText, { color: colors.ink }]}>{item.timeSegment}</Text>
          </View>
        </View>
        {itemParticipants.length > 0 && (
          <View style={styles.avatarStrip}>
            {visible.map((p, idx) => (
              <View
                key={p.id}
                style={[
                  styles.miniAvatar,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.card,
                    marginLeft: idx === 0 ? 0 : -8,
                  },
                ]}
              >
                <Text style={[styles.miniAvatarText, { color: colors.ink }]}>
                  {p.displayName.charAt(0).toUpperCase()}
                </Text>
              </View>
            ))}
            {overflow > 0 && (
              <View
                style={[
                  styles.miniAvatar,
                  {
                    backgroundColor: colors.surfaceWarm,
                    borderColor: colors.card,
                    marginLeft: -8,
                  },
                ]}
              >
                <Text style={[styles.miniAvatarText, { color: colors.textBody }]}>
                  +{overflow}
                </Text>
              </View>
            )}
            <Text style={[styles.peopleCount, { color: colors.textMuted }]}>
              {itemParticipants.length} {itemParticipants.length === 1 ? 'person' : 'people'}
            </Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top + 12 }]}>
      <View style={styles.header}>
        <Logo height={36} />
        {activeParticipant ? (
          <Text style={[styles.welcome, { color: colors.foreground }]}>
            Welcome back, {activeParticipant.displayName}.
          </Text>
        ) : (
          <Text style={[styles.welcome, { color: colors.foreground }]}>
            Plan something together.
          </Text>
        )}
      </View>
      <FlatList
        data={outings}
        keyExtractor={i => i.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={[styles.emptyWrap]}>
            <View style={styles.emptyArt}>
              <View style={[styles.emptyDot, { backgroundColor: colors.primarySoft, top: 0, left: 18 }]} />
              <View style={[styles.emptyDot, { backgroundColor: colors.secondary50, top: 28, right: 4 }]} />
              <View style={[styles.emptyDot, { backgroundColor: colors.surfaceWarm, bottom: 4, left: 0 }]} />
              <View style={[styles.emptyRing, { borderColor: colors.primary }]} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No outings yet.
            </Text>
            <Text style={[styles.emptyBody, { color: colors.textBody }]}>
              Create your first outing or join one with a code.
            </Text>
          </View>
        }
      />
      {toast && (
        <View
          pointerEvents="none"
          style={[
            styles.toast,
            {
              bottom: insets.bottom + 130,
              backgroundColor: colors.ink,
            },
          ]}
        >
          <Text style={[styles.toastText, { color: colors.background }]}>{toast}</Text>
        </View>
      )}
      <View
        style={{
          position: 'absolute',
          right: 20,
          left: 20,
          bottom: insets.bottom + 20,
          gap: 10,
        }}
      >
        <Pressable
          onPress={() => router.push('/create')}
          style={{
            height: 52,
            borderRadius: 10,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: 8,
          }}
        >
          <Feather name="plus" size={18} color={colors.primaryForeground} />
          <Text style={{ color: colors.primaryForeground, fontFamily: Fonts.sansMedium, fontSize: 16 }}>
            Create outing
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/join')}
          style={{
            height: 44,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: 8,
          }}
        >
          <Feather name="log-in" size={14} color={colors.ink} />
          <Text style={{ color: colors.ink, fontFamily: Fonts.sansMedium, fontSize: 14 }}>
            Join with code
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 24, alignItems: 'center' },
  welcome: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    lineHeight: 28,
    marginTop: 16,
    textAlign: 'center',
  },
  listContent: { paddingHorizontal: 20, paddingBottom: 160 },
  card: {
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  cardTitle: { fontSize: 17, fontFamily: Fonts.sansMedium, flex: 1, marginRight: 12 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontSize: 13, fontFamily: Fonts.sansRegular, flexShrink: 1 },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timeChipText: { fontSize: 12, fontFamily: Fonts.sansMedium },
  avatarStrip: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: { fontSize: 11, fontFamily: Fonts.sansMedium },
  peopleCount: { fontSize: 12, marginLeft: 8, fontFamily: Fonts.sansRegular },
  emptyWrap: { alignItems: 'center', paddingVertical: 56 },
  emptyArt: { width: 88, height: 80, marginBottom: 24, position: 'relative' },
  emptyDot: { position: 'absolute', width: 22, height: 22, borderRadius: 11 },
  emptyRing: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  emptyTitle: { fontSize: 22, fontFamily: Fonts.serif, lineHeight: 28 },
  emptyBody: { fontSize: 15, marginTop: 8, fontFamily: Fonts.sansRegular, textAlign: 'center', paddingHorizontal: 32 },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  toastText: { fontSize: 14, fontFamily: Fonts.sansMedium },
});
