import Image from "next/image";
import type { Subject } from "@ninjademy/types";
import type { Belt } from "@/lib/belts";
import { readableTextOn } from "@/lib/belts";
import { SUBJECT_CONFIG } from "@/lib/subject-config";

export interface CertificateProps {
  id: string;
  studentName: string;
  subject: Subject;
  belt: Belt;
  dateEarned: string;
}

export function Certificate({ id, studentName, subject, belt, dateEarned }: CertificateProps) {
  const config = SUBJECT_CONFIG[subject];
  const { Icon } = config;
  const formattedDate = new Date(dateEarned + "T00:00:00").toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div
      id={`certificate-${id}`}
      className="certificate-surface"
      style={{
        position: "relative",
        width: "100%",
        maxWidth: 880,
        aspectRatio: "11 / 8.5",
        background: "var(--color-kid-surface)",
        border: "1px solid var(--kid-border-strong)",
        borderRadius: 12,
        boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
        padding: 48,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        textAlign: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 12,
          border: `2px solid color-mix(in srgb, ${belt.hex} 45%, transparent)`,
          borderRadius: 8,
          pointerEvents: "none",
        }}
      />

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Image src="/brand/mochi-logo.svg" alt="" width={24} height={24} />
        <span
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 13,
            letterSpacing: "0.12em",
            color: "var(--color-kid-text-tertiary)",
          }}
        >
          NINJADEMY
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <h1
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 34,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            color: "var(--color-kid-text)",
            margin: 0,
          }}
        >
          Certificate of Completion
        </h1>

        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontSize: 12,
            textTransform: "uppercase",
            letterSpacing: "0.1em",
            color: "var(--color-kid-text-tertiary)",
            margin: 0,
          }}
        >
          This certifies that
        </p>

        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontStyle: "italic",
            fontWeight: 700,
            fontSize: 40,
            lineHeight: 1.1,
            color: "var(--color-kid-text)",
            margin: 0,
          }}
        >
          {studentName}
        </p>

        <p
          style={{
            fontFamily: "var(--font-kid)",
            fontSize: 14,
            color: "var(--color-kid-text-secondary)",
            margin: 0,
          }}
        >
          has earned the rank of
        </p>

        <span
          className="certificate-belt-badge"
          style={{
            fontFamily: "var(--font-kid)",
            fontWeight: 800,
            fontSize: 18,
            padding: "8px 24px",
            borderRadius: "var(--kid-radius-pill)",
            background: belt.swatch ?? belt.hex,
            color: readableTextOn(belt.hex),
          }}
        >
          {belt.name}
        </span>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontFamily: "var(--font-kid)",
            fontSize: 15,
            fontWeight: 700,
          }}
        >
          <span>in</span>
          <span className={config.textColor} style={{ display: "inline-flex" }}>
            <Icon />
          </span>
          <span className={config.textColor}>{config.label}</span>
        </div>
      </div>

      <div
        style={{
          width: "100%",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <div style={{ textAlign: "left" }}>
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontSize: 14,
              color: "var(--color-kid-text)",
              margin: "0 0 4px",
              borderTop: "1px solid var(--kid-border-strong)",
              paddingTop: 4,
              minWidth: 160,
            }}
          >
            {formattedDate}
          </p>
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontSize: 10,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "var(--color-kid-text-tertiary)",
              margin: 0,
            }}
          >
            Date
          </p>
        </div>

        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              border: `2px solid ${belt.hex}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 4px",
            }}
          >
            <Image src="/brand/mochi-logo.svg" alt="" width={28} height={28} />
          </div>
          <p
            style={{
              fontFamily: "var(--font-kid)",
              fontSize: 10,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "var(--color-kid-text-tertiary)",
              margin: 0,
            }}
          >
            Ninjademy Dojo
          </p>
        </div>
      </div>
    </div>
  );
}
