import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, CalendarPlus } from "lucide-react";
import { downloadIcs } from "@/lib/ics";

interface EventLite {
  id: string;
  title: string;
  start_at: string | null;
  end_at: string | null;
  location: string | null;
  description: string | null;
}

interface TicketRow {
  id: string;
  code: string | null;
  checked_in: boolean | null;
  event: EventLite | null;
}

const MyTickets = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "My Tickets — Gather";
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    const load = async () => {
      const { data: rsvps } = await supabase
        .from("rsvps")
        .select("id, status, event:events(id, title, start_at, end_at, location, description)")
        .eq("user_id", user.id)
        .eq("status", "going");

      const rsvpIds = (rsvps ?? []).map((r) => r.id);
      if (rsvpIds.length === 0) {
        setTickets([]);
        setLoading(false);
        return;
      }
      const { data: tix } = await supabase
        .from("tickets")
        .select("id, code, checked_in, rsvp_id")
        .in("rsvp_id", rsvpIds);

      const now = Date.now();
      const merged: TicketRow[] = (tix ?? [])
        .map((t) => {
          const rsvp = (rsvps ?? []).find((r) => r.id === t.rsvp_id);
          const event = (rsvp?.event as EventLite | null) ?? null;
          return {
            id: t.id,
            code: t.code,
            checked_in: t.checked_in,
            event,
          };
        })
        .filter((t) => {
          const ref = t.event?.end_at ?? t.event?.start_at;
          return ref ? new Date(ref).getTime() >= now : true;
        })
        .sort((a, b) => {
          const da = a.event?.start_at ? new Date(a.event.start_at).getTime() : 0;
          const db = b.event?.start_at ? new Date(b.event.start_at).getTime() : 0;
          return da - db;
        });
      setTickets(merged);
      setLoading(false);
    };
    load();
  }, [user, authLoading, navigate]);

  const handleAddToCalendar = (t: TicketRow) => {
    if (!t.event || !t.event.start_at) return;
    downloadIcs(`${t.event.title}.ics`, {
      uid: `${t.event.id}@gather`,
      title: t.event.title,
      start: t.event.start_at,
      end: t.event.end_at,
      location: t.event.location,
      description: t.event.description,
    });
  };

  if (loading) {
    return (
      <div className="container py-8 max-w-3xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">My Tickets</h1>
      {tickets.length === 0 ? (
        <p className="text-muted-foreground">
          You don't have any upcoming tickets. RSVP to an event to get one.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {tickets.map((t) => (
            <Card key={t.id}>
              <CardHeader>
                <CardTitle className="text-lg">
                  <Link to={`/events/${t.event?.id}`} className="hover:underline">
                    {t.event?.title ?? "Event"}
                  </Link>
                </CardTitle>
                {t.event?.start_at && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {new Date(t.event.start_at).toLocaleString()}
                  </div>
                )}
                {t.event?.location && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4" />
                    {t.event.location}
                  </div>
                )}
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-3">
                <div className="bg-white p-3 rounded-md">
                  {t.code && <QRCodeSVG value={t.code} size={140} />}
                </div>
                <code className="text-base font-mono tracking-widest">{t.code}</code>
                {t.checked_in ? (
                  <Badge>Checked in</Badge>
                ) : (
                  <Badge variant="outline">Not checked in</Badge>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => handleAddToCalendar(t)}
                  disabled={!t.event?.start_at}
                >
                  <CalendarPlus className="h-4 w-4 mr-2" />
                  Add to calendar
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyTickets;
