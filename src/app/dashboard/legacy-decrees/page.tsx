import { redirect } from "next/navigation";

// The BP3M review page became part of Arsip Lama.
export default function LegacyDecreesPage() {
  redirect("/dashboard/arsip-lama");
}
