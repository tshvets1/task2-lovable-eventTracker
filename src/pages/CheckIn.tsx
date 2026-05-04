import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Loader2, CheckCircle2, Undo2 } from "lucide-react";

interface EventInfo {
  id: string;
  title: string;
  host_id: string | null;
  end_at: string | null;
}

interface Stats {
  going: number;
  checkedIn: number;
}

const CheckIn = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { role, hostId, loading: profileLoading } = useProfile();
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [stats, setStats] = useState<Stats>({ going: 0, checkedIn: 0 });
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [lastTicketId, setLastTicketId] = useState<string | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);

  const loadStats = useCallback(async (eventId: string) => {
    const { data: rsvps } = await supabase
      .from("rsvps")
      .select("id")
      .eq("event_id", eventId)
      .eq("status", "going");
    const rsvpIds = (rsvps ?? []).map((r) => r.id);
    let checkedIn = 0;
    if (rsvpIds.length > 0) {
      const { count } = await supabase
        .from("tickets")
        .select("id", { count: "exact", head: true })
        .in("rsvp_id", rsvpIds)
        .eq("checked_in", true);
      checkedIn = count ?? 0;
    }
    setStats({ going: rsvpIds.length, checkedIn });
  }, []);

  useEffect(() => {
    if (authLoading || profileLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!id) return;
    const load = async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, host_id, end_at")
        .eq("id", id)
        .maybeSingle();
      if (!data) {
        setAuthorized(false);
        return;
      }
      setEvent(data as EventInfo);
      document.title = `Check-in: ${data.title}`;
      let isAuthorized = false;
      if (data.host_id) {
        const { data: membership } = await supabase
          .from("host_members")
          .select("role")
          .eq("host_id", data.host_id)
          .eq("user_id", user.id)
          .in("role", ["host", "checker"])
          .maybeSingle();
        isAuthorized = !!membership;
      }
      setAuthorized(isAuthorized);
      if (isAuthorized) await loadStats(data.id);
    };
    load();
  }, [id, user, authLoading, profileLoading, role, hostId, navigate, loadStats]);

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !code.trim()) return;
    if (event.end_at && new Date(event.end_at) < new Date()) {
      toast({ title: "Event has ended", description: "Check-in is closed.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const trimmed = code.trim().toUpperCase();

    // Find ticket by code, ensure it belongs to this event
    const { data: ticket } = await supabase
      .from("tickets")
      .select("id, checked_in, rsvp_id, rsvp:rsvps(event_id)")
      .eq("code", trimmed)
      .maybeSingle();

    if (!ticket || (ticket.rsvp as { event_id: string } | null)?.event_id !== event.id) {
      toast({ title: "Invalid ticket", description: "Code not found for this event.", variant: "destructive" });
      setSubmitting(false);
      return;
    }
    if (ticket.checked_in) {
      toast({ title: "Already checked in", variant: "destructive" });
      setSubmitting(false);
      return;
    }

    const { error } = await supabase
      .from("tickets")
      .update({ checked_in: true, checked_in_at: new Date().toISOString() })
      .eq("id", ticket.id)
      .eq("checked_in", false);

    if (error) {
      toast({ title: "Check-in failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Checked in!", description: trimmed });
      setLastTicketId(ticket.id);
      setLastCode(trimmed);
      setCode("");
      await loadStats(event.id);
    }
    setSubmitting(false);
  };

  const hasEnded = event?.end_at != null && new Date(event.end_at) < new Date();

  const handleUndo = async () => {
    if (!lastTicketId || !event || hasEnded) return;
    setUndoing(true);
    const { error } = await supabase
      .from("tickets")
      .update({ checked_in: false, checked_in_at: null })
      .eq("id", lastTicketId)
      .eq("checked_in", true);
    if (error) {
      toast({ title: "Undo failed", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Undone", description: lastCode ?? undefined });
      setLastTicketId(null);
      setLastCode(null);
      await loadStats(event.id);
    }
    setUndoing(false);
  };

  if (authLoading || profileLoading || authorized === null) {
    return <div className="container py-12">Loading…</div>;
  }

  if (!authorized) {
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-semibold mb-2">Not authorized</h1>
        <p className="text-muted-foreground mb-4">
          Only the host of this event can access check-in.
        </p>
        <Button asChild variant="link">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const remaining = Math.max(stats.going - stats.checkedIn, 0);

  return (
    <div className="container py-8 max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to={`/events/${event?.id}`}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to event
        </Link>
      </Button>
      <h1 className="text-3xl font-bold mb-1">Check-in</h1>
      <p className="text-muted-foreground mb-6">{event?.title}</p>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Going</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{stats.going}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Checked in</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{stats.checkedIn}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Remaining</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{remaining}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-primary" />
            Enter ticket code
          </CardTitle>
        </CardHeader>
        <CardContent>
          {hasEnded && (
            <div className="mb-3 text-sm text-destructive">
              This event has ended. Check-in is closed.
            </div>
          )}
          <form onSubmit={handleCheckIn} className="flex gap-2">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. A1B2C3D4E5"
              className="font-mono uppercase tracking-widest"
              maxLength={32}
              autoFocus
              disabled={hasEnded}
            />
            <Button type="submit" disabled={submitting || !code.trim() || hasEnded}>
              {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Check in
            </Button>
          </form>
          <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
            <Badge variant="outline">Codes are case-insensitive</Badge>
            {lastTicketId && !hasEnded && (
              <Button variant="ghost" size="sm" onClick={handleUndo} disabled={undoing}>
                {undoing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Undo2 className="h-4 w-4 mr-2" />}
                Undo last scan{lastCode ? ` (${lastCode})` : ""}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CheckIn;
