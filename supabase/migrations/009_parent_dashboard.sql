-- Add parent-child relationship and pause flag to users table
ALTER TABLE public.users
  ADD COLUMN parent_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN paused BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX ON public.users(parent_id);

-- Parents can read their children's user rows
CREATE POLICY "users: parent can read children" ON public.users
  FOR SELECT USING (parent_id = auth.uid());

-- Parents can update children (pause/unpause)
CREATE POLICY "users: parent can update children" ON public.users
  FOR UPDATE USING (parent_id = auth.uid())
  WITH CHECK (parent_id = auth.uid());

-- Parents can insert a student row on behalf of a child
-- (trigger creates auth.users row first; this covers the public.users insert
--  done by the handle_new_user trigger — parent then UPDATEs parent_id via service role)
-- Note: child account creation uses service-role client; this policy is a safety net.
CREATE POLICY "users: parent can insert children" ON public.users
  FOR INSERT WITH CHECK (parent_id = auth.uid() AND role = 'student');

-- Parents can read their children's subject levels
CREATE POLICY "subject_levels: parent can read children" ON public.subject_levels
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

-- Parents can update children's subject levels (for progress reset)
CREATE POLICY "subject_levels: parent can reset children" ON public.subject_levels
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

-- Parents can read their children's game sessions
CREATE POLICY "game_sessions: parent can read children" ON public.game_sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = user_id AND u.parent_id = auth.uid()
    )
  );

-- Parents can read session_questions for their children's sessions
CREATE POLICY "session_questions: parent can read children" ON public.session_questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.game_sessions gs
      JOIN public.users u ON gs.user_id = u.id
      WHERE gs.id = session_id AND u.parent_id = auth.uid()
    )
  );
