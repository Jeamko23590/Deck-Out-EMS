import type { GameSlug } from '../types'

export const gameArtwork: Partial<Record<GameSlug, { src: string; position: string }>> = {
  beyblade: { src: 'beyblade-x.webp', position: '50% 48%' },
  'cardfight-vanguard': { src: 'cardfight-vanguard.jpg', position: '50% 56%' },
  'cookie-run': { src: 'cookie-run-kingdom.jpg', position: '52% 48%' },
  cyberpunk: { src: 'cyberpunk-2077.jpg', position: '50% 52%' },
  riftbound: { src: 'riftbound-jinx-art.jpg', position: '42% 48%' },
  pokemon: { src: 'pokemon-tcg-table.svg', position: '50% 48%' },
  mtg: { src: 'magic-planeswalker.jpg', position: '50% 48%' },
  'flesh-and-blood': { src: 'flesh-and-blood-kassai.webp', position: '50% 38%' },
}
