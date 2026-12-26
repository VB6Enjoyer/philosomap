import type { GraphIndex } from '../data/graphIndex.ts';
import type { RelationType } from '../data/schema.ts';
import { RELATION_STYLES } from '../map/theme.ts';
import {
  CERTAINTY_THRESHOLDS,
  NO_FILTERS,
  NOBEL_STANDINGS,
  type CertaintyThreshold,
  type Filters,
} from './filters.ts';

interface FilterPanelProps {
  index: GraphIndex;
  filters: Filters;
  onChange: (filters: Filters) => void;
  shownCount: number;
}

type SetCategory = 'eras' | 'schools' | 'fields' | 'kinds' | 'nobel' | 'relationTypes';

interface Option {
  value: string;
  label: string;
}

/** Toggles for what the map shows. Every option offered occurs in the data. */
export function FilterPanel({ index, filters, onChange, shownCount }: FilterPanelProps) {
  const { graph } = index;
  const used = (values: string[]) => [...new Set(values)].sort();
  const categories: { category: SetCategory; title: string; options: Option[] }[] = [
    {
      category: 'eras',
      title: 'Era',
      options: graph.eras.map((era) => ({ value: era.id, label: era.name })),
    },
    {
      category: 'schools',
      title: 'School',
      options: [...graph.schools]
        .sort((left, right) => left.name.localeCompare(right.name))
        .map((school) => ({ value: school.id, label: school.name })),
    },
    {
      category: 'fields',
      title: 'Field',
      options: used(graph.thinkers.flatMap((thinker) => thinker.fields)).map(asLabelled),
    },
    {
      category: 'kinds',
      title: 'Kind',
      options: used(graph.thinkers.map((thinker) => thinker.kind)).map(asLabelled),
    },
    {
      category: 'nobel',
      title: 'Nobel Prize',
      options: Object.entries(NOBEL_STANDINGS).map(([value, label]) => ({ value, label })),
    },
    {
      category: 'relationTypes',
      title: 'Relation',
      options: (Object.keys(RELATION_STYLES) as RelationType[]).map((type) => ({
        value: type,
        label: RELATION_STYLES[type].label,
      })),
    },
  ];

  const toggle = (category: SetCategory, value: string) => {
    const next = new Set<string>(filters[category]);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onChange({ ...filters, [category]: next });
  };

  return (
    <section className="panel filter-panel" aria-label="Filters">
      <p className="panel-status">
        <span role="status">
          Showing {shownCount} of {graph.thinkers.length} thinkers
        </span>
        <button type="button" className="text-button" onClick={() => onChange(NO_FILTERS)}>
          Reset
        </button>
      </p>
      {categories.map(({ category, title, options }) => (
        <fieldset key={category}>
          <legend>{title}</legend>
          <div className="chips">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                className="chip"
                aria-pressed={(filters[category] as ReadonlySet<string>).has(option.value)}
                onClick={() => toggle(category, option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend>Certainty</legend>
        <div className="chips">
          {(Object.keys(CERTAINTY_THRESHOLDS) as CertaintyThreshold[]).map((threshold) => (
            <button
              key={threshold}
              type="button"
              className="chip"
              aria-pressed={filters.minimumCertainty === threshold}
              onClick={() => onChange({ ...filters, minimumCertainty: threshold })}
            >
              {CERTAINTY_THRESHOLDS[threshold].label}
            </button>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

function asLabelled(value: string): Option {
  const words = value.replaceAll('-', ' ');
  return { value, label: words.charAt(0).toUpperCase() + words.slice(1) };
}
