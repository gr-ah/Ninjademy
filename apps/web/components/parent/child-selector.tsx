"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { ChildProfile } from "@ninjademy/types";

interface Props {
  children: ChildProfile[];
  selectedChildId: string;
}

export function ChildSelector({ children, selectedChildId }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const select = (id: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("childId", id);
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex gap-2 flex-wrap">
      {children.map((child) => (
        <button
          key={child.id}
          onClick={() => select(child.id)}
          className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
            child.id === selectedChildId
              ? "bg-brand-400 text-neutral-950"
              : "border border-neutral-700 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200"
          }`}
        >
          {child.name}
          {child.paused && (
            <span className="ml-1.5 text-xs opacity-70">paused</span>
          )}
        </button>
      ))}
    </div>
  );
}
