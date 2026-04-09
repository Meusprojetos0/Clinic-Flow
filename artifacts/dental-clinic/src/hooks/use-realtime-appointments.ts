import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase, isSupabaseEnabled } from "@/lib/supabase";
import { getListAppointmentsQueryKey, getGetTodayAppointmentsQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import type { RealtimeChannel } from "@supabase/supabase-js";

export function useRealtimeAppointments() {
  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return;

    const channel = supabase
      .channel("appointments-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "appointments" },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetTodayAppointmentsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "financial_records" },
        (_payload) => {
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          console.info("[Supabase] Real-time connected — appointments channel active");
        }
        if (status === "CHANNEL_ERROR") {
          console.warn("[Supabase] Real-time channel error");
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [queryClient]);
}
