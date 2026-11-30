import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import Pagination from "@/components/pagination";
import TableBuilder from "../clubs/manage/[id]/tables/table-builder";

const pageSize = 24;

export default async function FormsDashboard({ searchParams }: { searchParams: Promise<{ page?: string; status?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=%2Fforms");
  const { page: requested, status } = await searchParams;
  const page = Math.min(10000, Math.max(1, Number.parseInt(requested ?? "1", 10) || 1));
  const db = await createServerClient();
  let query = db.from("club_custom_tables").select("id,club_id,name,description,archived", { count: "exact" });
  if (status === "archived" || status === "active") query = query.eq("archived", status === "archived");
  const { data, error, count } = await query.order("created_at", { ascending: false }).order("id").range((page - 1) * pageSize, page * pageSize - 1);
  return <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 text-ink">
    <header>
      <h1 className="text-4xl font-bold">Forms Dashboard</h1>
      <p className="mt-2 text-muted">Open forms you manage or collaborate on.</p>
      <Link href="/clubs/manage" className="mt-3 inline-block font-semibold text-powder">Create or manage a Club form</Link>
    </header>
    {["teacher", "advisor", "staff", "admin"].includes(user.role) && <details className="rounded-card border border-line bg-card p-5">
      <summary className="cursor-pointer font-bold">Create an independent form</summary>
      <TableBuilder clubId="independent" />
    </details>}
    <nav aria-label="Form status" className="flex flex-wrap gap-3">
      {[["", "All forms"], ["active", "Active"], ["archived", "Archived"]].map(([value, label]) => <Link key={label} aria-current={(status ?? "") === value ? "page" : undefined} className="rounded-full border border-line px-4 py-2" href={value ? `/forms?status=${value}` : "/forms"}>{label}</Link>)}
    </nav>
    {error ? <p role="alert">Forms could not load. Ask an administrator to apply the Forms Dashboard migration.</p> : data?.length ? <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map(form => <li key={form.id} className="rounded-card border border-line bg-card p-5">
        <Link className="break-words text-lg font-bold hover:underline" href={`/clubs/manage/${form.club_id ?? "independent"}/tables/${form.id}`}>{form.name}</Link>
        <p className="mt-1 text-sm text-muted">{form.club_id ? "Club form" : "Independent form"} · {form.archived ? "Archived" : "Active"}</p>
        {form.description && <p className="mt-2 line-clamp-3 break-words text-sm">{form.description}</p>}
      </li>)}
    </ul> : <p>No forms on this page.</p>}
    <Pagination basePath="/forms" page={page} total={count ?? 0} pageSize={pageSize} query={{ status: status ?? "" }} />
  </main>;
}
