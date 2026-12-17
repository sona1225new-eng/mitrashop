import { Suspense } from "react";
import { AdminSection } from "../../../../src/AdminWorkspace.jsx";

export default function AdminHelpPage() {
  return (
    <Suspense fallback={<div className="admin-loading">Loading help guide…</div>}>
      <AdminSection section="help" />
    </Suspense>
  );
}
