"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CATEGORIES,
  SIZES_BY_CATEGORY,
  calculateDiscountPercent,
  type CategoryValue,
} from "@/lib/deals";
import { cn } from "@/lib/utils";

export function NewDealForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState<CategoryValue>("sneakers");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [originalPrice, setOriginalPrice] = useState("");
  const [promoPrice, setPromoPrice] = useState("");
  const [shopUrl, setShopUrl] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const availableSizes = SIZES_BY_CATEGORY[category];

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const origNum = Number(originalPrice.replace(",", "."));
  const promoNum = Number(promoPrice.replace(",", "."));
  const liveDiscount =
    Number.isFinite(origNum) &&
    Number.isFinite(promoNum) &&
    origNum > 0 &&
    promoNum > 0
      ? calculateDiscountPercent(Math.round(origNum * 100), Math.round(promoNum * 100))
      : 0;

  function handleCategoryChange(nextCategory: CategoryValue) {
    setCategory(nextCategory);
    const nextSizes = SIZES_BY_CATEGORY[nextCategory];
    setSelectedSizes(nextSizes.length === 1 ? [nextSizes[0]!] : []);
  }

  function toggleSize(size: string) {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((item) => item !== size) : [...prev, size]
    );
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    if (!file) {
      setImageFile(null);
      setPreviewUrl(null);
      return;
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearImage() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!imageFile) {
      setError("Ajoute une photo du produit.");
      return;
    }

    if (selectedSizes.length === 0) {
      setError("Sélectionne au moins une taille disponible.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("title", title);
      formData.set("brand", brand);
      formData.set("category", category);
      formData.set("language", language);
      for (const size of selectedSizes) {
        formData.append("sizes", size);
      }
      formData.set("originalPrice", originalPrice);
      formData.set("promoPrice", promoPrice);
      formData.set("shopUrl", shopUrl);
      if (promoCode.trim()) formData.set("promoCode", promoCode.trim());
      if (expiresAt) formData.set("expiresAt", expiresAt);
      formData.set("image", imageFile);

      const res = await fetch("/api/deals", { method: "POST", body: formData });
      const data = (await res.json()) as { id?: string; error?: string };

      if (!res.ok || !data.id) {
        setError(data.error ?? "Impossible de publier ce deal.");
        return;
      }

      router.push(`/deals/${data.id}`);
      router.refresh();
    } catch {
      setError("Erreur réseau. Réessaie dans un instant.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8"
    >
      {/* Zone photo avec aperçu */}
      <div className="lg:col-span-5">
        <div className="space-y-2">
          <span className="text-xs font-medium text-foreground">
            Photo du produit
          </span>

          {previewUrl ? (
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-border bg-surface-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Aperçu du produit"
                className="h-full w-full object-cover"
              />
              {liveDiscount > 0 && (
                <Badge variant="discount" className="absolute left-3 top-3">
                  -{liveDiscount}%
                </Badge>
              )}
              <button
                type="button"
                onClick={clearImage}
                aria-label="Retirer la photo"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-surface cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          ) : (
            <label className="flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-foreground/25 bg-surface p-6 text-center transition-colors hover:border-foreground/45 hover:bg-surface-muted/50">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-foreground">
                <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Importer une photo
                </p>
                <p className="text-xs text-muted">
                  JPG, PNG ou WebP · 5 Mo max · format vertical recommandé
                </p>
              </div>
              <input
                type="file"
                name="image"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          )}
        </div>
      </div>

      {/* Champs du deal */}
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 sm:p-8 lg:col-span-7">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="title" className="text-xs font-medium">
              Titre du deal
            </label>
            <Input
              id="title"
              required
              minLength={3}
              maxLength={120}
              placeholder="Ex. Mesh Runner Cream & Sage — Fin de saison"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="brand" className="text-xs font-medium">
              Marque
            </label>
            <Input
              id="brand"
              required
              maxLength={60}
              placeholder="Ex. Kova Studio"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium">Langue de l&apos;offre</span>
            <div className="flex gap-2">
              {(["fr", "en"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={cn(
                    "h-10 flex-1 rounded-xl border text-xs font-semibold uppercase transition-colors cursor-pointer",
                    language === lang
                      ? "border-foreground bg-foreground text-surface"
                      : "border-border bg-background text-muted hover:text-foreground"
                  )}
                >
                  {lang === "fr" ? "Français" : "English"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Catégorie */}
        <div className="space-y-2">
          <span className="text-xs font-medium">Catégorie</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => handleCategoryChange(item.value)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  category === item.value
                    ? "border-foreground bg-foreground text-surface"
                    : "border-border bg-background text-muted hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tailles dynamiques selon la catégorie */}
        <div className="space-y-2">
          <span className="text-xs font-medium">Tailles disponibles</span>
          <div className="flex flex-wrap gap-2">
            {availableSizes.map((size) => {
              const active = selectedSizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => toggleSize(size)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                    active
                      ? "border-foreground bg-foreground text-surface"
                      : "border-border bg-background text-muted hover:text-foreground"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        {/* Prix */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="originalPrice" className="text-xs font-medium">
              Prix initial (€)
            </label>
            <Input
              id="originalPrice"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              placeholder="165"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="promoPrice" className="text-xs font-medium">
                Prix promo (€)
              </label>
              {liveDiscount > 0 && (
                <span className="text-xs font-semibold text-hot">
                  -{liveDiscount}%
                </span>
              )}
            </div>
            <Input
              id="promoPrice"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              placeholder="99"
              value={promoPrice}
              onChange={(e) => setPromoPrice(e.target.value)}
            />
          </div>
        </div>

        {/* Lien boutique */}
        <div className="space-y-1.5">
          <label htmlFor="shopUrl" className="text-xs font-medium">
            Lien boutique
          </label>
          <Input
            id="shopUrl"
            type="url"
            required
            placeholder="https://boutique.com/produit"
            value={shopUrl}
            onChange={(e) => setShopUrl(e.target.value)}
          />
        </div>

        {/* Code promo & expiration */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="promoCode" className="text-xs font-medium">
              Code promo <span className="text-muted">(optionnel)</span>
            </label>
            <Input
              id="promoCode"
              maxLength={32}
              placeholder="EX. SAISON20"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="expiresAt" className="text-xs font-medium">
              Date d&apos;expiration <span className="text-muted">(optionnel)</span>
            </label>
            <Input
              id="expiresAt"
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-hot/25 bg-hot/10 px-3.5 py-2.5 text-xs font-medium text-hot"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="h-11 w-full">
          {submitting ? "Publication en cours..." : "Publier le deal"}
        </Button>
      </div>
    </form>
  );
}
