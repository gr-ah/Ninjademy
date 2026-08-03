import { supabase } from "@/lib/supabase";

export type SchoolRow = {
  id: string;
  name: string;
  disabled_at: string | null;
};

export type ClassRow = {
  id: string;
  name: string;
  student_count: number;
};

export type RosterStudentRow = {
  id: string;
  name: string;
  username: string;
  paused: boolean;
};

// school_staff.user_id is a primary key — an educator belongs to at most one school.
export async function getStaffSchool(userId: string): Promise<SchoolRow | null> {
  const { data } = await supabase
    .from("school_staff")
    .select("schools(id, name, disabled_at)")
    .eq("user_id", userId)
    .single();
  return (data as { schools: SchoolRow | null } | null)?.schools ?? null;
}

export async function getClassesForSchool(schoolId: string): Promise<ClassRow[]> {
  const { data } = await supabase
    .from("classes")
    .select("id, name, class_students(count)")
    .eq("school_id", schoolId)
    .order("created_at", { ascending: true });
  return ((data ?? []) as unknown as { id: string; name: string; class_students: { count: number }[] }[]).map(
    (c) => ({
      id: c.id,
      name: c.name,
      student_count: c.class_students[0]?.count ?? 0,
    })
  );
}

export async function getRosterForClass(classId: string): Promise<RosterStudentRow[]> {
  const { data } = await supabase
    .from("class_students")
    .select("student:student_id(id, name, username, paused)")
    .eq("class_id", classId)
    .order("added_at", { ascending: true });
  return ((data ?? []) as unknown as {
    student: { id: string; name: string | null; username: string | null; paused: boolean | null } | null;
  }[])
    .filter((row): row is { student: NonNullable<(typeof row)["student"]> } => row.student !== null)
    .map((row) => ({
      id: row.student.id,
      name: row.student.name ?? "",
      username: row.student.username ?? "",
      paused: row.student.paused ?? false,
    }));
}
