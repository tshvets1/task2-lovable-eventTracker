import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Star } from "lucide-react";

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

interface Props {
  eventId: string;
  hasEnded: boolean;
}

const EventReviews = ({ eventId, hasEnded }: Props) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hasEnded) return;
    supabase
      .from("feedback")
      .select("id, rating, comment, created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setReviews((data ?? []) as Review[]);
        setLoading(false);
      });
  }, [eventId, hasEnded]);

  if (!hasEnded || loading || reviews.length === 0) return null;

  const avg =
    reviews.reduce((s, r) => s + (r.rating ?? 0), 0) / reviews.length;

  return (
    <section className="rounded-lg border bg-card p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold">Reviews</h3>
        <div className="flex items-center gap-1 text-sm">
          <Star className="h-4 w-4 fill-primary text-primary" />
          <span className="font-medium">{avg.toFixed(1)}</span>
          <span className="text-muted-foreground">({reviews.length})</span>
        </div>
      </div>
      <ul className="space-y-4">
        {reviews.map((r) => (
          <li key={r.id} className="border-t pt-3 first:border-t-0 first:pt-0">
            <div className="flex gap-1 mb-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  className={`h-4 w-4 ${
                    n <= r.rating
                      ? "fill-primary text-primary"
                      : "text-muted-foreground"
                  }`}
                />
              ))}
            </div>
            {r.comment && (
              <p className="text-sm text-foreground/90">{r.comment}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

export default EventReviews;
