import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface ProfileInfo {
  role: "host" | "attendee" | null;
  hostId: string | null;
  loading: boolean;
}

export const useProfile = (): ProfileInfo => {
  const { user } = useAuth();
  const [role, setRole] = useState<"host" | "attendee" | null>(null);
  const [hostId, setHostId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user) {
        setRole(null);
        setHostId(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle();

      let resolvedHostId: string | null = null;
      if (profile?.role === "host") {
        const { data: member } = await supabase
          .from("host_members")
          .select("host_id")
          .eq("user_id", user.id)
          .eq("role", "host")
          .maybeSingle();
        resolvedHostId = member?.host_id ?? null;
      }

      if (!cancelled) {
        setRole((profile?.role as "host" | "attendee" | null) ?? null);
        setHostId(resolvedHostId);
        setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  return { role, hostId, loading };
};
