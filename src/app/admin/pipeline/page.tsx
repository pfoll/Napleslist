import { redirect } from "next/navigation";

export default function AdminPipelineRedirectPage() {
  redirect("/admin/vendors");
}