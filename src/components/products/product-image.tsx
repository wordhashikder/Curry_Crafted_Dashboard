"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";

/**
 * A catalogue photo that degrades gracefully: with no address, or if the file can't be loaded, a quiet placeholder
 * is shown instead of the browser's broken-image icon and alt text.
 */
export function ProductImage({ src, alt, fallback, loading = "lazy" }: { src: string; alt: string; fallback?: string; loading?: "lazy" | "eager" }) {
  const [failed, setFailed] = useState(false);
  // A new address (e.g. after replacing the cover) deserves a fresh attempt.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resets only when the address changes
  useEffect(() => setFailed(false), [src]);

  if (!src || failed) {
    return (
      <span className="img-fallback" role="img" aria-label={alt}>
        {fallback ?? <Icon name="box" size="sm" />}
      </span>
    );
  }
  return (
    // biome-ignore lint/performance/noImgElement: thumbnails of Cloudinary or storefront URLs, shown whole
    <img src={src} alt={alt} loading={loading} onError={() => setFailed(true)} />
  );
}
