import { redirect } from "next/navigation";
import AuthForms from "@/components/AuthForms";
import { currentMember } from "@/lib/auth";

export default async function Page() {
  if (await currentMember()) redirect("/subir");
  return <AuthForms />;
}
