
import InventoryDashboard from "@/components/inventory-dashboard";

export default function InventoryPage() {
  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Inventory Management</h1>
      <InventoryDashboard />
    </div>
  );
}
