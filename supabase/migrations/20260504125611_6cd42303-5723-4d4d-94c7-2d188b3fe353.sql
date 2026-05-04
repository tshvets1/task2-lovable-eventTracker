-- Role enum
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('host', 'attendee');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  role public.app_role NOT NULL DEFAULT 'attendee',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles viewable by authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Hosts table policies (table already exists, no RLS policies present)
ALTER TABLE public.hosts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Hosts viewable by everyone"
  ON public.hosts FOR SELECT
  USING (true);

CREATE POLICY "Authenticated can create hosts"
  ON public.hosts FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- host_members policies so the new host can be linked
ALTER TABLE public.host_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own host memberships"
  ON public.host_members FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own host membership"
  ON public.host_members FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
