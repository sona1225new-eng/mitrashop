import "../../../admin.css";
import { AdminFrame } from "../../../src/AdminWorkspace.jsx";

export const metadata = { robots: { index: false, follow: false } };

export default function AdminPanelLayout({ children }) {
  return <AdminFrame>{children}</AdminFrame>;
}
