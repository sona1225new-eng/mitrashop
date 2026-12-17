import { redirect } from "next/navigation";
import { AdminSection } from "../../../../../src/AdminWorkspace.jsx";

const settingsTabs = new Set(["general", "recaptcha", "integrations", "seo", "emails", "notifications", "backup", "clear-data"]);

export default async function AdminSettingsTabPage({ params }) {
  const { tab } = await params;
  if (!settingsTabs.has(tab)) redirect("/admin/settings/general");
  return <AdminSection section="settings" tab={tab} />;
}
