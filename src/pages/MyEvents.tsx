import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Search, Pencil, Users, BarChart3, ScanLine, Download, Ticket } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type Role = "host" | "checker" | "attendee";

interface MyEvent {
  id: string;
  title: string;
  start_at: string | null;
  end_at: string | null;
  host_id: string | null;
  role: Role;
  rsvpStatus?: string | null;
}

const MyEvents = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<MyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"upcoming" | "past">("upcoming");
  const [search, setSearch] = useState("");

  useEffect(() => {
    document.title = "My events — Gather";
  }, []);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);

      // Get all host_members rows for this user
      const { data: memberships } = await supabase
        .from("host_members")
        .select("host_id, role")
        .eq("user_id", user.id);

      const roleByHostId = new Map<string, Role>();
      for (const m of memberships ?? []) {
        if (!m.host_id) continue;
        const existing = roleByHostId.get(m.host_id);
        // host trumps checker
        if (m.role === "host" || !existing) {
          roleByHostId.set(m.host_id, (m.role as Role) ?? "checker");
        }
      }

      const hostIds = Array.from(roleByHostId.keys());

      // Also load events the user has RSVPed to
      const { data: rsvps } = await supabase
        .from("rsvps")
        .select("event_id, status")
        .eq("user_id", user.id);

      const rsvpByEventId = new Map<string, string>();
      for (const r of rsvps ?? []) {
        if (r.event_id) rsvpByEventId.set(r.event_id, r.status ?? "going");
      }
      const rsvpEventIds = Array.from(rsvpByEventId.keys());

      if (hostIds.length === 0 && rsvpEventIds.length === 0) {
        setEvents([]);
        setLoading(false);
        return;
      }

      // Fetch events the user hosts and events the user RSVPed to separately, then merge
      const [hostedRes, rsvpedRes] = await Promise.all([
        hostIds.length > 0
          ? supabase
              .from("events")
              .select("id, title, start_at, end_at, host_id")
              .in("host_id", hostIds)
          : Promise.resolve({ data: [] as any[] }),
        rsvpEventIds.length > 0
          ? supabase
              .from("events")
              .select("id, title, start_at, end_at, host_id")
              .in("id", rsvpEventIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const byId = new Map<string, any>();
      for (const e of (hostedRes.data ?? [])) byId.set(e.id, e);
      for (const e of (rsvpedRes.data ?? [])) if (!byId.has(e.id)) byId.set(e.id, e);

      const mapped: MyEvent[] = Array.from(byId.values())
        .sort((a, b) => {
          const ta = a.start_at ? new Date(a.start_at).getTime() : 0;
          const tb = b.start_at ? new Date(b.start_at).getTime() : 0;
          return ta - tb;
        })
        .map((e) => {
          const memberRole = e.host_id ? roleByHostId.get(e.host_id) : undefined;
          const role: Role = memberRole ?? "attendee";
          return {
            id: e.id,
            title: e.title,
            start_at: e.start_at,
            end_at: e.end_at,
            host_id: e.host_id,
            role,
            rsvpStatus: rsvpByEventId.get(e.id) ?? null,
          };
        });
      setEvents(mapped);
      setLoading(false);
    };
    load();
  }, [user]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const term = search.trim().toLowerCase();
    return events.filter((e) => {
      const ref = e.end_at ?? e.start_at;
      const t = ref ? new Date(ref).getTime() : 0;
      const matchTime = filter === "upcoming" ? t >= now : t < now;
      const matchSearch = !term || e.title.toLowerCase().includes(term);
      return matchTime && matchSearch;
    });
  }, [events, filter, search]);

  const handleExport = async (eventId: string, title: string) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast({ title: "Sign in required", variant: "destructive" });
        return;
      }
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-rsvps?event_id=${eventId}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const safe = (title || "event").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${safe}_rsvps.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (e: any) {
      toast({ title: "Export failed", description: e.message, variant: "destructive" });
    }
  };

  if (authLoading) {
    return <div className="container py-12 text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="container py-10 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-1">My events</h1>
        <p className="text-muted-foreground">Events you host or check in attendees for.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as "upcoming" | "past")}>
          <TabsList>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="past">Past</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title…"
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground">No events match your filters.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((e) => (
            <Card key={e.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <CardTitle className="text-lg">
                      <Link to={`/events/${e.id}`} className="hover:underline">{e.title}</Link>
                    </CardTitle>
                    {e.start_at && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                        <Calendar className="h-4 w-4" />
                        {new Date(e.start_at).toLocaleString()}
                      </div>
                    )}
                  </div>
                  <Badge variant={e.role === "host" ? "default" : "secondary"}>
                    {e.role === "host" ? "Host" : e.role === "checker" ? "Checker" : "Attendee"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {e.role === "host" ? (
                  <>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/events/${e.id}`}>
                        <Pencil className="h-4 w-4 mr-1" /> Edit event
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/events/${e.id}`}>
                        <Users className="h-4 w-4 mr-1" /> View RSVPs
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/events/${e.id}/check-in`}>
                        <BarChart3 className="h-4 w-4 mr-1" /> Check-in stats
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleExport(e.id, e.title)}>
                      <Download className="h-4 w-4 mr-1" /> Export CSV
                    </Button>
                  </>
                ) : e.role === "checker" ? (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/events/${e.id}/check-in`}>
                      <ScanLine className="h-4 w-4 mr-1" /> Open check-in
                    </Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/events/${e.id}`}>
                      <Ticket className="h-4 w-4 mr-1" /> View event
                    </Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyEvents;
