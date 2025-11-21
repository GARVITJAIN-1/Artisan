'use client';

import { useState, useEffect } from 'react';
import { db } from '@/firebase/firestore';
import { collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Image from 'next/image';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

import AddProductForm from './add-product-form';
import SellProductForm from './sell-product-form';
import AddMaterialForm from './add-material-form';
import UseMaterialForm from './use-material-form';
import IncreaseQuantityForm from './increase-quantity-form';
import IncreaseMaterialQuantityForm from './increase-material-quantity-form';
import AccountsTab from './accounts-tab';

interface Product {
  id: string;
  name: string;
  quantity: number;
  inProgress: number;
  costToMake: number;
  imageBase64: string;
}

interface Material {
  id: string;
  name: string;
  quantity: number;
}

export default function InventoryDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isSellProductOpen, setIsSellProductOpen] = useState(false);
  const [isAddMaterialOpen, setIsAddMaterialOpen] = useState(false);
  const [isUseMaterialOpen, setIsUseMaterialOpen] = useState(false);
  const [isIncreaseQuantityOpen, setIsIncreaseQuantityOpen] = useState(false);
  const [isIncreaseMaterialQuantityOpen, setIsIncreaseMaterialQuantityOpen] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);

  const fetchProducts = async () => {
    const snap = await getDocs(collection(db, 'products'));
    setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
  };

  const fetchMaterials = async () => {
    const snap = await getDocs(collection(db, 'materials'));
    setMaterials(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Material)));
  };

  useEffect(() => {
    (async () => {
      try {
        await fetchProducts();
        await fetchMaterials();
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleDeleteProduct = async (id: string) => {
    await deleteDoc(doc(db, 'products', id));
    fetchProducts();
  };

  const handleProductAdded = () => {
    setIsAddProductOpen(false);
    fetchProducts();
  };

  const handleProductSold = () => {
    setIsSellProductOpen(false);
    fetchProducts();
  };

  const handleQuantityIncreased = () => {
    setIsIncreaseQuantityOpen(false);
    fetchProducts();
  };

  const handleMaterialAdded = () => {
    setIsAddMaterialOpen(false);
    fetchMaterials();
  };

  const handleMaterialUsed = () => {
    setIsUseMaterialOpen(false);
    fetchMaterials();
  };

  const handleMaterialQuantityIncreased = () => {
    setIsIncreaseMaterialQuantityOpen(false);
    fetchMaterials();
  };

  const handleDeleteMaterial = async (materialId: string) => {
    try {
      await deleteDoc(doc(db, "materials", materialId));
      await fetchMaterials();
    } catch (error) {
      console.error("Error deleting material:", error);
    }
  };
  

  if (loading) return <div>Loading...</div>;

  return (
    <Tabs defaultValue="products" className="w-full">
      <TabsList className="grid grid-cols-3 w-full">
        <TabsTrigger value="products">Products</TabsTrigger>
        <TabsTrigger value="materials">Raw Materials</TabsTrigger>
        <TabsTrigger value="accounts">Accounts</TabsTrigger>
      </TabsList>

      {/* PRODUCTS TAB */}
      <TabsContent value="products">
        <div className="border p-4 rounded-lg">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Products</h2>

            <Dialog open={isAddProductOpen} onOpenChange={setIsAddProductOpen}>
              <DialogTrigger asChild><Button>Add Product</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Product</DialogTitle></DialogHeader>
                <AddProductForm onProductAdded={handleProductAdded} />
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {products.map(product => (
              <Card key={product.id} className="rounded-xl overflow-hidden shadow hover:shadow-md transition">
                <div className="relative h-44 w-full">
                  <Image src={product.imageBase64} alt={product.name} fill className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute bottom-2 right-2 bg-white text-black px-3 py-1 rounded-full text-xs font-semibold shadow">
                    Cost: {product.costToMake} Rs.
                  </div>
                </div>

                <CardHeader className="pb-2">
                  <CardTitle>{product.name}</CardTitle>
                </CardHeader>

                <CardContent>
                  <div className="flex justify-between items-center">
                    <p>Stock</p>
                    <span className={`px-2 py-1 rounded text-xs ${
                      product.quantity === 0 ? "bg-red-200 text-red-700" :
                      product.quantity < 10 ? "bg-yellow-200 text-yellow-700" :
                      "bg-green-200 text-green-700"
                    }`}>
                      {product.quantity} left
                    </span>
                  </div>
                </CardContent>

                <CardFooter className="grid grid-cols-3 gap-2">
                  <Button
                    variant="destructive"
                    onClick={() => handleDeleteProduct(product.id)}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedProduct(product);
                      setIsIncreaseQuantityOpen(true);
                    }}
                  >
                    Add Stock
                  </Button>
                  <Button
                    onClick={() => {
                      setSelectedProduct(product);
                      setIsSellProductOpen(true);
                    }}
                  >
                    Sell
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>

          {/* Sell Product Dialog */}
          <Dialog open={isSellProductOpen} onOpenChange={setIsSellProductOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Sell {selectedProduct?.name}</DialogTitle>
              </DialogHeader>

              {selectedProduct && (
                <SellProductForm
                  productId={selectedProduct.id}
                  productName={selectedProduct.name}
                  currentQuantity={selectedProduct.quantity}
                  onProductSold={handleProductSold}
                />
              )}
            </DialogContent>
          </Dialog>

          {/* Increase Quantity Dialog */}
          <Dialog open={isIncreaseQuantityOpen} onOpenChange={setIsIncreaseQuantityOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Stock to {selectedProduct?.name}</DialogTitle>
              </DialogHeader>

              {selectedProduct && (
                <IncreaseQuantityForm
                  productId={selectedProduct.id}
                  onQuantityIncreased={handleQuantityIncreased}
                />
              )}
            </DialogContent>
          </Dialog>
        </div>
      </TabsContent>

      {/* MATERIALS TAB */}
      <TabsContent value="materials">
        <div className="border p-4 rounded-lg">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold">Raw Materials</h2>

            <Dialog open={isAddMaterialOpen} onOpenChange={setIsAddMaterialOpen}>
              <DialogTrigger asChild>
                <Button>Add Material</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Raw Material</DialogTitle>
                </DialogHeader>
                <AddMaterialForm onMaterialAdded={handleMaterialAdded} />
              </DialogContent>
            </Dialog>
          </div>

          {/* Material List */}
          <ul className="space-y-3">
            {materials.map((material) => (
              <li
                key={material.id}
                className="p-4 border rounded-lg flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-lg">{material.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Quantity: {material.quantity}
                  </p>
                </div>

                {/* Buttons */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedMaterial(material);
                      setIsIncreaseMaterialQuantityOpen(true);
                    }}
                  >
                    Add Stock
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedMaterial(material);
                      setIsUseMaterialOpen(true);
                    }}
                  >
                    Use
                  </Button>

                  <Button
                    variant="destructive"
                    onClick={() => handleDeleteMaterial(material.id)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          {/* Use Material Dialog */}
          <Dialog open={isUseMaterialOpen} onOpenChange={setIsUseMaterialOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Use {selectedMaterial?.name}</DialogTitle>
              </DialogHeader>

              {selectedMaterial && (
                <UseMaterialForm
                  materialId={selectedMaterial.id}
                  currentQuantity={selectedMaterial.quantity}
                  onMaterialUsed={handleMaterialUsed}
                />
              )}
            </DialogContent>
          </Dialog>

          {/* Increase Material Quantity Dialog */}
          <Dialog open={isIncreaseMaterialQuantityOpen} onOpenChange={setIsIncreaseMaterialQuantityOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Stock to {selectedMaterial?.name}</DialogTitle>
              </DialogHeader>

              {selectedMaterial && (
                <IncreaseMaterialQuantityForm
                  materialId={selectedMaterial.id}
                  onQuantityIncreased={handleMaterialQuantityIncreased}
                />
              )}
            </DialogContent>
          </Dialog>
        </div>
      </TabsContent>

      {/* ACCOUNTS TAB */}
      <TabsContent value="accounts">
        <AccountsTab />
      </TabsContent>

    </Tabs>
  );
}
