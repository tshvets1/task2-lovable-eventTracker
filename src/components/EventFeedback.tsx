import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  eventId: string;
  attended: boolean;
  hasEnded: boolean;
}

const EventFeedback = ({ eventId, attended, hasEnded }: Props) => {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [existing, setExisting] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("feedback")
      .select("id")
      .eq("event_id", eventId)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setExisting(!!data));
  }, [eventId, user]);

  if (!hasEnded || !attended || !user) return null;

  const submit = async () => {
    if (rating < 1) {
      toast({ title: "Pick a rating", variant: "destructive" });
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("feedback").insert({
      event_id: eventId,
      user_id: user.id,
      rating,
      comment: comment.trim() || null,
    });
    setLoading(false);
    if (error) {
      toast({ title: "Could not submit", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Thanks for the feedback!" });
      setExisting(true);
    }
  };

  if (existing) {
    return (
      <div className="rounded-lg border bg-card p-4 mb-6">
        <p className="text-sm text-muted-foreground">Thanks — your feedback was submitted.</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 mb-6 space-y-3">
      <h3 className="font-semibold">How was the event?</h3>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`Rate ${n}`}>
            <Star
              className={`h-6 w-6 ${n <= rating ? "fill-primary text-primary" : "text-muted-foreground"}`}
            />
          </button>
        ))}
      </div>
      <Textarea
        placeholder="Optional comment…"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
      />
      <Button onClick={submit} disabled={loading}>Submit feedback</Button>
    </div>
  );
};

export default EventFeedback;
