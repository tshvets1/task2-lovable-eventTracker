import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";

const eventSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(150),
    description: z.string().trim().max(2000).optional().or(z.literal("")),
    start_at: z.string().min(1, "Start date/time is required"),
    end_at: z.string().min(1, "End date/time is required"),
    location: z.string().trim().min(1, "Location is required").max(200),
    capacity: z
      .string()
      .optional()
      .refine((v) => !v || /^\d+$/.test(v), "Capacity must be a number"),
    cover_image: z
      .string()
      .trim()
      .max(500)
      .optional()
      .refine((v) => !v || /^https?:\/\//i.test(v), "Cover image must be a URL"),
  })
  .refine((d) => new Date(d.end_at) > new Date(d.start_at), {
    message: "End must be after start",
    path: ["end_at"],
  });

const CreateEvent = () => {
  const { user, loading: authLoading } = useAuth();
  const { role, hostId, loading: profileLoading } = useProfile();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    start_at: "",
    end_at: "",
    location: "",
    capacity: "",
    cover_image: "",
  });
  const [visibility, setVisibility] = useState<"public" | "unlisted">("public");
  const [pricing] = useState<"free">("free");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Create event — Gather";
  }, []);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!profileLoading && user && role && role !== "host") {
      toast.error("Only hosts can create events.");
      navigate("/");
    }
  }, [profileLoading, role, user, navigate]);

  const update = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = eventSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    if (!hostId) {
      toast.error("Your host profile is missing.");
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from("events")
      .insert({
        host_id: hostId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        start_at: new Date(parsed.data.start_at).toISOString(),
        end_at: new Date(parsed.data.end_at).toISOString(),
        location: parsed.data.location,
        capacity: parsed.data.capacity ? parseInt(parsed.data.capacity, 10) : null,
        cover_image: parsed.data.cover_image || null,
        is_public: visibility === "public",
        status: "published",
      })
      .select()
      .single();
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Event created!");
    navigate(`/events/${data.id}`);
  };

  if (authLoading || profileLoading) {
    return <div className="container py-12 text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="container py-10 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Create a new event</CardTitle>
          <CardDescription>Publish an event for your community.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={form.title} onChange={update("title")} required maxLength={150} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" value={form.description} onChange={update("description")} rows={4} maxLength={2000} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_at">Start</Label>
                <Input id="start_at" type="datetime-local" value={form.start_at} onChange={update("start_at")} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_at">End</Label>
                <Input id="end_at" type="datetime-local" value={form.end_at} onChange={update("end_at")} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={form.location} onChange={update("location")} required maxLength={200} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity (optional)</Label>
                <Input id="capacity" type="number" min={1} value={form.capacity} onChange={update("capacity")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cover_image">Cover image URL (optional)</Label>
                <Input id="cover_image" type="url" value={form.cover_image} onChange={update("cover_image")} placeholder="https://…" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Visibility</Label>
              <RadioGroup
                value={visibility}
                onValueChange={(v) => setVisibility(v as "public" | "unlisted")}
                className="grid grid-cols-2 gap-2"
              >
                <Label htmlFor="vis-public" className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer hover:bg-accent">
                  <RadioGroupItem id="vis-public" value="public" />
                  <span>Public — listed on Home</span>
                </Label>
                <Label htmlFor="vis-unlisted" className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer hover:bg-accent">
                  <RadioGroupItem id="vis-unlisted" value="unlisted" />
                  <span>Unlisted — direct link only</span>
                </Label>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label>Pricing</Label>
              <TooltipProvider>
                <RadioGroup value={pricing} className="grid grid-cols-2 gap-2">
                  <Label htmlFor="price-free" className="flex items-center gap-2 rounded-md border border-input p-3 cursor-pointer hover:bg-accent">
                    <RadioGroupItem id="price-free" value="free" />
                    <span>Free</span>
                  </Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Label
                        htmlFor="price-paid"
                        className="flex items-center gap-2 rounded-md border border-input p-3 opacity-60 cursor-not-allowed"
                      >
                        <RadioGroupItem id="price-paid" value="paid" disabled />
                        <span>Paid</span>
                      </Label>
                    </TooltipTrigger>
                    <TooltipContent>Paid events coming soon</TooltipContent>
                  </Tooltip>
                </RadioGroup>
              </TooltipProvider>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Creating…" : "Create event"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default CreateEvent;
