import { Download, FileSpreadsheet } from "lucide-react";
import { ImportForm } from "@/components/admin/import-form";
import { PageTitle, Panel } from "@/components/admin/ui";
import { CSV_COLUMNS } from "@/lib/csv";

export const metadata = { title: "Import / export" };

const HELP: Record<string, string> = {
  part_number: "Required. Unique – existing products with the same part number are updated.",
  name: "Required.", price: "Required. Retail price in Ksh.", trade_price: "Optional trade price.", grade: "genuine, oem or budget.",
  brand: "Brand name – created if new.", category: "Category slug or name, e.g. brakes.", oem_numbers: "Separate with |",
  fitment: "Chassis codes separated with |, e.g. NZE141|NZE161", images: "Image URLs separated with |", specs: "Key=value pairs separated with |",
  universal: "true / false", is_active: "true / false (default true)",
};

export default function AdminImport() {
  return (
    <>
      <PageTitle title="Import / export products" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Export">
          <div className="space-y-3 p-5 text-sm">
            <p className="text-muted">Download the full catalogue as CSV – edit prices and stock in Excel or Google Sheets, then import it back.</p>
            <div className="flex flex-wrap gap-2">
              <a href="/api/admin/export" className="btn-dark btn-sm"><Download className="size-4" /> Export all products</a>
              <a href="/api/admin/export?template=1" className="btn-outline btn-sm"><FileSpreadsheet className="size-4" /> Download template</a>
            </div>
          </div>
        </Panel>
        <Panel title="Import"><div className="p-5"><ImportForm /></div></Panel>
      </div>
      <Panel title="CSV columns" className="mt-6">
        <table className="w-full text-sm"><tbody className="divide-y divide-line">
          {CSV_COLUMNS.map((c) => <tr key={c}><td className="w-48 px-5 py-2 font-mono text-xs">{c}</td><td className="px-5 py-2 text-muted">{HELP[c] ?? ""}</td></tr>)}
        </tbody></table>
      </Panel>
    </>
  );
}
