import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, MapPin } from "lucide-react";

interface Event {
  id: string;
  title: string;
  description: string | null;
  start_at: string | null;
  location: string | null;
  cover_image: string | null;
}

const Index = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from("events")
      .select("id, title, description, start_at, end_at, location, cover_image")
      .eq("is_public", true)
      .eq("hidden", false)
      .or(`end_at.gte.${nowIso},and(end_at.is.null,start_at.gte.${nowIso})`)
      .order("start_at", { ascending: true });
    // Unlisted events (is_public=false) are intentionally excluded; accessible only via direct link.
    if (!error && data) setEvents(data as Event[]);
    setLoading(false);
  };

  useEffect(() => {
    document.title = "Gather — Community Events";
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  return (
    <div>
      <section className="bg-hero text-primary-foreground">
        <div className="container py-16 md:py-24">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 max-w-2xl">
            Find your next community event
          </h1>
          <p className="text-lg opacity-90 max-w-xl">
            Browse upcoming gatherings and join the ones that spark your interest.
          </p>
        </div>
      </section>

      <section className="container py-12">
        <h2 className="text-2xl font-semibold mb-6">Upcoming events</h2>
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <p className="text-muted-foreground">No public events yet. Check back soon.</p>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <Link key={event.id} to={`/events/${event.id}`}>
                <Card className="h-full hover:shadow-card transition-shadow cursor-pointer overflow-hidden">
                  {event.cover_image && (
                    <div className="aspect-video bg-muted overflow-hidden">
                      <img
                        src={event.cover_image}
                        alt={event.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="line-clamp-2">{event.title}</CardTitle>
                    {event.description && (
                      <CardDescription className="line-clamp-2">
                        {event.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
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
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Index;
