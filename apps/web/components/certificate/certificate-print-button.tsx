"use client";

interface CertificatePrintButtonProps {
  certificateId: string;
}

export function CertificatePrintButton({ certificateId }: CertificatePrintButtonProps) {
  function handlePrint() {
    document
      .querySelectorAll('[data-certificate-print-target="true"]')
      .forEach((el) => el.removeAttribute("data-certificate-print-target"));

    document
      .getElementById(`certificate-${certificateId}`)
      ?.setAttribute("data-certificate-print-target", "true");

    window.print();
  }

  return (
    <button
      type="button"
      onClick={handlePrint}
      className="self-start px-5 py-2.5 rounded-full bg-brand-400 text-neutral-950 text-sm font-bold hover:bg-brand-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      Print
    </button>
  );
}
