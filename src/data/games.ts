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

export const moreGames: Game[] = [
  {
    "slug": "marvel-rush",
    "name": "MARVEL RUSH",
    "shortName": "Marvel Rush",
    "tagline": "Find your next match",
    "description": "Explore Marvel Rush events and join the community at Decked Out Cafe.",
    "accent": "#ff625f",
    "accentSoft": "#ff625f22",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  },
  {
    "slug": "gundam-assemble",
    "name": "GUNDAM ASSEMBLE",
    "shortName": "Gundam Assemble",
    "tagline": "Assemble your next game",
    "description": "Find Gundam Assemble gatherings, upcoming events and a place at the table.",
    "accent": "#69baff",
    "accentSoft": "#69baff22",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  },
  {
    "slug": "pokemon-champions",
    "name": "POKEMON CHAMPIONS",
    "shortName": "Pokemon Champions",
    "tagline": "Your next challenge awaits",
    "description": "Discover Pokemon Champions events and meet fellow players at Decked Out Cafe.",
    "accent": "#ffd23f",
    "accentSoft": "#ffd23f22",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  },
  {
    "slug": "dungeons-and-dragons",
    "name": "DUNGEONS AND DRAGONS",
    "shortName": "Dungeons and Dragons",
    "tagline": "Your adventure starts here",
    "description": "Explore Dungeons and Dragons sessions, gather your party and register for your next adventure.",
    "accent": "#c49aff",
    "accentSoft": "#c49aff22",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  },
  {
    "slug": "naruto-tcg",
    "name": "NARUTO TCG",
    "shortName": "Naruto TCG",
    "tagline": "Meet your next rival",
    "description": "Browse Naruto TCG events, meet the community and reserve your place.",
    "accent": "#ff9b42",
    "accentSoft": "#ff9b4222",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  },
  {
    "slug": "board-games",
    "name": "BOARD GAMES",
    "shortName": "Board Games",
    "tagline": "There is a seat for everyone",
    "description": "Find board game gatherings and game nights. Bring friends or meet someone new across the table.",
    "accent": "#60dbb0",
    "accentSoft": "#60dbb022",
    "accentTwo": "#fff3cd",
    "surface": "#151516",
    "variant": "community",
    "seasonLabel": "COMMUNITY EVENTS"
  }
]

export const games: Game[] = [...coreGames, ...moreGames]

export const gameBySlug = (slug: string): Game | undefined =>
  games.find((game) => game.slug === slug)

export const gameName = (slug: GameSlug): string =>
  gameBySlug(slug)?.shortName ?? slug
