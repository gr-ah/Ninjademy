import { describe, it, expect, vi } from "vitest";
import { getCertificatesForChild, getAllCertificatesByStudent } from "@/lib/queries/certificates";
import { BELTS } from "@/lib/belts";

type Row = { id: string; subject: string; belt_index: number; achieved_at: string };

function makeSupabase(rows: Row[]) {
  const from = vi.fn((table: string) => {
    if (table === "belt_achievements") {
      return {
        select: () => ({
          eq: () => ({
            order: () => Promise.resolve({ data: rows }),
          }),
        }),
      };
    }
    throw new Error(`unexpected table ${table}`);
  });
  return { from } as unknown as Parameters<typeof getCertificatesForChild>[0];
}

describe("getCertificatesForChild", () => {
  it("maps belt_achievements rows to CertificateProps, resolving belt_index via BELTS", async () => {
    const supabase = makeSupabase([
      { id: "cert-1", subject: "math", belt_index: 1, achieved_at: "2026-03-22T10:00:00Z" },
    ]);
    const [cert] = await getCertificatesForChild(supabase, "child-1", "Ava Chen");
    expect(cert!.studentName).toBe("Ava Chen");
    expect(cert!.subject).toBe("math");
    expect(cert!.belt).toEqual(BELTS[1]);
    expect(cert!.dateEarned).toBe("2026-03-22");
  });

  it("returns an empty array when the child has no certificates yet", async () => {
    const supabase = makeSupabase([]);
    await expect(getCertificatesForChild(supabase, "child-1", "Ava Chen")).resolves.toEqual([]);
  });
});

describe("getAllCertificatesByStudent", () => {
  it("groups rows by user_id", async () => {
    const from = vi.fn((table: string) => {
      if (table === "belt_achievements") {
        return {
          select: () => ({
            in: () => ({
              order: () =>
                Promise.resolve({
                  data: [
                    { id: "cert-1", user_id: "s1", subject: "math", belt_index: 1, achieved_at: "2026-03-22T10:00:00Z" },
                    { id: "cert-2", user_id: "s1", subject: "reading", belt_index: 2, achieved_at: "2026-04-01T10:00:00Z" },
                    { id: "cert-3", user_id: "s2", subject: "science", belt_index: 3, achieved_at: "2026-05-01T10:00:00Z" },
                  ],
                }),
            }),
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    });
    const admin = { from } as unknown as Parameters<typeof getAllCertificatesByStudent>[0];
    const byStudent = await getAllCertificatesByStudent(admin, ["s1", "s2"]);
    expect(byStudent.get("s1")).toHaveLength(2);
    expect(byStudent.get("s2")).toHaveLength(1);
  });

  it("returns an empty map without querying when there are no student ids", async () => {
    const from = vi.fn();
    const admin = { from } as unknown as Parameters<typeof getAllCertificatesByStudent>[0];
    const byStudent = await getAllCertificatesByStudent(admin, []);
    expect(byStudent.size).toBe(0);
    expect(from).not.toHaveBeenCalled();
  });
});
