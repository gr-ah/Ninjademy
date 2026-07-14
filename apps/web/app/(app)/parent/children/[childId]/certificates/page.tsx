import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";
import { verifyChildOwnership } from "@/lib/queries/users";
import { getCertificatesForChild } from "@/lib/queries/certificates";
import { Certificate } from "@/components/certificate/certificate";
import { CertificatePrintButton } from "@/components/certificate/certificate-print-button";

export default async function ChildCertificatesPage({
  params,
}: {
  params: Promise<{ childId: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/");

  const { childId } = await params;
  const supabase = await createClient();

  const owned = await verifyChildOwnership(supabase, childId, user.id);
  if (!owned) redirect("/parent/dashboard");

  type ChildRow = { name: string | null };
  const { data: child } = (await supabase
    .from("users")
    .select("name")
    .eq("id", childId)
    .single()) as { data: ChildRow | null };
  if (!child) redirect("/parent/dashboard");

  const certificates = await getCertificatesForChild(supabase, childId, child.name ?? "");

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-lg font-semibold text-kid-text">{child.name}&apos;s Certificates</h1>

      {certificates.length === 0 ? (
        <p className="text-sm text-kid-text-secondary">
          No belts earned yet — certificates appear here as they level up.
        </p>
      ) : (
        certificates.map((cert) => (
          <section key={cert.id} className="flex flex-col gap-3">
            <Certificate {...cert} />
            <CertificatePrintButton certificateId={cert.id} />
          </section>
        ))
      )}
    </div>
  );
}
