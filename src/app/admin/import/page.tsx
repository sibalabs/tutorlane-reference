import { requireStaff } from "@/lib/viewer";
import { ImportForm } from "./import-form";

export default async function ImportPage() {
  await requireStaff("center_admin");
  return (
    <>
      <h1>Import students</h1>
      <p className="muted">
        A CSV with the columns First Name, Last Name, Grade and (optional) Parent Email. Every row is checked
        before anything is saved. Students who already exist are skipped, so you can safely import the same file twice.
      </p>
      <ImportForm />
    </>
  );
}
