import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

/*
 * `public/icons/icon.svg` already carries its own rounded blue tile with the mark
 * inside the maskable safe zone, so every asset is generated with zero padding.
 * The maskable and Apple icons must be opaque full-bleed squares: the launcher
 * (Android) or the OS (iOS) applies its own mask, and the default 0.3 padding on
 * a white background produces a white ring around the tile. Filling with the brand
 * blue turns the transparent tile corners into the same blue.
 */
const BRAND_BLUE = '#1F3A93';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: { background: BRAND_BLUE } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: BRAND_BLUE } },
  },
  images: ['public/icons/icon.svg'],
});
