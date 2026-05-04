import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { Upload, Check, EyeOff, Flag, Eye } from "lucide-react";

interface GalleryRow {
  id: string;
  image_url: string | null;
  approved: boolean | null;
  hidden: boolean;
  user_id: string | null;
}

interface Props {
  eventId: string;
  isHost: boolean;
  attended: boolean;
}

const EventGallery = ({ eventId, isHost, attended }: Props) => {
  const { user } = useAuth();
  const [items, setItems] = useState<GalleryRow[]>([]);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("gallery")
      .select("id, image_url, approved, hidden, user_id")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false });
    setItems((data ?? []) as GalleryRow[]);
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${eventId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("gallery").upload(path, file);
    if (upErr) {
      toast({ title: "Upload failed", description: upErr.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    const { data: pub } = supabase.storage.from("gallery").getPublicUrl(path);
    const { error } = await supabase.from("gallery").insert({
      event_id: eventId,
      user_id: user.id,
      image_url: pub.publicUrl,
      approved: false,
    });
    if (error) {
      toast({ title: "Could not save photo", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Photo submitted", description: "Awaiting host approval." });
      await load();
    }
    setUploading(false);
    e.target.value = "";
  };

  const moderate = async (id: string, patch: Partial<GalleryRow>) => {
    const { error } = await supabase.from("gallery").update(patch).eq("id", id);
    if (error) toast({ title: "Action failed", description: error.message, variant: "destructive" });
    else load();
  };

  const report = async (id: string) => {
    if (!user) return;
    const reason = prompt("Reason for reporting this photo?");
    if (!reason) return;
    const { error } = await supabase.from("reports").insert({
      type: "gallery",
      target_id: id,
      reporter_id: user.id,
      reason,
    });
    if (error) toast({ title: "Report failed", description: error.message, variant: "destructive" });
    else toast({ title: "Reported", description: "A host will review." });
  };

  const visibleItems = isHost ? items : items.filter((i) => i.approved && !i.hidden);

  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-semibold">Gallery</h2>
        {attended && user && (
          <label className="inline-flex">
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
            <span className="inline-flex items-center gap-2 text-sm rounded-md border px-3 py-1.5 cursor-pointer hover:bg-accent">
              <Upload className="h-4 w-4" />
              {uploading ? "Uploading…" : "Upload photo"}
            </span>
          </label>
        )}
      </div>
      {visibleItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">No photos yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {visibleItems.map((g) => (
            <div key={g.id} className="relative group rounded-md overflow-hidden border">
              {g.image_url && <img src={g.image_url} alt="Event photo" className="w-full h-40 object-cover" />}
              <div className="absolute top-1 left-1 flex gap-1">
                {!g.approved && <Badge variant="secondary">Pending</Badge>}
                {g.hidden && <Badge variant="destructive">Hidden</Badge>}
              </div>
              <div className="absolute bottom-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition">
                {isHost ? (
                  <>
                    {!g.approved && (
                      <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => moderate(g.id, { approved: true, hidden: false })}>
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => moderate(g.id, { hidden: !g.hidden })}>
                      {g.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </Button>
                  </>
                ) : (
                  user && g.user_id !== user.id && (
                    <Button size="icon" variant="secondary" className="h-7 w-7" onClick={() => report(g.id)}>
                      <Flag className="h-3.5 w-3.5" />
                    </Button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default EventGallery;
