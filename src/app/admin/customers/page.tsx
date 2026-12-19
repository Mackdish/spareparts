import { decideTradeAction, setRoleAction } from "@/app/admin/actions";
import { PageTitle, Panel, StatusPill } from "@/components/admin/ui";
import { listCustomers } from "@/lib/admin-data";
import { DEMO_MODE } from "@/lib/env";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Customers & trade" };

export default async function AdminCustomers() {
  const { profiles, applications } = await listCustomers();
  return (
    <>
      <PageTitle title="Customers & trade accounts" />
      <Panel title={`Trade applications (${applications.filter((a) => a.status === "pending").length} pending)`} className="mb-6">
        <div className="divide-y divide-line">
          {applications.map((a) => (
            <div key={a.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-bold">{a.business_name} <StatusPill status={a.status} /></p>
                <p className="text-muted">{a.contact_name} · {a.phone}{a.email && ` · ${a.email}`}</p>
                <p className="text-muted">{a.location} · {a.business_type} · {a.monthly_volume}{a.kra_pin && ` · KRA ${a.kra_pin}`}</p>
                {a.notes && <p className="mt-1">{a.notes}</p>}
                <p className="mt-1 text-xs text-muted">Applied {formatDate(a.created_at)}{!a.user_id && " · not linked to an account yet (matched by phone/email on approval)"}</p>
              </div>
              {a.status === "pending" && (
                <div className="flex gap-2">
                  <form action={decideTradeAction}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="decision" value="approve" /><button className="btn-primary btn-sm">Approve</button></form>
                  <form action={decideTradeAction}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="decision" value="reject" /><button className="btn-outline btn-sm">Reject</button></form>
                </div>
              )}
            </div>
          ))}
          {!applications.length && <p className="px-5 py-6 text-sm text-muted">No applications yet.</p>}
        </div>
      </Panel>
      <Panel title={`Customers (${profiles.length})`}>
        {DEMO_MODE ? <p className="px-5 py-6 text-sm text-muted">Customer accounts appear here once Supabase Auth is connected.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-5 py-3">Name</th><th className="px-5 py-3">Contact</th><th className="px-5 py-3">Joined</th><th className="px-5 py-3">Role</th></tr></thead>
              <tbody className="divide-y divide-line">
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 font-semibold">{p.full_name || "—"}{p.business_name && <span className="block text-xs font-normal text-muted">{p.business_name}</span>}</td>
                    <td className="px-5 py-3">{p.phone}<span className="block text-xs text-muted">{p.email}</span></td>
                    <td className="px-5 py-3 text-muted">{formatDate(p.created_at)}</td>
                    <td className="px-5 py-3">
                      <form action={setRoleAction} className="flex gap-2"><input type="hidden" name="id" value={p.id} />
                        <select name="role" defaultValue={p.role} className="field h-9 w-32 text-sm"><option value="customer">Customer</option><option value="trade">Trade</option><option value="admin">Admin</option></select>
                        <button className="btn-outline btn-sm h-9">Save</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
