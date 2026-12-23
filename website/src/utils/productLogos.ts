import type { ImageMetadata } from 'astro';

const logoModules = import.meta.glob<{ default: ImageMetadata }>('../assets/logos/*.png', {
  eager: true,
});

const logoMap: Record<string, ImageMetadata> = {};
for (const [path, mod] of Object.entries(logoModules)) {
  const filename = path.split('/').pop();
  if (filename && mod?.default) {
    logoMap[filename] = mod.default;
  }
}

export function getProductLogo(filename: string): ImageMetadata | undefined {
  return logoMap[filename];
}
