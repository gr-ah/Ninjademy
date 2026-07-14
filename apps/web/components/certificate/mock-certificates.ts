import { BELTS, type Belt } from "@/lib/belts";
import type { Subject } from "@ninjademy/types";

function beltByName(name: string): Belt {
  return BELTS.find((b) => b.name === name)!;
}

export interface MockCertificate {
  id: string;
  studentName: string;
  subject: Subject;
  belt: Belt;
  dateEarned: string;
}

export const MOCK_CERTIFICATES: MockCertificate[] = [
  { id: "sample-1", studentName: "Ava Chen", subject: "math", belt: beltByName("Yellow Belt"), dateEarned: "2026-02-10" },
  { id: "sample-2", studentName: "Marcus Diallo", subject: "reading", belt: beltByName("Orange Belt"), dateEarned: "2026-03-22" },
  { id: "sample-3", studentName: "Priya Patel", subject: "science", belt: beltByName("Purple Belt"), dateEarned: "2026-05-01" },
  { id: "sample-4", studentName: "Jonah Reyes", subject: "coding", belt: beltByName("Brown Belt"), dateEarned: "2026-06-14" },
  { id: "sample-5", studentName: "Sofia Nguyen", subject: "writing", belt: beltByName("Black Belt"), dateEarned: "2026-07-01" },
];
