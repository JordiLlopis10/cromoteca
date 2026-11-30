/**
 * Colores de los cromos generados: el fondo usa los colores del equipo y la portada del
 * álbum, los de la editorial. Son colores de referencia, sin escudos ni logotipos.
 */

export interface TeamColors {
  primary: string;
  secondary: string;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

const TEAM_COLORS: Record<string, [string, string]> = {
  // LaLiga
  barcelona: ['#A50044', '#004D98'],
  'fc barcelona': ['#A50044', '#004D98'],
  'real madrid': ['#1B1F3B', '#C9A227'],
  'atletico de madrid': ['#CB3524', '#272E61'],
  'athletic club': ['#EE2523', '#111111'],
  'real sociedad': ['#0067B1', '#8FB8DE'],
  'real betis': ['#0BB363', '#0B5D33'],
  villarreal: ['#E6B800', '#005187'],
  valencia: ['#EE3524', '#1A1A1A'],
  sevilla: ['#D71920', '#7A1015'],
  girona: ['#C8102E', '#1A1A1A'],
  // Premier League
  'manchester city': ['#6CABDD', '#1C2C5B'],
  liverpool: ['#C8102E', '#00B2A9'],
  arsenal: ['#EF0107', '#063672'],
  chelsea: ['#034694', '#DBA111'],
  'manchester united': ['#DA291C', '#3A3A3A'],
  tottenham: ['#132257', '#7A869A'],
  newcastle: ['#241F20', '#6B6B6B'],
  'aston villa': ['#670E36', '#95BFE5'],
  // Europa
  'bayern munich': ['#DC052D', '#0066B2'],
  'bayer leverkusen': ['#E32221', '#1A1A1A'],
  'inter de milan': ['#0068A8', '#111111'],
  'ac milan': ['#FB090B', '#1A1A1A'],
  juventus: ['#1A1A1A', '#8C8C8C'],
  psg: ['#004170', '#DA291C'],
  'inter miami': ['#F7B5CD', '#231F20'],
  'al nassr': ['#FFD500', '#00428C'],
  // Selecciones
  espana: ['#C60B1E', '#F1BF00'],
  argentina: ['#6CACE4', '#1F4E8C'],
  francia: ['#002395', '#ED2939'],
  brasil: ['#009C3B', '#FFDF00'],
  portugal: ['#006600', '#C8102E'],
  inglaterra: ['#1B2A6B', '#C8102E'],
  alemania: ['#1A1A1A', '#DD0000'],
  italia: ['#0066B3', '#009246'],
  croacia: ['#C8102E', '#171796'],
  belgica: ['#C8102E', '#1A1A1A'],
  marruecos: ['#C1272D', '#006233'],
  polonia: ['#DC143C', '#8C1A1A'],
  'paises bajos': ['#F36C21', '#21468B'],
};

/** Equipos sin color conocido: un tono estable derivado del nombre. */
function hashedColors(team: string): TeamColors {
  let hash = 0;
  for (const char of team) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return {
    primary: `hsl(${hash}, 55%, 38%)`,
    secondary: `hsl(${(hash + 40) % 360}, 45%, 22%)`,
  };
}

export function teamColors(team: string): TeamColors {
  const known = TEAM_COLORS[normalize(team)];
  return known ? { primary: known[0], secondary: known[1] } : hashedColors(normalize(team));
}

export interface PublisherStyle {
  /** Texto de la marca en el cromo y en la portada. */
  label: string;
  background: string;
  accent: string;
  text: string;
}

export function publisherStyle(publisher: string): PublisherStyle {
  switch (normalize(publisher)) {
    case 'panini':
      return {
        label: 'PANINI',
        background: 'linear-gradient(160deg, #E4002B 0%, #B5001F 45%, #6E0015 100%)',
        accent: '#FFD100',
        text: '#FFFFFF',
      };
    case 'topps':
      return {
        label: 'TOPPS',
        background: 'linear-gradient(160deg, #10204A 0%, #1D4E9E 55%, #0B1530 100%)',
        accent: '#C9D3E0',
        text: '#FFFFFF',
      };
    default:
      return {
        label: publisher.toUpperCase(),
        background: 'linear-gradient(160deg, #0F5B45 0%, #0A3D2E 100%)',
        accent: '#E0A100',
        text: '#FFFFFF',
      };
  }
}

/** Iniciales para cuando no hay foto: «Vinícius Júnior» → «VJ». */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => word?.charAt(0).toUpperCase() ?? '').join('');
}
