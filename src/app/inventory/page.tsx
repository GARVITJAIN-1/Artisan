// app/inventory/page.tsx  (server component)
import InventoryDashboard from "@/components/inventory-dashboard";

export default function InventoryPage() {
  return (
    <div className="container mx-auto p-4">
      <InventoryDashboard />
    </div>
  );
}
