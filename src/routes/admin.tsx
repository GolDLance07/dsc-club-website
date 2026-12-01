import { createFileRoute } from "@tanstack/react-router";
import { AdminPanel } from "@/components/pages/AdminPanel";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Portal — DSC Club VITB" },
      {
        name: "description",
        content: "Administrative management portal for Data Science Club VIT Bhopal.",
      },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <main className="relative">
        <AdminPanel />
      </main>
    </div>
  );
}

export default AdminRoute;
