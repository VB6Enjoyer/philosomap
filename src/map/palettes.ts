/**
 * The map's colours for each theme and kind of colour vision. The standard dark
 * ones are theme.ts's; the others were searched for by computer so that relations,
 * and as far as fifteen allow eras, stay apart as each kind of colour blindness
 * sees them. palettes.test.ts simulates that sight and checks every set.
 */
import type { ConceptRole, RelationType } from '../data/schema.ts';
import type { Display } from '../display/options.ts';
import {
  CONCEPT_COLOR,
  CONCEPT_ROLE_STYLES,
  ERA_COLORS,
  LABEL_COLOR,
  RELATION_STYLES,
} from './theme.ts';

type RelationColors = Record<RelationType, string>;
type RoleColors = Record<ConceptRole, string>;

export interface Palette {
  relations: RelationColors;
  roles: RoleColors;
  /** One per era, in order; repeated for eras beyond them. */
  eras: readonly string[];
  concept: string;
  /** Names on the map. */
  label: string;
  /** Behind names where the lines under them would make them hard to read; see `mapLook`. */
  labelBackground: string;
  /** Behind the name of the thinker pointed at. */
  labelBackdrop: string;
  labelShadow: string;
}

/** What a theme draws in one way for every kind of colour vision. */
type ThemeColors = Omit<Palette, 'relations' | 'roles' | 'eras'> & {
  /** `critiqued` always takes the relation's colour. */
  roles: Omit<RoleColors, 'critiqued'>;
};

const THEMES: Record<Display['theme'], ThemeColors> = {
  dark: {
    concept: CONCEPT_COLOR,
    label: LABEL_COLOR,
    labelBackground: 'rgba(14, 17, 23, 0.8)',
    labelBackdrop: '#1b2230',
    labelShadow: 'rgba(0, 0, 0, 0.6)',
    roles: colorsOf(CONCEPT_ROLE_STYLES),
  },
  light: {
    concept: '#8a7a4e',
    label: '#1f2328',
    labelBackground: 'rgba(250, 248, 243, 0.8)',
    labelBackdrop: '#ffffff',
    labelShadow: 'rgba(0, 0, 0, 0.3)',
    roles: { originated: '#4d4228', developed: '#75694a', adopted: '#948a70' },
  },
};

const RELATIONS: Record<Display['theme'], Record<Display['colors'], RelationColors>> = {
  dark: {
    standard: colorsOf(RELATION_STYLES),
    'red-green': {
      studied_under: '#f0e442',
      influenced_by: '#6cc9ff',
      critiqued: '#ff4d00',
      collaborated: '#00a398',
      debated: '#874dc5',
    },
    'blue-yellow': {
      studied_under: '#ffef8b',
      influenced_by: '#567197',
      critiqued: '#c13b0a',
      collaborated: '#50cb96',
      debated: '#d576ff',
    },
    grayscale: {
      studied_under: '#ffffff',
      influenced_by: '#6e6e6e',
      critiqued: '#dadada',
      collaborated: '#919191',
      debated: '#b5b5b5',
    },
  },
  light: {
    standard: {
      studied_under: '#9a6a00',
      influenced_by: '#3f6aa8',
      critiqued: '#c22f2f',
      collaborated: '#1f7a48',
      debated: '#8a45b0',
    },
    'red-green': {
      studied_under: '#d25300',
      influenced_by: '#188bd1',
      critiqued: '#740000',
      collaborated: '#000000',
      debated: '#25009a',
    },
    'blue-yellow': {
      studied_under: '#040000',
      influenced_by: '#001f6b',
      critiqued: '#e94e49',
      collaborated: '#328956',
      debated: '#85045f',
    },
    grayscale: {
      studied_under: '#000000',
      influenced_by: '#848484',
      critiqued: '#212121',
      collaborated: '#636363',
      debated: '#424242',
    },
  },
};

/** Grays from `first` to `last`, a level of each channel, in even steps: one per era. */
function grayRamp(first: number, last: number): string[] {
  return ERA_COLORS.map((_, index) => {
    const level = Math.round(first + ((last - first) * index) / (ERA_COLORS.length - 1));
    return `#${level.toString(16).padStart(2, '0').repeat(3)}`;
  });
}

const ERAS: Record<Display['theme'], Record<Display['colors'], readonly string[]>> = {
  dark: {
    standard: ERA_COLORS,
    // prettier-ignore
    'red-green': [
      '#eba59e', '#557fd9', '#7c4aa8', '#96e7da', '#be3758', '#1e7b0b', '#baa66d', '#4767d1',
      '#b9579b', '#34a0c2', '#007045', '#859405', '#ca3708', '#ee9928', '#6b6a72',
    ],
    // prettier-ignore
    'blue-yellow': [
      '#b9807a', '#99acff', '#8c40a7', '#39978b', '#ab374f', '#5d860a', '#8d7940', '#3f5fbb',
      '#b05297', '#6cd0f3', '#1ab97b', '#8f9f16', '#d16a2a', '#e18f23', '#61606b',
    ],
    grayscale: grayRamp(105, 250),
  },
  light: {
    // The standard ones, but the lightest four darkened to stand out from a light background.
    // prettier-ignore
    standard: [
      '#bc7a74', '#557fd9', '#8557b7', '#36897e', '#af3d53', '#528517', '#8f7b42', '#3d5db9',
      '#b95698', '#2d95b6', '#0a9d62', '#839300', '#bd580f', '#c57900', '#706070',
    ],
    // prettier-ignore
    'red-green': [
      '#d67167', '#557fd9', '#653693', '#086a60', '#7b002a', '#599d1f', '#5f4c0e', '#4465c2',
      '#b04e8f', '#2292b4', '#009e5f', '#4a7509', '#c4411a', '#e96902', '#463746',
    ],
    // prettier-ignore
    'blue-yellow': [
      '#ba8080', '#8662ff', '#8e5abb', '#288374', '#830d30', '#566f00', '#624f11', '#2e39cc',
      '#93387a', '#2c9abc', '#00560c', '#889705', '#db6e32', '#ad6400', '#342634',
    ],
    grayscale: grayRamp(0, 138),
  },
};

export function paletteOf({ theme, colors }: Pick<Display, 'theme' | 'colors'>): Palette {
  const relations = RELATIONS[theme][colors];
  return {
    ...THEMES[theme],
    relations,
    roles: { ...THEMES[theme].roles, critiqued: relations.critiqued },
    eras: ERAS[theme][colors],
  };
}

/** The colour of an era by its place in order. */
export function eraColorIn(palette: Palette, eraIndex: number): string {
  return palette.eras[eraIndex % palette.eras.length] as string;
}

function colorsOf<Key extends string>(styles: Record<Key, { color: string }>): Record<Key, string> {
  const entries = Object.entries(styles) as [Key, { color: string }][];
  return Object.fromEntries(entries.map(([key, { color }]) => [key, color])) as Record<Key, string>;
}
