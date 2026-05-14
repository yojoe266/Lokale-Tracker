import { useEffect } from "react";
import { router } from "expo-router";
import { useOutings } from "@/contexts/OutingsContext";

/**
 * Route guard for outing screens: if the active participant on this device
 * has been removed from the given outing by the host — either the record is
 * still around with `removed: true`, or `activeParticipantId` was cleared by
 * `removeParticipant` itself — send them back to the home screen.
 */
export function useRedirectIfRemoved(outingId: string | undefined) {
  const { isLoaded, participants, activeParticipantId } = useOutings();

  useEffect(() => {
    if (!isLoaded || !outingId) return;
    if (activeParticipantId === null) {
      // The active participant was cleared (e.g. host kicked them on this
      // device). They should not stay on an outing-scoped screen.
      const wasParticipantHere = participants.some(
        (p) => p.outingId === outingId && p.removed,
      );
      if (wasParticipantHere) router.replace("/");
      return;
    }
    const active = participants.find((p) => p.id === activeParticipantId);
    if (active && active.outingId === outingId && active.removed) {
      router.replace("/");
    }
  }, [isLoaded, outingId, activeParticipantId, participants]);
}
