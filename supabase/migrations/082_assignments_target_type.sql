-- Tracks which of the five target shapes (student/students/class/child/
-- allChildren) a generated assignment used — needed so the review UI can
-- say "Approve for Class" for a whole-class assignment instead of "Approve
-- for N student(s)", which reads oddly for a class with only 1-2 students
-- rostered. Nullable: existing rows created before this column predate the
-- concept and simply fall back to the count-based label.
ALTER TABLE public.assignments
  ADD COLUMN target_type TEXT CHECK (target_type IN ('student', 'students', 'class', 'child', 'allChildren'));
