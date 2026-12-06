import type { Game, GameSlug, Merchandise } from '../types'

const aliases: Partial<Record<GameSlug, string[]>> = {
  beyblade: ['Beyblade X'],
  'cardfight-vanguard': ['Vanguard'],
  'cookie-run': ['Cookie Run Braverse'],
  cyberpunk: ['Cyberpunk 2077'],
  mtg: ['Magic'],
  'flesh-and-blood': ['FAB', 'Flesh & Blood'],
}

const normalizeGameName = (value: string): string => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/&/g, 'and')
  .replace(/[^a-z0-9]/g, '')
  .replace(/(?:tradingcardgame|tcg)$/, '')

export const merchandiseGameNames = (game: Game): string[] => [game.slug, game.name, game.shortName, ...(aliases[game.slug] ?? [])].map(normalizeGameName)

export function merchandiseMatchesGame(item: Merchandise, game: Game): boolean {
  const names = merchandiseGameNames(game)
  return [item.category, item.game].some((value) => value ? names.includes(normalizeGameName(value)) : false)
}
