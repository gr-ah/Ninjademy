import { getProfile } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Certificate } from "@/components/certificate/certificate";
import { CertificatePrintButton } from "@/components/certificate/certificate-print-button";
import { MOCK_CERTIFICATES } from "@/components/certificate/mock-certificates";

export default async function AdminCertificatesPage() {
  const profile = await getProfile();
  if (!profile) redirect("/");
  if (profile.role !== "admin") redirect("/dashboard");

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-lg font-bold text-kid-text">Certificate samples — for review only</h1>

      {MOCK_CERTIFICATES.map((sample) => (
        <section key={sample.id} className="flex flex-col gap-3">
          <p className="text-xs uppercase tracking-widest text-kid-text-tertiary">
            {sample.studentName} · {sample.belt.name} · {sample.subject}
          </p>
          <Certificate {...sample} />
          <CertificatePrintButton certificateId={sample.id} />
        </section>
      ))}
    </div>
  );
}
