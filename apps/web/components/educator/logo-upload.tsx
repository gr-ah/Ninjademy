"use client";

import { useState, useRef } from "react";
import { uploadSchoolLogo } from "@/app/(app)/educator/actions";

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIZE = 2 * 1024 * 1024;

export function LogoUpload({ schoolId, currentLogoUrl }: { schoolId: string; currentLogoUrl: string | null }) {
  const [preview, setPreview] = useState<string | null>(currentLogoUrl);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Logo must be a PNG, JPEG, or WEBP image");
      return;
    }
    if (file.size > MAX_SIZE) {
      setError("Logo must be under 2MB");
      return;
    }
    setUploading(true);
    const formData = new FormData();
    formData.set("logo", file);
    const result = await uploadSchoolLogo(schoolId, formData);
    setUploading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.url) setPreview(result.url);
  }

  return (
    <div className="flex items-center gap-4">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- external Storage URL, not a static asset
        <img
          src={preview}
          alt="School logo"
          className="w-14 h-14 rounded-xl object-cover"
          style={{ border: "1px solid var(--kid-border)" }}
        />
      ) : (
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center text-[10px] text-kid-text-tertiary text-center"
          style={{ border: "1px dashed var(--kid-border)" }}
        >
          No logo
        </div>
      )}
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="self-start px-3 py-1.5 rounded-full bg-kid-surface-sunken text-xs text-kid-text-tertiary hover:text-kid-text transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          {uploading ? "Uploading…" : "Upload logo"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleChange}
          className="hidden"
        />
        {error && <p className="text-xs text-error">{error}</p>}
      </div>
    </div>
  );
}
