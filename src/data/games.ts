import type { Game, GameSlug } from '../types'

const coreGames: Game[] = [
  {
    slug: 'beyblade',
    name: 'BEYBLADE',
    shortName: 'Beyblade',
    tagline: 'Spin-out arena circuit',
    description:
      'High-velocity top battles decided by launch precision, stamina and pure impact. The Decked Out arena circuit runs open brackets through to the Steel Storm finals.',
    accent: '#ff5b1f',
    accentSoft: 'rgba(255, 91, 31, 0.14)',
    accentTwo: '#56e0ff',
    surface: '#141312',
    variant: 'beyblade',
    seasonLabel: 'ARENA SERIES 05',
  },
  {
    slug: 'cardfight-vanguard',
    name: 'CARD-FIGHT VANGUARD',
    shortName: 'Cardfight Vanguard',
    tagline: 'Tactical card-battle league',
    description:
      'Layered strategy, disciplined pacing and late-game reversals. A tactical circuit built for players who plan three turns ahead.',
    accent: '#8b7bff',
    accentSoft: 'rgba(139, 123, 255, 0.14)',
    accentTwo: '#c9d2ff',
    surface: '#111219',
    variant: 'cardfight',
    seasonLabel: 'SKYBOUND LEAGUE',
  },
  {
    slug: 'cookie-run',
    name: 'COOKIE RUN',
    shortName: 'Cookie Run',
    tagline: 'Sugar rush showdowns',
    description:
      'Fast, bright and wildly unpredictable. Cookie Run events mix quick rounds, playful drafting and a crowd that never sits still.',
    accent: '#ff7bac',
    accentSoft: 'rgba(255, 123, 172, 0.16)',
    accentTwo: '#8ef2cc',
    surface: '#191216',
    variant: 'cookie',
    seasonLabel: 'CANDY CUP TOUR',
  },
  {
    slug: 'cyberpunk',
    name: 'CYBERPUNK',
    shortName: 'Cyberpunk',
    tagline: 'Neon district protocol',
    description:
      'High-tech duels under neon pressure. Rigged decks, chrome tempo and sudden-death protocols define the Night City competitive scene.',
    accent: '#d8ff3e',
    accentSoft: 'rgba(216, 255, 62, 0.12)',
    accentTwo: '#ff3ea5',
    surface: '#0c0e0d',
    variant: 'cyberpunk',
    seasonLabel: 'NIGHT PROTOCOL',
  },
  {
    slug: 'riftbound',
    name: 'RIFTBOUND',
    shortName: 'Riftbound',
    tagline: 'Arcane arena trials',
    description:
      'Fantasy factions clash across contested ley lines. Riftbound rewards bold tempo plays, resource control and a little arcane intuition.',
    accent: '#3fe0b0',
    accentSoft: 'rgba(63, 224, 176, 0.13)',
    accentTwo: '#a78bfa',
    surface: '#0e1513',
    variant: 'riftbound',
    seasonLabel: 'LEYLINE SEASON',
  },
  {
    slug: 'pokemon',
    name: 'POKEMON',
    shortName: 'Pokemon',
    tagline: 'Collector circuit finals',
    description:
      'Bright frames, fast turns and a fiercely welcoming scene. Trainer battles scale from local league nights to the Volt League finals.',
    accent: '#ffd23f',
    accentSoft: 'rgba(255, 210, 63, 0.14)',
    accentTwo: '#ff5d5d',
    surface: '#17140d',
    variant: 'pokemon',
    seasonLabel: 'VOLT LEAGUE 26',
  },
  {
    slug: 'mtg',
    name: 'MAGIC THE GATHERING',
    shortName: 'Magic: The Gathering',
    tagline: 'The gold vault circuit',
    description:
      'A mature, precision-driven competitive scene. Deep card pools, elegant lines of play and a championship series built on consistency.',
    accent: '#d8b46a',
    accentSoft: 'rgba(216, 180, 106, 0.14)',
    accentTwo: '#9d8cff',
    surface: '#15120f',
    variant: 'mtg',
    seasonLabel: 'GOLD VAULT SERIES',
  },
  {
    slug: 'flesh-and-blood',
    name: 'FLESH AND BLOOD',
    shortName: 'Flesh and Blood',
    tagline: 'High-stakes combat league',
    description:
      'Every turn is a trade. Deep red accents, brutal tempo and a premier circuit where one read can decide the entire match.',
    accent: '#e02c3d',
    accentSoft: 'rgba(224, 44, 61, 0.15)',
    accentTwo: '#c7b7a3',
    surface: '#170e0f',
    variant: 'flesh',
    seasonLabel: 'CRIMSON CIRCUIT',
  },
]

export interface GameBiography {
  slug: string
  name: string
  shortName: string
  tagline: string
  description: string
  accent: string
  accentSoft: string
  source: string | null
}

export const moreGames: GameBiography[] = [
  {
    "slug": "marvel-rush",
    "name": "MARVEL RUSH",
    "shortName": "Marvel Rush",
    "tagline": "Superheroes meet the tabletop",
    "description": "Marvel Rush brings the characters and visual world of Marvel into trading cards. Marvel Hero Rush is a trading card game for fans who enjoy discovering characters, exploring card artwork and building a collection.",
    "accent": "#ff625f",
    "accentSoft": "#ff625f22",
    "source": "https://www.marvelherorush.com/en/home"
  },
  {
    "slug": "gundam-assemble",
    "name": "GUNDAM ASSEMBLE",
    "shortName": "Gundam Assemble",
    "tagline": "Miniatures, models and strategy",
    "description": "Gundam Assemble is a miniature tabletop game featuring mobile suits and other units from the Gundam universe. It brings the appeal of Gundam models to the table, combining a miniature hobby with tactical play.",
    "accent": "#69baff",
    "accentSoft": "#69baff22",
    "source": "https://www.bandai.com/News/post/latest-news/bntca-corporate-news/gundam-assemble-series-to-launch-in-october-2026"
  },
  {
    "slug": "pokemon-champions",
    "name": "POKEMON CHAMPIONS",
    "shortName": "Pokemon Champions",
    "tagline": "A world of Pokemon battles",
    "description": "Pokemon Champions focuses on Pokemon battles. Familiar types, Abilities and moves create different ways to build a team and plan a strategy, giving new and experienced Trainers room to explore their own approach.",
    "accent": "#ffd23f",
    "accentSoft": "#ffd23f22",
    "source": "https://champions.pokemon.com/en-us/"
  },
  {
    "slug": "dungeons-and-dragons",
    "name": "DUNGEONS AND DRAGONS",
    "shortName": "Dungeons and Dragons",
    "tagline": "Stories shaped by your imagination",
    "description": "Dungeons and Dragons is a fantasy tabletop roleplaying game built around collaborative storytelling. Players create adventurers while a Dungeon Master guides the world and its challenges. Conversation, choices and dice rolls help shape the story together.",
    "accent": "#c49aff",
    "accentSoft": "#c49aff22",
    "source": "https://www.dndbeyond.com/posts/1480-what-is-dungeons-dragons"
  },
  {
    "slug": "naruto-tcg",
    "name": "NARUTO TCG",
    "shortName": "Naruto TCG",
    "tagline": "The ninja world in cards",
    "description": "Naruto TCG brings the world of Naruto to trading cards, connecting fans through familiar characters and card-based strategy. Different Naruto card products have their own rules and formats, so the edition matters when exploring how to play.",
    "accent": "#ff9b42",
    "accentSoft": "#ff9b4222",
    "source": "https://www.naruto-cardgame.com/en/"
  },
  {
    "slug": "board-games",
    "name": "BOARD GAMES",
    "shortName": "Board Games",
    "tagline": "Many games, one shared table",
    "description": "Board games cover a wide range of experiences, from quick party games and cooperative puzzles to longer games of planning and strategy. Each has its own rules, player count and pace, making it easy to explore different ways to spend time together.",
    "accent": "#60dbb0",
    "accentSoft": "#60dbb022",
    "source": null
  }
]

export const games: Game[] = coreGames

export const gameBySlug = (slug: string): Game | undefined =>
  games.find((game) => game.slug === slug)

export const gameName = (slug: GameSlug): string =>
  gameBySlug(slug)?.shortName ?? slug
