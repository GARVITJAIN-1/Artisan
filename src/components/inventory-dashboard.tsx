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
import { submitDirectSellProduct } from './sell-product-form';
import { submitDirectIncreaseProduct } from './increase-quantity-form';
import { submitDirectIncreaseMaterial } from './increase-material-quantity-form';
import { submitDirectUseMaterial } from './use-material-form';
import AccountsTab from './accounts-tab';
import { VoiceCommandButton } from './voice-command-button'; // Import the new component
import { useToast } from '@/hooks/use-toast';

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

  const [voiceStatus, setVoiceStatus] = useState<null | "listening" | "analyzing" | "error" | "success">(null);

  const { toast } = useToast();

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
  
  const handleVoiceCommand = async (rawCommand: string) => {
    try {
      setVoiceStatus("analyzing");
  
      const command = rawCommand.trim().toLowerCase();
      console.log("Voice command:", command);
  
      // --- Helpers ---
      const extractFirstNumber = (text: string): number | null => {
        const m = text.match(/(\d+(\.\d+)?)/);
        return m ? Math.floor(Number(m[1])) : null;
      };
  
      const extractPrice = (text: string): number | null => {
        const m = text.match(/(?:for|at|rs|rupees|₹)?\s*(\d+(\.\d+)?)(?:\s*(?:rs|rupees|₹))?/);
        if (!m) return null;
        const allNums = [...text.matchAll(/(\d+(\.\d+)?)/g)].map(x => x[0]);
        if (allNums.length === 0) return null;
        const nums = allNums.map(n => Number(n));
        return Math.floor(Math.max(...nums));
      };
  
      const normalize = (s: string) => s.replace(/[^a-z0-9\s]/g, '').trim();
  
      const findBestProduct = (text: string) => {
        const t = normalize(text);
        let best: Product | null = null;
        let bestScore = 0;
        for (const p of products) {
          const name = normalize(p.name);
          if (t.includes(name)) return p;
          const tokens = name.split(/\s+/);
          let score = 0;
          for (const tok of tokens) if (t.includes(tok)) score += tok.length;
          if (name.startsWith(t) || t.startsWith(name)) score += 5;
          if (score > bestScore) { bestScore = score; best = p; }
        }
        return bestScore > 0 ? best : null;
      };
  
      const findBestMaterial = (text: string) => {
        const t = normalize(text);
        let best: Material | null = null;
        let bestScore = 0;
        for (const m of materials) {
          const name = normalize(m.name);
          if (t.includes(name)) return m;
          const tokens = name.split(/\s+/);
          let score = 0;
          for (const tok of tokens) if (t.includes(tok)) score += tok.length;
          if (name.startsWith(t) || t.startsWith(name)) score += 5;
          if (score > bestScore) { bestScore = score; best = m; }
        }
        return bestScore > 0 ? best : null;
      };
  
      // --- Parsing ---
      const qty = extractFirstNumber(command);
      const price = extractPrice(command);
  
      const isSell = /\bsell\b/.test(command);
      const isIncrease = /\b(increase|add|restock|receive|stock up|add stock)\b/.test(command);
      const isUse = /\b(use|consume|spent|deduct)\b/.test(command);
  
      const product = findBestProduct(command);
      const material = findBestMaterial(command);
  
      // -------------------------
      //       SELL PRODUCT
      // -------------------------
      if (isSell) {
        if (!product) {
          setVoiceStatus("error");
          toast({
            title: "Product Not Found",
            description: "I could not find that product.",
            variant: "destructive",
          });
          return;
        }
  
        if (qty && price) {
          await submitDirectSellProduct(product.id, product.name, qty, price);
          await fetchProducts();
  
          setVoiceStatus("success");
          toast({
            title: "Sale Recorded",
            description: `Sold ${qty} × ${product.name} @ Rs.${price}.`,
          });
          return;
        }
  
        setSelectedProduct(product);
        setIsSellProductOpen(true);
  
        setVoiceStatus("success");
        toast({
          title: "Sell Product",
          description: `Fill in details for ${product.name}.`,
        });
        return;
      }
  
      // -------------------------
      //  INCREASE PRODUCT / MATERIAL
      // -------------------------
      if (isIncrease) {
  
        if (product) {
          if (qty) {
            await submitDirectIncreaseProduct(product.id, qty);
            await fetchProducts();
            setVoiceStatus("success");
            toast({
              title: "Stock Added",
              description: `${qty} units added to ${product.name}.`,
            });
            return;
          }
  
          setSelectedProduct(product);
          setIsIncreaseQuantityOpen(true);
  
          setVoiceStatus("success");
          toast({
            title: "Add Stock",
            description: `Enter quantity to add for ${product.name}.`,
          });
          return;
        }
  
        if (material) {
          if (qty) {
            await submitDirectIncreaseMaterial(material.id, qty);
            await fetchMaterials();
  
            setVoiceStatus("success");
            toast({
              title: "Material Increased",
              description: `${qty} units added to ${material.name}.`,
            });
            return;
          }
  
          setSelectedMaterial(material);
          setIsIncreaseMaterialQuantityOpen(true);
  
          setVoiceStatus("success");
          toast({
            title: "Add Material Stock",
            description: `Enter quantity to add.`,
          });
          return;
        }
  
        setVoiceStatus("error");
        toast({
          title: "Not Found",
          description: "I couldn't identify the product/material.",
          variant: "destructive",
        });
        return;
      }
  
      // -------------------------
      //       USE MATERIAL
      // -------------------------
      if (isUse) {
        if (!material) {
          setVoiceStatus("error");
          toast({
            title: "Material Not Found",
            description: "I couldn't match your command to any material.",
            variant: "destructive",
          });
          return;
        }
  
        if (qty) {
          await submitDirectUseMaterial(material.id, qty);
          await fetchMaterials();
  
          setVoiceStatus("success");
          toast({
            title: "Material Used",
            description: `${qty} units of ${material.name} deducted.`,
          });
          return;
        }
  
        setSelectedMaterial(material);
        setIsUseMaterialOpen(true);
  
        setVoiceStatus("success");
        toast({
          title: "Use Material",
          description: `Enter quantity to use for ${material.name}.`,
        });
        return;
      }
  
      // -------------------------
      //   NO MATCH / CONFUSING COMMAND
      // -------------------------
      setVoiceStatus("error");
      toast({
        title: "Command Not Understood",
        description: "Try: 'sell 2 candles for 40' or 'increase wooden comb by 7'.",
        variant: "destructive",
      });
  
    } catch (err) {
      console.error("Voice handling error:", err);
  
      setVoiceStatus("error");
      toast({
        title: "Error",
        description: "Something went wrong while processing your command.",
        variant: "destructive",
      });
    } finally {
      setTimeout(() => setVoiceStatus(null), 1500);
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
            <div className='flex items-center'>
                <h2 className="text-xl font-bold">Products</h2>
                <VoiceCommandButton
                  onCommand={handleVoiceCommand}
                  onStart={() => setVoiceStatus("listening")}
                  onEnd={() => setVoiceStatus("analyzing")}
                />

            </div>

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
            <div className='flex items-center'>
                <h2 className="text-xl font-bold">Raw Materials</h2>
                <VoiceCommandButton
                  onCommand={handleVoiceCommand}
                  onStart={() => setVoiceStatus("listening")}
                  onEnd={() => setVoiceStatus("analyzing")}
                />

            </div>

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

      {voiceStatus && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50">
          <div className={`
            px-4 py-2 rounded-lg shadow text-white text-sm font-medium
            ${voiceStatus === "listening" ? "bg-blue-500" : ""}
            ${voiceStatus === "analyzing" ? "bg-purple-600" : ""}
            ${voiceStatus === "success" ? "bg-green-600" : ""}
            ${voiceStatus === "error" ? "bg-red-600" : ""}
          `}>
            {voiceStatus === "listening" && "🎤 Listening…"}
            {voiceStatus === "analyzing" && "🔍 Analyzing your command…"}
            {voiceStatus === "success" && "✅ Command completed!"}
            {voiceStatus === "error" && "❌ Could not understand command!"}
          </div>
        </div>
      )}


    </Tabs>
    
  );
}
