/*
 * The Curry Crafted logo, from /public/brand. Three artworks:
 *  - "navbar"  horizontal mark for dark backgrounds (sidebar, header strips)
 *  - "stacked-light"  stacked mark with a light wordmark, for dark panels
 *  - "stacked"  stacked mark with a dark-green wordmark, for light backgrounds
 * Plain <img>: they are small fixed files served from this app, so no image optimiser is needed.
 */
const FILES = {
  navbar: { src: "/brand/logo-navbar.png", width: 720, height: 222 },
  "stacked-light": { src: "/brand/logo-stacked-light.png", width: 640, height: 523 },
  stacked: { src: "/brand/logo-stacked.png", width: 640, height: 523 },
} as const;

export type LogoVariant = keyof typeof FILES;

export function BrandLogo({ variant, width, className }: { variant: LogoVariant; width: number; className?: string }) {
  const f = FILES[variant];
  return (
    // biome-ignore lint/performance/noImgElement: fixed brand artwork from /public, sized by its width
    <img src={f.src} width={width} height={Math.round((width * f.height) / f.width)} alt="Curry Crafted" className={className} decoding="async" />
  );
}
