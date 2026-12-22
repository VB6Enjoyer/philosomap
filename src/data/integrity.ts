/**
 * Checks that span more than one file: references between thinkers, schools,
 * concepts, eras and tours, duplicated relations, and impossible dates. Each file has already passed
 * its own schema by the time these run.
 */
import {
  isDraft,
  isSymmetricRelation,
  type Dataset,
  type Relation,
  type Thinker,
} from './schema.ts';

export interface Issue {
  level: 'error' | 'warning';
  /** ID of the thinker, school, concept or tour the issue belongs to. */
  entity: string;
  message: string;
}

/** Returns every problem found; an empty array means the dataset is consistent. */
export function checkIntegrity(dataset: Dataset): Issue[] {
  return [
    ...checkUniqueIds(dataset),
    ...checkUniquePeople(dataset.thinkers),
    ...checkEraReferences(dataset),
    ...checkSchoolReferences(dataset),
    ...checkRelations(dataset),
    ...checkLifespans(dataset.thinkers),
    ...checkLinksToDrafts(dataset),
    ...checkPlaceholders(dataset.thinkers),
    ...checkTourSteps(dataset),
    ...checkConceptLinks(dataset),
  ];
}

function checkUniqueIds({ eras, thinkers, schools, concepts }: Dataset): Issue[] {
  const issues: Issue[] = [];
  const seenEras = new Set<string>();
  for (const era of eras) {
    if (seenEras.has(era.id)) {
      issues.push({ level: 'error', entity: era.id, message: `era "${era.id}" is defined twice` });
    }
    seenEras.add(era.id);
  }
  // Thinkers and schools share one namespace because relations can target
  // either; concepts join it because the map draws them among the thinkers.
  const seenNodes = new Set<string>();
  for (const { id } of [...thinkers, ...schools, ...concepts]) {
    if (seenNodes.has(id)) {
      issues.push({
        level: 'error',
        entity: id,
        message: `ID "${id}" is used by more than one thinker, school or concept`,
      });
    }
    seenNodes.add(id);
  }
  return issues;
}

/**
 * One person must not have two files under different IDs. A main name may not
 * match any name of another thinker; two alternative names may match, since
 * different people do share nicknames.
 */
function checkUniquePeople(thinkers: Thinker[]): Issue[] {
  const idByWikidata = new Map<string, string>();
  const idByMainName = new Map<string, string>();
  const idByAnyName = new Map<string, string>();
  const issues: Issue[] = [];

  for (const { id, name, alt_names, wikidata } of thinkers) {
    const mainName = comparableName(name);
    const altNames = alt_names.map(comparableName);
    const sameItem = wikidata && idByWikidata.get(wikidata);
    const namesake =
      idByAnyName.get(mainName) ??
      altNames.map((altName) => idByMainName.get(altName)).find((match) => match !== undefined);

    if (sameItem) {
      issues.push({
        level: 'error',
        entity: id,
        message: `has the same Wikidata ID (${wikidata}) as "${sameItem}"; merge the two files`,
      });
    } else if (namesake) {
      issues.push({
        level: 'error',
        entity: id,
        message: `has the same name as "${namesake}"; merge the two files, or tell the two people apart in \`name\``,
      });
    }

    if (wikidata) idByWikidata.set(wikidata, id);
    idByMainName.set(mainName, id);
    for (const anyName of [mainName, ...altNames]) idByAnyName.set(anyName, id);
  }
  return issues;
}

/** Drops case, accents, hyphens and punctuation, which vary between spellings of one name. */
function comparableName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim();
}

function checkEraReferences({ eras, thinkers, schools }: Dataset): Issue[] {
  const eraIds = new Set(eras.map((era) => era.id));
  return [...thinkers, ...schools].flatMap((entity) =>
    entity.eras
      .filter((era) => !eraIds.has(era))
      .map((era): Issue => ({
        level: 'error',
        entity: entity.id,
        message: `unknown era "${era}"`,
      })),
  );
}

function checkSchoolReferences({ thinkers, schools }: Dataset): Issue[] {
  const schoolIds = new Set(schools.map((school) => school.id));
  return thinkers.flatMap((thinker) =>
    thinker.schools
      .filter((school) => !schoolIds.has(school))
      .map((school): Issue => ({
        level: 'error',
        entity: thinker.id,
        message: `unknown school "${school}"`,
      })),
  );
}

function checkRelations({ thinkers, schools }: Dataset): Issue[] {
  const issues: Issue[] = [];
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  const nodeIds = new Set([...thinkersById.keys(), ...schools.map((school) => school.id)]);
  const seenRelations = new Set<string>();

  for (const entity of [...thinkers, ...schools]) {
    for (const relation of entity.relations) {
      const targetIssue = checkTarget(entity.id, relation, nodeIds);
      if (targetIssue) {
        issues.push(targetIssue);
        continue;
      }
      const key = relationKey(entity.id, relation);
      if (seenRelations.has(key)) {
        issues.push(duplicateIssue(entity.id, relation));
        continue;
      }
      seenRelations.add(key);
      const ageIssue = checkTeacherAge(thinkersById.get(entity.id), relation, thinkersById);
      if (ageIssue) issues.push(ageIssue);
    }
  }
  return issues;
}

function checkTarget(source: string, relation: Relation, nodeIds: Set<string>): Issue | undefined {
  if (relation.target === source) {
    return { level: 'error', entity: source, message: `${relation.type} relation targets itself` };
  }
  if (!nodeIds.has(relation.target)) {
    return {
      level: 'error',
      entity: source,
      message: `${relation.type} relation targets unknown ID "${relation.target}"`,
    };
  }
  return undefined;
}

function duplicateIssue(source: string, relation: Relation): Issue {
  const where = isSymmetricRelation(relation.type)
    ? 'is recorded more than once (symmetric relations belong on one side only)'
    : 'is recorded more than once';
  return {
    level: 'error',
    entity: source,
    message: `${relation.type} relation with "${relation.target}" ${where}`,
  };
}

/** Symmetric relations get the same key whichever side recorded them. */
export function relationKey(source: string, relation: Pick<Relation, 'type' | 'target'>): string {
  const ends = isSymmetricRelation(relation.type)
    ? [source, relation.target].sort()
    : [source, relation.target];
  return `${ends[0]}:${relation.type}:${ends[1]}`;
}

/** A student born before their teacher is possible but usually a data-entry mistake. */
function checkTeacherAge(
  student: Thinker | undefined,
  relation: Relation,
  thinkersById: Map<string, Thinker>,
): Issue | undefined {
  if (relation.type !== 'studied_under') return undefined;
  const teacher = thinkersById.get(relation.target);
  if (!student?.born || !teacher?.born) return undefined;
  if (student.born.year >= teacher.born.year) return undefined;
  return {
    level: 'warning',
    entity: student.id,
    message: `born before their teacher "${teacher.id}" (${student.born.year} vs ${teacher.born.year})`,
  };
}

function checkLifespans(thinkers: Thinker[]): Issue[] {
  return thinkers
    .filter((thinker) => thinker.born && thinker.died && thinker.died.year < thinker.born.year)
    .map((thinker): Issue => ({
      level: 'error',
      entity: thinker.id,
      message: `died (${thinker.died?.year}) before being born (${thinker.born?.year})`,
    }));
}

/** A published file must not point at a draft: the relation would vanish from the map unnoticed. */
function checkLinksToDrafts({ thinkers, schools }: Dataset): Issue[] {
  const draftIds = new Set(thinkers.filter(isDraft).map((thinker) => thinker.id));
  const published = [...thinkers.filter((thinker) => !isDraft(thinker)), ...schools];
  return published.flatMap((entity) =>
    entity.relations
      .filter((relation) => draftIds.has(relation.target))
      .map((relation): Issue => ({
        level: 'error',
        entity: entity.id,
        message: `${relation.type} relation targets the draft "${relation.target}"; review and publish it first`,
      })),
  );
}

/** Marks a placeholder the Wikidata importer leaves for a human to fill in. */
export const PLACEHOLDER = 'TODO';
const PLACEHOLDER_PATTERN = new RegExp(`\\b${PLACEHOLDER}\\b`);

/** Published thinkers must have every placeholder replaced; drafts may keep them. */
function checkPlaceholders(thinkers: Thinker[]): Issue[] {
  return thinkers
    .filter((thinker) => !isDraft(thinker))
    .flatMap((thinker): Issue[] => {
      const places = placeholderLocations(thinker);
      if (places.length === 0) return [];
      return [
        {
          level: 'error',
          entity: thinker.id,
          message: `still has ${PLACEHOLDER} placeholders in ${places.join(', ')}; finish the review or mark it \`status: draft\``,
        },
      ];
    });
}

function placeholderLocations(thinker: Thinker): string[] {
  const has = (text: string) => PLACEHOLDER_PATTERN.test(text);
  const places: string[] = [];
  if (has(thinker.summary)) places.push('summary');
  if (thinker.key_ideas.some((idea) => has(idea.title) || has(idea.text))) places.push('key ideas');
  if (thinker.works.some((work) => has(work.title))) places.push('works');
  for (const relation of thinker.relations) {
    if (has(relation.note) || relation.sources.some(has)) {
      places.push(`${relation.type} ${relation.target}`);
    }
  }
  return places;
}

/** A tour step must open a thinker the map shows, or the tour would stop on nothing. */
function checkTourSteps({ thinkers, tours }: Dataset): Issue[] {
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  return tours.flatMap((tour) =>
    tour.steps.flatMap((step, index): Issue[] => {
      const thinker = thinkersById.get(step.thinker);
      const stepNumber = index + 1;
      if (!thinker) {
        return [
          {
            level: 'error',
            entity: tour.id,
            message: `step ${stepNumber} names unknown thinker "${step.thinker}"`,
          },
        ];
      }
      if (!isDraft(thinker)) return [];
      return [
        {
          level: 'error',
          entity: tour.id,
          message: `step ${stepNumber} names the draft "${step.thinker}"; review and publish it first`,
        },
      ];
    }),
  );
}

/** A concept's links must name published thinkers, each once. */
function checkConceptLinks({ thinkers, concepts }: Dataset): Issue[] {
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  return concepts.flatMap((concept) => {
    const issues: Issue[] = [];
    const seen = new Set<string>();
    for (const { thinker: thinkerId } of concept.thinkers) {
      const issue = (message: string): Issue => ({ level: 'error', entity: concept.id, message });
      const thinker = thinkersById.get(thinkerId);
      if (!thinker) issues.push(issue(`links to unknown thinker "${thinkerId}"`));
      else if (isDraft(thinker)) {
        issues.push(issue(`links to the draft "${thinkerId}"; review and publish it first`));
      } else if (seen.has(thinkerId)) issues.push(issue(`links to "${thinkerId}" more than once`));
      seen.add(thinkerId);
    }
    return issues;
  });
}
