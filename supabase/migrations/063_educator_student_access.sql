-- Two-hop read policies (student -> class_students -> classes -> school_staff)
-- letting a school's staff see the progress data of students rostered in
-- their classes. Mirrors 009_parent_dashboard.sql's parent policies, one
-- join deeper. No UPDATE policy on users: student mutations (pause, roster
-- removal, password reset) go through createAdminClient(), same as the
-- parent flow's pauseChild/removeChild — an authenticated UPDATE policy
-- isn't load-bearing for the app and is deliberately omitted to keep the
-- writable surface minimal, matching 048's column-allowlist philosophy.

CREATE POLICY "users: staff can read students" ON public.users
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      JOIN public.school_staff ss ON ss.school_id = c.school_id
      WHERE cs.student_id = users.id AND ss.user_id = auth.uid()
    )
  );

CREATE POLICY "subject_levels: staff can read students" ON public.subject_levels
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      JOIN public.school_staff ss ON ss.school_id = c.school_id
      WHERE cs.student_id = subject_levels.user_id AND ss.user_id = auth.uid()
    )
  );

CREATE POLICY "game_sessions: staff can read students" ON public.game_sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      JOIN public.school_staff ss ON ss.school_id = c.school_id
      WHERE cs.student_id = game_sessions.user_id AND ss.user_id = auth.uid()
    )
  );
