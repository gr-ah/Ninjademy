import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase";
import { redirect } from "next/navigation";

export default async function PlayLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const { data } = await supabase
    .from("users")
    .select("paused")
    .eq("id", user.id)
    .single();

  if (data?.paused) redirect("/dashboard");

  return <>{children}</>;
}
