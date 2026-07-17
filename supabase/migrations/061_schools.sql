-- Schools: the tenant root for the educator dashboard. An educator account
-- belongs to at most one school — school_staff.user_id is the primary key,
-- enforcing that — but a school can have many educator staff (co-teachers).
CREATE TABLE public.schools (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  logo_url     TEXT,
  accent_color TEXT,
  -- Audit reference only, not a functional dependency — a school and its
  -- other staff must be able to outlive the account that created it (e.g.
  -- an admin deleting a departed educator), so this is nullable + SET NULL
  -- rather than RESTRICT.
  created_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per educator user. staff_role gates branding/staff-management
-- (owner) vs. day-to-day class/roster management (teacher).
CREATE TABLE public.school_staff (
  user_id    UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  school_id  UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  staff_role TEXT NOT NULL CHECK (staff_role IN ('owner', 'teacher')),
  invited_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.school_staff(school_id);

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_staff ENABLE ROW LEVEL SECURITY;

-- Staff can read their own school.
CREATE POLICY "schools: staff can read" ON public.schools
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = id AND ss.user_id = auth.uid())
  );

-- Any signed-in user can create a school for themselves — mirrors
-- upgradeToParent's self-serve role change. The paired school_staff owner
-- row is inserted separately via the service-role client in the same server
-- action (createSchoolAndUpgrade): granting access to a second table
-- atomically alongside a role flip isn't a safe "own row" RLS insert.
CREATE POLICY "schools: creator can insert" ON public.schools
  FOR INSERT WITH CHECK (created_by = auth.uid());

-- Only the school's owner can update branding.
CREATE POLICY "schools: owner can update" ON public.schools
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = id AND ss.user_id = auth.uid() AND ss.staff_role = 'owner')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.school_staff ss WHERE ss.school_id = id AND ss.user_id = auth.uid() AND ss.staff_role = 'owner')
  );

-- Staff can read their own membership row and their co-staff's rows.
CREATE POLICY "school_staff: read own school" ON public.school_staff
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.school_staff ss2 WHERE ss2.school_id = school_id AND ss2.user_id = auth.uid())
  );

GRANT SELECT, INSERT ON public.schools TO authenticated;
GRANT UPDATE (name, logo_url, accent_color) ON public.schools TO authenticated;
GRANT ALL ON public.schools TO service_role;

GRANT SELECT ON public.school_staff TO authenticated;
-- Inserting/updating/removing staff membership (invite accept, role change,
-- removal) always has cross-user side effects on someone else's access —
-- same service-role-only posture as pending_child_signup/parental_consent.
GRANT ALL ON public.school_staff TO service_role;
