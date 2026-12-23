// Addresses of the figure pictures. Loaded on demand (own chunk), because the list is long.

export function figureUrl(folder: string, name: string): string {
  return new URL(`../assets/realfigures/${folder}/${name}.webp`, import.meta.url).href
}
