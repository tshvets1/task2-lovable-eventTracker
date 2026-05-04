import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Flag } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const ReportEventButton = ({ eventId }: { eventId: string }) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  const submit = async () => {
    const reason = prompt("Reason for reporting this event?");
    if (!reason) return;
    setBusy(true);
    const { error } = await supabase.from("reports").insert({
      type: "event",
      target_id: eventId,
      reporter_id: user.id,
      reason,
    });
    setBusy(false);
    if (error) toast({ title: "Report failed", description: error.message, variant: "destructive" });
    else toast({ title: "Reported", description: "Thanks — we'll review it." });
  };

  return (
    <Button variant="ghost" size="sm" onClick={submit} disabled={busy}>
      <Flag className="h-4 w-4 mr-1" /> Report
    </Button>
  );
};

export default ReportEventButton;
