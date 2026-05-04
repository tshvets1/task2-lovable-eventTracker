import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { EyeOff, Check } from "lucide-react";

interface ReportRow {
  id: string;
  type: string | null;
  target_id: string | null;
  reason: string | null;
  status: string;
  created_at: string | null;
}

const ReviewQueue = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = "Review queue — Gather";
  }, []);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("reports")
      .select("id, type, target_id, reason, status, created_at")
      .order("created_at", { ascending: false });
    setReports((data ?? []) as ReportRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const hide = async (r: ReportRow) => {
    if (!r.target_id || !r.type) return;
    const table = r.type === "event" ? "events" : "gallery";
    const { error } = await supabase.from(table).update({ hidden: true }).eq("id", r.target_id);
    if (error) return toast({ title: "Failed", description: error.message, variant: "destructive" });
    await supabase.from("reports").update({ status: "actioned" }).eq("id", r.id);
    toast({ title: "Hidden from public" });
    load();
  };

  const dismiss = async (r: ReportRow) => {
    await supabase.from("reports").update({ status: "dismissed" }).eq("id", r.id);
    load();
  };

  if (authLoading || loading) {
    return <div className="container py-12 text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="container py-10 max-w-3xl">
      <h1 className="text-3xl font-bold mb-1">Review queue</h1>
      <p className="text-muted-foreground mb-6">Reports for events and photos you host.</p>

      {reports.length === 0 ? (
        <p className="text-muted-foreground">No reports to review.</p>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-base capitalize">{r.type} report</CardTitle>
                  <Badge variant={r.status === "open" ? "default" : "secondary"}>{r.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm">{r.reason || <span className="text-muted-foreground">No reason given</span>}</p>
                {r.type === "event" && r.target_id && (
                  <Link to={`/events/${r.target_id}`} className="text-sm underline">View event</Link>
                )}
                {r.status === "open" && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" onClick={() => hide(r)}>
                      <EyeOff className="h-4 w-4 mr-1" /> Hide from public
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => dismiss(r)}>
                      <Check className="h-4 w-4 mr-1" /> Dismiss
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default ReviewQueue;
