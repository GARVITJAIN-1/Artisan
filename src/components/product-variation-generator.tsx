"use client";

import { useState, useTransition } from "react";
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
import { Loader2, Palette, Wand2, RefreshCw } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * ProductVariationGenerator (Canvas-based variations)
 *
 * Replaces placeholder-based variations with actual transformations applied to the uploaded image.
 *
 * Default demo source: developer-provided file path (will be transformed to a URL by the environment)
 * /mnt/data/411a9c07-1e28-4d8b-8841-a0dd17c86d41.png
 */

// ---------- config ----------
const DEMO_LOCAL_PATH = "/mnt/data/411a9c07-1e28-4d8b-8841-a0dd17c86d41.png"; // provided by dev environment

const colors = ["Red", "Blue", "Green", "Yellow", "Purple", "Orange", "Black", "White"];
const styles = ["Original", "Modern", "Traditional", "Abstract", "Minimalist", "Watercolor", "Sketch", "Pop Art", "3D Render"];

// map names → representative hex
const colorHex: Record<string, string> = {
  red: "ff4d4f",
  blue: "1890ff",
  green: "52c41a",
  yellow: "fadb14",
  purple: "722ed1",
  orange: "fa8c16",
  black: "000000",
  white: "ffffff",
};

function sanitizeHex(input: string | undefined, fallback = "cccccc") {
  if (!input) return fallback;
  const trimmed = input.trim();
  const named = trimmed.toLowerCase();
  if (colorHex[named]) return colorHex[named];
  const maybe = trimmed.replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(maybe)) return maybe.toLowerCase();
  if (/^[0-9a-fA-F]{3}$/.test(maybe)) return maybe.split("").map(c => c + c).join("").toLowerCase();
  return fallback;
}

// Inline SVG fallback (data url)
function svgPlaceholder(text = "Image unavailable", w = 600, h = 400) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'><rect width='100%' height='100%' fill='#f0f0f0'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-family='Arial, sans-serif' font-size='20' fill='#333'>${text}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// ---------- Canvas effect helpers ----------

// Draw image to canvas with max dimension
function drawImageToCanvas(img: HTMLImageElement, maxDim = 1024) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  let w = iw;
  let h = ih;
  if (Math.max(iw, ih) > maxDim) {
    const scale = maxDim / Math.max(iw, ih);
    w = Math.round(iw * scale);
    h = Math.round(ih * scale);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

// Tint overlay
function applyTint(canvas: HTMLCanvasElement, hex = "#ff4d4f", opacity = 0.45) {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0);
  ctx.fillStyle = hex;
  ctx.globalAlpha = opacity;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.globalAlpha = 1;
  return out;
}

// Grayscale
function applyGrayscale(canvas: HTMLCanvasElement) {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const v = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

// Sepia
function applySepia(canvas: HTMLCanvasElement) {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    d[i] = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b);
    d[i + 1] = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b);
    d[i + 2] = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b);
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

// Blur via ctx.filter (modern browsers)
function applyBlur(canvas: HTMLCanvasElement, radius = 4) {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext("2d")!;
  // @ts-ignore
  if (ctx.filter !== undefined) {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(canvas, 0, 0);
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    ctx.filter = "none";
    return out;
  } else {
    // fallback: return original
    ctx.drawImage(canvas, 0, 0);
    return out;
  }
}

// Sketch (simple edge detection)
function applySketch(canvas: HTMLCanvasElement) {
  const w = canvas.width, h = canvas.height;
  const srcCtx = canvas.getContext("2d")!;
  const src = srcCtx.getImageData(0, 0, w, h);
  const dstCanvas = document.createElement("canvas");
  dstCanvas.width = w; dstCanvas.height = h;
  const dstCtx = dstCanvas.getContext("2d")!;
  const dst = dstCtx.createImageData(w, h);

  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, p = 0; i < src.data.length; i += 4, p++) {
    const r = src.data[i], g = src.data[i + 1], b = src.data[i + 2];
    gray[p] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }

  const kernel = [0, -1, 0, -1, 4, -1, 0, -1, 0];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let sum = 0;
      let k = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const sx = x + kx;
          const sy = y + ky;
          sum += gray[sy * w + sx] * kernel[k++];
        }
      }
      const val = Math.min(255, Math.max(0, Math.abs(sum)));
      const idx = (y * w + x) * 4;
      dst.data[idx] = dst.data[idx + 1] = dst.data[idx + 2] = 255 - val;
      dst.data[idx + 3] = 255;
    }
  }

  dstCtx.putImageData(dst, 0, 0);
  return dstCanvas;
}

// Convert canvas to data URL
function canvasToDataUrl(canvas: HTMLCanvasElement, type = "image/png") {
  return canvas.toDataURL(type);
}

// ---------- Component ----------
export function ProductVariationGenerator() {
  const { toast } = useToast();
  const [isGenerating, startGenerating] = useTransition();

  // Start with demo path (env will convert the provided local path to a URL).
  const [uploadedImage, setUploadedImage] = useState<string | null>(DEMO_LOCAL_PATH);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [customColor, setCustomColor] = useState<string>("");
  const [selectedStyle, setSelectedStyle] = useState<string>("Original");
  const [generatedVariations, setGeneratedVariations] = useState<string[]>([]);

  // File input handler — replace preview with user-uploaded file data URL
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
        setGeneratedVariations([]);
      };
      reader.readAsDataURL(event.target.files[0]);
    }
  };

  // Central generate: create real transformed images from the uploadedImage
  const handleGenerateVariations = () => {
    if (!uploadedImage) {
      toast({
        variant: "destructive",
        title: "No Image Uploaded",
        description: "Please upload an image of your product first.",
      });
      return;
    }

    startGenerating(async () => {
      try {
        // small delay for UX
        await new Promise((r) => setTimeout(r, 300));

        // load image element (works for data URLs and for environment-provided DEMO_LOCAL_PATH)
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.crossOrigin = "anonymous"; // try to allow canvas ops for cross-origin images (if env serves CORS)
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error("Failed to load image"));
          i.src = uploadedImage!;
        });

        // base canvas
        const base = drawImageToCanvas(img, 1200);

        const variants: string[] = [];

        // 1) Original (resized) - data url
        variants.push(canvasToDataUrl(base));

        // 2) Color-based variant (tint)
        const finalColorInput = selectedColor === "Other" ? customColor : selectedColor;
        const bgHex = sanitizeHex(finalColorInput || undefined, "f0f0f0");
        const tintHex = `#${bgHex}`;
        const tintedCanvas = applyTint(base, tintHex, 0.45);
        variants.push(canvasToDataUrl(tintedCanvas));

        // 3) Style-based variant
        // Map selectedStyle to filter:
        // - Watercolor / Pop Art / 3D Render -> lightweight effects
        // - Sketch -> sketch
        // - Minimalist -> grayscale
        // - Traditional -> sepia
        let styleCanvas: HTMLCanvasElement;
        const styleKey = (selectedStyle || "Original").toLowerCase();

        if (styleKey.includes("sketch")) {
          styleCanvas = applySketch(base);
        } else if (styleKey.includes("watercolor") || styleKey.includes("pop art") || styleKey.includes("3d") || styleKey.includes("abstract")) {
          // mild blur + tint
          const mild = applyBlur(base, 3);
          styleCanvas = applyTint(mild, "#ffffff", 0.15);
        } else if (styleKey.includes("minimalist") || styleKey === "original") {
          styleCanvas = applyGrayscale(base);
        } else if (styleKey.includes("traditional") || styleKey.includes("modern")) {
          styleCanvas = applySepia(base);
        } else {
          // default: grayscale
          styleCanvas = applyGrayscale(base);
        }
        variants.push(canvasToDataUrl(styleCanvas));

        // 4) Combined variant: tinted + style overlay for more variety
        const combined = applyTint(styleCanvas, tintHex, 0.25);
        variants.push(canvasToDataUrl(combined));

        // 5) Another stylistic variant (blurred)
        const blurCanvas = applyBlur(base, 6);
        variants.push(canvasToDataUrl(blurCanvas));

        setGeneratedVariations(variants);
      } catch (err: any) {
        console.error("generation error", err);
        toast({
          variant: "destructive",
          title: "Generation failed",
          description: err?.message || "Could not generate variations",
        });
      }
    });
  };

  // image fallback
  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const t = e.currentTarget;
    if (!t.dataset.fallback) {
      t.dataset.fallback = "1";
      t.src = svgPlaceholder(`${t.alt || "Image"} failed to load`, 600, 400);
    }
  };

  return (
    <Card className="bg-white/70 backdrop-blur-lg border border-stone-200/80 shadow-lg transition-all duration-300 hover:border-amber-300/80">
      <CardHeader>
        <CardTitle>Product Variation Generator</CardTitle>
        <CardDescription>Create variations of your product by changing colors and styles.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <div className="grid w-full items-center gap-1.5">
          <Label htmlFor="product-image">Upload Product Image</Label>
          <Input
            id="product-image"
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="bg-white/50 border-stone-300 focus:border-amber-500 focus:ring-amber-500"
          />
        </div>

        {uploadedImage && (
          <div className="relative w-full h-64 bg-stone-100 overflow-hidden rounded-lg flex items-center justify-center">
            <img
              src={uploadedImage}
              alt="Uploaded Product"
              className="max-w-full max-h-full object-contain"
              onError={handleImgError}
            />
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>
              <Palette className="inline-block mr-2 h-4 w-4" />
              Color
            </Label>
            <div className="flex flex-wrap gap-2">
              {colors.map((color) => (
                <Button
                  key={color}
                  variant={selectedColor === color ? "default" : "outline"}
                  onClick={() => {
                    setSelectedColor(color);
                    setCustomColor("");
                  }}
                >
                  {color}
                </Button>
              ))}
              <Button
                variant={selectedColor === "Other" ? "default" : "outline"}
                onClick={() => setSelectedColor("Other")}
              >
                Other
              </Button>
            </div>
            {selectedColor === "Other" && (
              <Input
                placeholder="Enter a color (hex like #ff0000 or name)"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className="mt-2 bg-white/50 border-stone-300 focus:border-amber-500 focus:ring-amber-500"
              />
            )}
          </div>

          <div className="grid gap-2">
            <Label>
              <Wand2 className="inline-block mr-2 h-4 w-4" />
              Style
            </Label>
            <Select value={selectedStyle} onValueChange={setSelectedStyle}>
              <SelectTrigger className="bg-white/50 border-stone-300 focus:border-amber-500 focus:ring-amber-500">
                <SelectValue placeholder="Select a style" />
              </SelectTrigger>
              <SelectContent>
                {styles.map((style) => (
                  <SelectItem key={style} value={style}>
                    {style}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button onClick={handleGenerateVariations} disabled={isGenerating || !uploadedImage}>
          {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Generate Variations
        </Button>

        {generatedVariations.length > 0 && (
          <div>
            <h3 className="text-xl font-bold text-stone-900 mb-4">Generated Variations</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {generatedVariations.map((src, idx) => (
                <div key={idx} className="relative w-full h-48 bg-stone-100 overflow-hidden rounded-lg flex items-center justify-center">
                  <img
                    src={src}
                    alt={`Variation ${idx + 1}`}
                    className="max-w-full max-h-full object-contain"
                    onError={handleImgError}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
