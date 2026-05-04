import { useEffect, useState, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Calendar, MapPin, Users, ArrowLeft, Loader2, ScanLine, CalendarPlus, Link2 } from "lucide-react";
import { downloadIcs } from "@/lib/ics";
import EventFeedback from "@/components/EventFeedback";
import EventReviews from "@/components/EventReviews";
import EventGallery from "@/components/EventGallery";
import ReportEventButton from "@/components/ReportEventButton";

interface Event {
  id: string;
  title: string;
  description: string | null;
  start_at: string | null;
  end_at: string | null;
  location: string | null;
  cover_image: string | null;
  capacity: number | null;
  host_id: string | null;
}

interface RsvpRow {
  id: string;
  user_id: string | null;
  status: string | null;
}

const EventDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { role, hostId } = useProfile();
  const [event, setEvent] = useState<Event | null>(null);
  const [rsvps, setRsvps] = useState<RsvpRow[]>([]);
  const [ticket, setTicket] = useState<{ code: string | null; checked_in: boolean | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState(false);

  const loadRsvps = useCallback(async (eventId: string) => {
    const { data } = await supabase
      .from("rsvps")
      .select("id, user_id, status")
      .eq("event_id", eventId);
    setRsvps((data ?? []) as RsvpRow[]);
  }, []);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, description, start_at, end_at, location, cover_image, capacity, host_id")
        .eq("id", id)
        .maybeSingle();
      setEvent(data as Event | null);
      if (data) document.title = `${data.title} — Gather`;
      await loadRsvps(id);
      setLoading(false);
    };
    load();
  }, [id, loadRsvps]);

  const goingCount = rsvps.filter((r) => r.status === "going").length;
  const waitlistCount = rsvps.filter((r) => r.status === "waitlist").length;
  const myRsvp = user ? rsvps.find((r) => r.user_id === user.id) ?? null : null;

  useEffect(() => {
    const loadTicket = async () => {
      if (!myRsvp || myRsvp.status !== "going") {
        setTicket(null);
        return;
      }
      const { data } = await supabase
        .from("tickets")
        .select("code, checked_in")
        .eq("rsvp_id", myRsvp.id)
        .maybeSingle();
      setTicket(data ?? null);
    };
    loadTicket();
  }, [myRsvp?.id, myRsvp?.status]);

  const handleAddToCalendar = () => {
    if (!event || !event.start_at) return;
    downloadIcs(`${event.title}.ics`, {
      uid: `${event.id}@gather`,
      title: event.title,
      start: event.start_at,
      end: event.end_at,
      location: event.location,
      description: event.description,
    });
  };

  const handleRsvp = async () => {
    if (!user) {
      navigate(`/auth?redirect=/events/${event?.id ?? ""}`);
      return;
    }
    if (!event) return;
    setActioning(true);
    const status =
      event.capacity != null && goingCount >= event.capacity ? "waitlist" : "going";
    const { error } = await supabase
      .from("rsvps")
      .insert({ event_id: event.id, user_id: user.id, status });
    if (error) {
      toast({ title: "Could not RSVP", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: status === "going" ? "You're going!" : "Added to waitlist",
      });
      await loadRsvps(event.id);
    }
    setActioning(false);
  };

  const handleCancel = async () => {
    if (!myRsvp || !event) return;
    setActioning(true);
    const { error } = await supabase.from("rsvps").delete().eq("id", myRsvp.id);
    if (error) {
      toast({ title: "Could not cancel", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "RSVP cancelled" });
      await loadRsvps(event.id);
    }
    setActioning(false);
  };

  if (loading) {
    return (
      <div className="container py-12 space-y-4">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-semibold mb-2">Event not found</h1>
        <Button asChild variant="link">
          <Link to="/">Back to events</Link>
        </Button>
      </div>
    );
  }

  const isEventHost = role === "host" && hostId !== null && event.host_id === hostId;
  const capacityReached = event.capacity != null && goingCount >= event.capacity;
  const hasEnded = event.end_at != null && new Date(event.end_at) < new Date();

  return (
    <article className="container py-8 max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-2" />
            All events
          </Link>
        </Button>
        {isEventHost && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  toast({ title: "Link copied" });
                } catch {
                  toast({ title: "Could not copy link", variant: "destructive" });
                }
              }}
            >
              <Link2 className="h-4 w-4 mr-2" />
              Copy event link
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to={`/events/${event.id}/check-in`}>
                <ScanLine className="h-4 w-4 mr-2" />
                Check-in
              </Link>
            </Button>
          </div>
        )}
      </div>

      {event.cover_image && (
        <div className="aspect-video rounded-lg overflow-hidden mb-6 bg-muted">
          <img src={event.cover_image} alt={event.title} className="w-full h-full object-cover" />
        </div>
      )}

      <h1 className="text-3xl md:text-4xl font-bold mb-4">{event.title}</h1>

      <div className="flex flex-wrap gap-4 text-muted-foreground mb-6">
        {event.start_at && (
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            {new Date(event.start_at).toLocaleString()}
          </div>
        )}
        {event.location && (
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            {event.location}
          </div>
        )}
        {event.capacity && (
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Capacity {event.capacity}
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant="secondary">{goingCount} going</Badge>
          <Badge variant="outline">{waitlistCount} waitlisted</Badge>
          {myRsvp?.status === "going" && <Badge>You're going</Badge>}
          {myRsvp?.status === "waitlist" && (
            <Badge variant="outline">You are on the waitlist</Badge>
          )}
          {hasEnded && <Badge variant="destructive">Ended</Badge>}
        </div>
        <div className="flex gap-2">
          {event.start_at && myRsvp?.status === "going" && !hasEnded && (
            <Button variant="outline" onClick={handleAddToCalendar}>
              <CalendarPlus className="h-4 w-4 mr-2" />
              Add to calendar
            </Button>
          )}
          {hasEnded ? null : !user ? (
            <Button onClick={() => navigate(`/auth?redirect=/events/${event.id}`)}>
              Sign in to RSVP
            </Button>
          ) : myRsvp ? (
            <Button variant="outline" onClick={handleCancel} disabled={actioning}>
              {actioning && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Cancel RSVP
            </Button>
          ) : (
            <Button onClick={handleRsvp} disabled={actioning}>
              {actioning && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {capacityReached ? "Join waitlist" : "RSVP"}
            </Button>
          )}
        </div>
      </div>

      {myRsvp?.status === "going" && ticket?.code && (
        <div className="rounded-lg border bg-card p-6 mb-6 flex flex-col sm:flex-row items-center gap-6">
          <div className="bg-white p-3 rounded-md">
            <QRCodeSVG value={ticket.code} size={140} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm text-muted-foreground mb-1">Your ticket</p>
            <code className="text-lg font-mono tracking-widest">{ticket.code}</code>
            <div className="mt-2">
              {ticket.checked_in ? (
                <Badge>Checked in</Badge>
              ) : (
                <Badge variant="outline">Not checked in</Badge>
              )}
            </div>
          </div>
        </div>
      )}

      {event.description && (
        <p className="text-foreground/90 whitespace-pre-wrap leading-relaxed mb-8">
          {event.description}
        </p>
      )}

      <EventFeedback
        eventId={event.id}
        attended={myRsvp?.status === "going"}
        hasEnded={hasEnded}
      />

      <EventReviews eventId={event.id} hasEnded={hasEnded} />

      <EventGallery
        eventId={event.id}
        isHost={isEventHost}
        attended={myRsvp?.status === "going"}
      />

      {user && !isEventHost && (
        <div className="border-t pt-4">
          <ReportEventButton eventId={event.id} />
        </div>
      )}
    </article>
  );
};

export default EventDetail;
