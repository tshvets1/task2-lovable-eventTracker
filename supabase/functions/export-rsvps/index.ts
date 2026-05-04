// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const csvEscape = (v: unknown): string => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const eventId = url.searchParams.get("event_id");
    if (!eventId) {
      return new Response(JSON.stringify({ error: "event_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const admin = createClient(supabaseUrl, serviceKey);

    // Look up event + verify the caller is a host of its host_id
    const { data: event, error: evErr } = await admin
      .from("events")
      .select("id, title, host_id")
      .eq("id", eventId)
      .maybeSingle();
    if (evErr || !event) {
      return new Response(JSON.stringify({ error: "Event not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: membership } = await admin
      .from("host_members")
      .select("role")
      .eq("host_id", event.host_id)
      .eq("user_id", userId)
      .eq("role", "host")
      .maybeSingle();
    if (!membership) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch RSVPs
    const { data: rsvps } = await admin
      .from("rsvps")
      .select("id, status, user_id, created_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: true });

    const rsvpIds = (rsvps ?? []).map((r) => r.id);
    const userIds = Array.from(new Set((rsvps ?? []).map((r) => r.user_id).filter(Boolean))) as string[];

    // Tickets
    const { data: tickets } = rsvpIds.length
      ? await admin.from("tickets").select("rsvp_id, checked_in_at").in("rsvp_id", rsvpIds)
      : { data: [] as any[] };
    const ticketByRsvp = new Map<string, any>();
    for (const t of tickets ?? []) ticketByRsvp.set(t.rsvp_id, t);

    // Users — auth admin
    const userMap = new Map<string, { email: string; name: string }>();
    await Promise.all(
      userIds.map(async (uid) => {
        const { data } = await admin.auth.admin.getUserById(uid);
        const u = data?.user;
        if (u) {
          const meta = (u.user_metadata ?? {}) as Record<string, any>;
          const ident = (u.identities ?? [])
            .map((i: any) => i.identity_data ?? {})
            .find((d: any) => d.full_name || d.name) ?? {};
          const email = u.email ?? "";
          const name =
            meta.full_name ||
            meta.name ||
            meta.display_name ||
            meta.first_name ||
            ident.full_name ||
            ident.name ||
            (email ? email.split("@")[0] : "");
          userMap.set(uid, { email, name });
        }
      })
    );

    const header = ["name", "email", "rsvp_status", "check_in_time"];
    const rows = [header.join(",")];
    for (const r of rsvps ?? []) {
      const u = r.user_id ? userMap.get(r.user_id) : undefined;
      const t = ticketByRsvp.get(r.id);
      rows.push(
        [
          csvEscape(u?.name ?? ""),
          csvEscape(u?.email ?? ""),
          csvEscape(r.status ?? ""),
          csvEscape(t?.checked_in_at ?? ""),
        ].join(",")
      );
    }
    // BOM for Excel UTF-8 compatibility
    const csv = "\uFEFF" + rows.join("\r\n") + "\r\n";

    const safeTitle = (event.title || "event").replace(/[^a-z0-9-_]+/gi, "_").slice(0, 40);
    return new Response(csv, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeTitle}_rsvps.csv"`,
      },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
