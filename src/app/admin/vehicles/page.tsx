import { addVehicleAction, deleteVehicleAction } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { PageTitle, Panel } from "@/components/admin/ui";
import { getCatalog } from "@/lib/catalog";

export const metadata = { title: "Vehicles" };

export default async function AdminVehicles() {
  const c = await getCatalog();
  const count = (id: string) => c.products.filter((p) => p.fitment.includes(id)).length;
  return (
    <>
      <PageTitle title="Vehicles" sub="Make → model → year range → engine. These power the vehicle selector and product fitment." />
      <Panel title="Add vehicle" className="mb-6">
        <form action={addVehicleAction} className="grid grid-cols-1 gap-2 p-5 sm:grid-cols-3 lg:grid-cols-7">
          <input name="make" placeholder="Make (Toyota)" className="field h-10 text-sm" required />
          <input name="model" placeholder="Model (Axio)" className="field h-10 text-sm" required />
          <input name="year_from" type="number" placeholder="From (2006)" className="field h-10 text-sm" required />
          <input name="year_to" type="number" placeholder="To (2012)" className="field h-10 text-sm" required />
          <input name="engine" placeholder="Engine (1NZ-FE 1.5L)" className="field h-10 text-sm" required />
          <input name="chassis_code" placeholder="Chassis (NZE141)" className="field h-10 text-sm uppercase" required />
          <button className="btn-primary btn-sm h-10">Add</button>
        </form>
      </Panel>
      <div className="overflow-x-auto rounded-[12px] border border-line bg-elevated">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted"><tr><th className="px-4 py-3">Make</th><th className="px-4 py-3">Model</th><th className="px-4 py-3">Years</th><th className="px-4 py-3">Engine</th><th className="px-4 py-3">Chassis</th><th className="px-4 py-3">Parts</th><th /></tr></thead>
          <tbody className="divide-y divide-line">
            {c.vehicles.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-2.5">{v.make}</td><td className="px-4 py-2.5 font-semibold">{v.model}</td><td className="px-4 py-2.5">{v.year_from}–{v.year_to}</td><td className="px-4 py-2.5">{v.engine}</td><td className="px-4 py-2.5 font-mono">{v.chassis_code}</td><td className="px-4 py-2.5 text-muted">{count(v.id)}</td>
                <td className="px-4 py-2.5 text-right"><form action={deleteVehicleAction}><input type="hidden" name="id" value={v.id} /><ConfirmButton message="Delete this vehicle and its fitment links?" className="text-xs font-semibold text-muted hover:text-brand">Delete</ConfirmButton></form></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
