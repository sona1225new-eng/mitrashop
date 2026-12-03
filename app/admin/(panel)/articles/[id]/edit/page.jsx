import { AdminArticleEditor } from "../../../../../../src/AdminWorkspace.jsx";

export default async function EditAdminArticlePage({ params }) {
  const { id } = await params;
  return <AdminArticleEditor id={id} />;
}
