"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImagePlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isTurnstileEnabled, TurnstileWidget } from "@/components/turnstile-widget";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CATEGORIES,
  SIZES_BY_CATEGORY,
  getDealPricing,
  type CategoryValue,
} from "@/lib/deals";
import { cn, focusOnMount } from "@/lib/utils";

/** Saisie en euros → centimes, `null` si vide ou invalide. */
function toCents(raw: string): number | null {
  const cents = Math.round(Number(raw.replace(",", ".")) * 100);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}

export function NewDealForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState<CategoryValue>("sneakers");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [originalPrice, setOriginalPrice] = useState("");
  const [promoPrice, setPromoPrice] = useState("");
  const [lowestPrice30d, setLowestPrice30d] = useState("");
  const [shopUrl, setShopUrl] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [awaitingReview, setAwaitingReview] = useState(false);

  const availableSizes = SIZES_BY_CATEGORY[category];

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const originalPriceCents = toCents(originalPrice);
  const promoPriceCents = toCents(promoPrice);
  const lowestPrice30dCents = toCents(lowestPrice30d);
  const liveDiscount =
    originalPriceCents && promoPriceCents
      ? getDealPricing({ originalPriceCents, promoPriceCents, lowestPrice30dCents })
          .discountPercent
      : 0;
  const lowestCancelsDiscount =
    lowestPrice30dCents !== null &&
    promoPriceCents !== null &&
    lowestPrice30dCents <= promoPriceCents;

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

    if (isTurnstileEnabled && !turnstileToken) {
      setError("Termine la vérification anti-robot avant de publier.");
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
      if (lowestPrice30d.trim()) formData.set("lowestPrice30d", lowestPrice30d.trim());
      formData.set("shopUrl", shopUrl);
      if (promoCode.trim()) formData.set("promoCode", promoCode.trim());
      if (expiresAt) formData.set("expiresAt", expiresAt);
      formData.set("image", imageFile);
      if (turnstileToken) formData.set("turnstileToken", turnstileToken);

      const res = await fetch("/api/deals", { method: "POST", body: formData });
      const data = (await res.json()) as { id?: string; status?: string; error?: string };

      if (!res.ok || !data.id) {
        setError(data.error ?? "Impossible de publier ce bon plan.");
        setTurnstileToken(null);
        setTurnstileKey((key) => key + 1);
        return;
      }

      // La fiche d'une offre en attente renvoie 404 à son auteur : on confirme ici
      if (data.status === "pending") {
        setAwaitingReview(true);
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

  if (awaitingReview) {
    return (
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 text-center sm:p-10">
        <div ref={focusOnMount} tabIndex={-1} className="space-y-2 focus:outline-none">
          <h2 className="text-lg font-bold tracking-tight">Offre envoyée !</h2>
          <p className="text-sm text-muted">
            Elle sera visible dès validation par un modérateur.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:flex-row">
          <Link href="/" className={buttonVariants()}>
            Voir les bons plans
          </Link>
          <Link href="/profile" className={buttonVariants({ variant: "outline" })}>
            Mon profil
          </Link>
        </div>
      </div>
    );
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
                className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 cursor-pointer sm:h-9 sm:w-9"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <label className="flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-input-border bg-surface p-6 text-center transition-colors duration-150 hover:border-foreground/50 hover:bg-surface-muted/50 focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/60 focus-within:ring-offset-2 focus-within:ring-offset-background">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-foreground">
                <ImagePlus className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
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

      {/* Champs du bon plan */}
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 sm:p-8 lg:col-span-7">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="title" className="text-xs font-medium">
              Titre du bon plan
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

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-medium">
              Langue de l&apos;offre
            </legend>
            <div className="flex gap-2">
              {(["fr", "en"] as const).map((lang) => {
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(lang)}
                    className={cn(
                      "h-11 flex-1 rounded-xl border text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:h-10",
                      active
                        ? "border-foreground bg-foreground text-surface"
                        : "border-input-border bg-background text-muted hover:text-foreground"
                    )}
                  >
                    {lang === "fr" ? "Français" : "Anglais"}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {/* Catégorie */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium">Catégorie</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => {
              const active = category === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(item.value)}
                  className={cn(
                    "min-h-10 rounded-full border px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:min-h-8",
                    active
                      ? "border-foreground bg-foreground text-surface"
                      : "border-input-border bg-background text-muted hover:text-foreground"
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Tailles dynamiques selon la catégorie */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium">Tailles disponibles</legend>
          <div className="flex flex-wrap gap-2">
            {availableSizes.map((size) => {
              const active = selectedSizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSize(size)}
                  className={cn(
                    "min-h-10 min-w-10 rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer sm:min-h-8 sm:min-w-8",
                    active
                      ? "border-foreground bg-foreground text-surface"
                      : "border-input-border bg-background text-muted hover:text-foreground"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </fieldset>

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

          <div className="col-span-2 space-y-1.5">
            <label htmlFor="lowestPrice30d" className="text-xs font-medium">
              Prix le plus bas sur 30 jours (€){" "}
              <span className="text-muted">(optionnel)</span>
            </label>
            <Input
              id="lowestPrice30d"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max="100000"
              placeholder="129"
              value={lowestPrice30d}
              onChange={(e) => setLowestPrice30d(e.target.value)}
              aria-describedby="lowestPrice30d-help"
              className="text-base sm:text-sm"
            />
            <p id="lowestPrice30d-help" aria-live="polite" className="text-xs text-muted">
              {lowestCancelsDiscount
                ? "Le prix promo n'est pas inférieur à ce prix : aucune remise ne sera affichée."
                : "Souvent indiqué par la boutique près du prix barré. Si tu le renseignes, la remise est calculée sur ce prix. Sinon, laisse vide."}
            </p>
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

        <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-hot/30 bg-hot/10 px-3.5 py-2.5 text-xs font-medium text-hot"
          >
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="h-11 w-full">
          {submitting ? "Publication…" : "Publier le bon plan"}
        </Button>
      </div>
    </form>
  );
}
