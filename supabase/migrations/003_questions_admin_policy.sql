-- Allow admin users to insert, update, and delete questions.
-- Service-role key already bypasses RLS for server-side admin scripts.
-- This policy covers admin dashboard clients using the publishable key.
create policy "questions: admin write" on public.questions
  for all using (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.users
      where id = auth.uid() and role = 'admin'
    )
  );
