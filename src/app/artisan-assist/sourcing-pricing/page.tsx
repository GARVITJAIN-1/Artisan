"use client";

import { useState, useTransition, useEffect } from "react";
import type { Place } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, MapPin, Search, Store, BadgeIndianRupee } from "lucide-react";
import { getPriceSuggestionAction, findPlacesAction } from "@/lib/actions";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/context/language-context";

// Default values
const defaultProductToSell = "handmade ceramic mugs";
const defaultMaterialToBuy = "pottery clay";

// Logo note
const DEFAULT_LOGO_PATH = "/mnt/data/c918caa3-e790-4f7c-b362-649d54f23baf.png";

// -----------------------------------------
// 🚀 Demo JSON data to show immediately
// -----------------------------------------
const DEMO_PLACES: Place[] = [
  {
    name: "Good Earth",
    address:
      "C-88, Prithviraj Rd, C Scheme, Ashok Nagar, Jaipur, Rajasthan 302001",
  },
  {
    name: "Anokhi Cafe & Store",
    address:
      "C-11, 2nd Floor, KK Square, Prithviraj Rd, C Scheme, Ashok Nagar, Jaipur, Rajasthan 302001",
  },
  {
    name: "Fabindia",
    address: "8, Sardar Patel Rd, Civil Lines, Jaipur, Rajasthan 302001",
  },
  {
    name: "Hot Pink",
    address:
      "170, Civil Lines, Behind Rajmahal Palace, Jaipur, Rajasthan 302006",
  },
  {
    name: "Neerja International Inc.",
    address:
      "B-2, Prithviraj Rd, C Scheme, Ashok Nagar, Jaipur, Rajasthan 302001",
  },
  {
    name: "Rajasthan Handicrafts Emporium",
    address: "C-2, Ashok Marg, C Scheme, Ashok Nagar, Jaipur, Rajasthan 302001",
  },
  {
    name: "Kripal Kumbh",
    address: "P-1, Bhawani Singh Rd, Rambagh, Jaipur, Rajasthan 302015",
  },
];

// ----------------------------------------------------

export default function SourcingPricingPage() {
  const { t, language } = useLanguage();
  const { toast } = useToast();

  const [isFindingPlaces, startFindingPlaces] = useTransition();
  const [isSuggestingPrice, startSuggestingPrice] = useTransition();

  const [sourcingMode, setSourcingMode] = useState<"sell" | "buy">("sell");
  const [city, setCity] = useState<string>("Jaipur");
  const [productToSell, setProductToSell] =
    useState<string>(defaultProductToSell);
  const [materialToBuy, setMaterialToBuy] =
    useState<string>(defaultMaterialToBuy);
  const [currency, setCurrency] = useState<string>("INR");

  const [places, setPlaces] = useState<Place[]>(DEMO_PLACES);
  const [priceSuggestion, setPriceSuggestion] = useState<any>(null);

  const [searchPerformed, setSearchPerformed] = useState(false);

  const languageLabelMap: Record<string, string> = {
    en: "English",
    hi: "Hindi",
    kn: "Kannada",
  };
  const languageLabel = languageLabelMap[language] || language;

  // -----------------------------------------
  // 🚀 Handle Find (fresh fetch every time)
  // -----------------------------------------
  const handleFindPlaces = async () => {
    const query = sourcingMode === "sell" ? productToSell : materialToBuy;

    if (!query || !city) {
      toast({
        variant: "destructive",
        title: t("sourcingPricingPage.errorInputMissing"),
        description: t("sourcingPricingPage.errorInputMissingDesc"),
      });
      return;
    }

    setSearchPerformed(true);

    // Clear table + price before search
    setPlaces([]);
    setPriceSuggestion(null);

    startFindingPlaces(async () => {
      // If selling → get price suggestion
      if (sourcingMode === "sell") {
        startSuggestingPrice(async () => {
          const priceResult = await getPriceSuggestionAction({
            product: productToSell,
            currency,
            language,
            languageLabel,
            logoUrl: DEFAULT_LOGO_PATH,
          });

          if ((priceResult as any).error) {
            toast({
              variant: "destructive",
              title: t("sourcingPricingPage.errorPricing"),
              description: (priceResult as any).error,
            });
          } else if ((priceResult as any).suggestion) {
            setPriceSuggestion((priceResult as any).suggestion);
          }
        });
      }

      const placesResult = await findPlacesAction({
        query,
        city,
        mode: sourcingMode,
        language,
        languageLabel,
        logoUrl: DEFAULT_LOGO_PATH,
      });

      if ((placesResult as any).error) {
        toast({
          variant: "destructive",
          title: t("sourcingPricingPage.errorFindingPlaces"),
          description: (placesResult as any).error,
        });
      } else if ((placesResult as any).places) {
        setPlaces((placesResult as any).places);
      }
    });
  };

  // -----------------------------------------
  // Empty/Loading Table UI
  // -----------------------------------------
  const TablePlaceholder = () => (
    <TableRow>
      <TableCell colSpan={3} className="h-[400px]">
        <div className="flex flex-col items-center justify-center h-full gap-2 text-stone-500">
          {isFindingPlaces ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-amber-600" />
              <p className="font-medium text-stone-600">
                {t("sourcingPricingPage.searchingPlaces", city )}
              </p>
            </>
          ) : (
            <>
              <Store className="h-12 w-12" />
              <p className="font-medium">
                {t("sourcingPricingPage.noPlacesFound")}
              </p>
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );

  return (
    <div className="flex-grow p-4 md:p-8 bg-gradient-to-b from-[#FBF9F6] to-amber-50">
      <Card className="flex-grow flex flex-col bg-white/70 backdrop-blur-lg border border-stone-200/80 shadow-lg">
        <CardHeader>
          <CardTitle className="text-stone-900">
            {t("sourcingPricingPage.title")}
          </CardTitle>
          <CardDescription className="text-stone-600">
            {t("sourcingPricingPage.description")}
          </CardDescription>
        </CardHeader>

        <CardContent className="grid gap-6 flex-grow">
          {/* Controls */}
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="grid gap-1.5">
                <Label className="text-stone-700">
                  {t("sourcingPricingPage.iWantTo")}
                </Label>

                <RadioGroup
                  defaultValue="sell"
                  value={sourcingMode}
                  onValueChange={(value) =>
                    setSourcingMode(value as "sell" | "buy")
                  }
                  className="flex items-center"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="sell" id="r1" />
                    <Label htmlFor="r1">
                      {t("sourcingPricingPage.sellProducts")}
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="buy" id="r2" />
                    <Label htmlFor="r2">
                      {t("sourcingPricingPage.buyMaterials")}
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="grid w-full max-w-xs gap-1.5">
                <Label>{t("sourcingPricingPage.inCity")}</Label>
                <Input
                  placeholder="e.g. Jaipur"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>

            {/* Product/Material */}
            <div className="flex flex-wrap items-end gap-3">
              {sourcingMode === "sell" ? (
                <>
                  <div className="grid w-full flex-1 gap-1.5">
                    <Label>{t("sourcingPricingPage.productToSell")}</Label>
                    <Input
                      value={productToSell}
                      onChange={(e) => setProductToSell(e.target.value)}
                    />
                  </div>

                  <div className="grid items-center gap-1.5">
                    <Label>{t("sourcingPricingPage.currency")}</Label>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger className="w-[100px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INR">INR</SelectItem>
                        <SelectItem value="USD">USD</SelectItem>
                        <SelectItem value="EUR">EUR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </>
              ) : (
                <div className="grid w-full flex-1 gap-1.5">
                  <Label>{t("sourcingPricingPage.rawMaterialToBuy")}</Label>
                  <Input
                    value={materialToBuy}
                    onChange={(e) => setMaterialToBuy(e.target.value)}
                  />
                </div>
              )}

              <Button
                onClick={handleFindPlaces}
                className="bg-gradient-to-r from-amber-500 to-rose-600 text-white"
              >
                {isFindingPlaces ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-2 h-4 w-4" />
                )}
                {t("sourcingPricingPage.find")}
              </Button>
            </div>
          </div>

          <Separator className="my-4" />

          {/* Price Suggestion */}
          {priceSuggestion && sourcingMode === "sell" && (
            <Card className="bg-amber-50 border border-amber-200">
              <CardHeader>
                <CardTitle className="text-amber-700">
                  {t("sourcingPricingPage.suggestedSellingPrice")}
                </CardTitle>
                <CardDescription className="text-amber-900/80">
                  {priceSuggestion.justification}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-amber-800 flex items-center">
                  <BadgeIndianRupee className="mr-1" />{" "}
                  {priceSuggestion.priceRange}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Results Table */}
          <ScrollArea className="h-[450px] border rounded-md">
            <Table>
              <TableHeader className="bg-stone-50 sticky top-0">
                <TableRow>
                  <TableHead>{t("sourcingPricingPage.name")}</TableHead>
                  <TableHead>{t("sourcingPricingPage.address")}</TableHead>
                  <TableHead className="text-right">
                    {t("sourcingPricingPage.viewOnMap")}
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {places.length === 0 ? (
                  <TablePlaceholder />
                ) : (
                  places.map((place, idx) => (
                    <TableRow key={idx} className="hover:bg-amber-50">
                      <TableCell>{place.name}</TableCell>
                      <TableCell>{place.address}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="border-amber-500 text-amber-600"
                        >
                          <a
                            target="_blank"
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              place.address
                            )}`}
                          >
                            <MapPin className="mr-2 h-4 w-4" />
                            {t("sourcingPricingPage.map")}
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
