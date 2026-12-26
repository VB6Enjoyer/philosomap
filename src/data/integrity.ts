/**
 * Checks that span more than one file: references between thinkers, schools,
 * concepts, eras and tours, duplicated relations, and impossible dates. Each file has already passed
 * its own schema by the time these run.
 */
import { citationText } from './citation.ts';
import {
  isDraft,
  isSymmetricRelation,
  type Concept,
  type Dataset,
  type Era,
  type Relation,
  type School,
  type Thinker,
  type Tour,
  type TourStep,
} from './schema.ts';

export interface Issue {
  level: 'error' | 'warning';
  /** ID of the thinker, school, concept or tour the issue belongs to. */
  entity: string;
  message: string;
}

/** The smallest part of the dataset that can go for the rest to be sound; `record` is the very object. */
export type FaultyPart =
  | { part: 'entry'; record: Era | Thinker | School | Concept | Tour }
  | { part: 'link'; record: Relation | Concept['thinkers'][number] | TourStep }
  | { part: 'era' | 'school'; record: Thinker | School; id: string }
  | { part: 'dates'; record: Thinker };

export interface Fault {
  issue: Issue;
  /** Left out for a warning, which nothing has to go for. */
  culprit?: FaultyPart;
}

/** Returns every problem found; an empty array means the dataset is consistent. */
export function checkIntegrity(dataset: Dataset): Issue[] {
  return findFaults(dataset).map(({ issue }) => issue);
}

/** Like {@link checkIntegrity}, with the part at fault for each problem (see quarantine.ts). */
export function findFaults(dataset: Dataset): Fault[] {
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

function fault(entity: string, message: string, culprit: FaultyPart): Fault {
  return { issue: { level: 'error', entity, message }, culprit };
}

function checkUniqueIds({ eras, thinkers, schools, concepts }: Dataset): Fault[] {
  const faults: Fault[] = [];
  const seenEras = new Set<string>();
  for (const era of eras) {
    if (seenEras.has(era.id)) {
      faults.push(
        fault(era.id, `era "${era.id}" is defined twice`, { part: 'entry', record: era }),
      );
    }
    seenEras.add(era.id);
  }
  // Thinkers and schools share one namespace because relations can target
  // either; concepts join it because the map draws them among the thinkers.
  const seenNodes = new Set<string>();
  for (const record of [...thinkers, ...schools, ...concepts]) {
    const { id } = record;
    if (seenNodes.has(id)) {
      const message = `ID "${id}" is used by more than one thinker, school or concept`;
      faults.push(fault(id, message, { part: 'entry', record }));
    }
    seenNodes.add(id);
  }
  return faults;
}

/**
 * One person must not have two files under different IDs. A main name may not
 * match any name of another thinker; two alternative names may match, since
 * different people do share nicknames.
 */
function checkUniquePeople(thinkers: Thinker[]): Fault[] {
  const idByWikidata = new Map<string, string>();
  const idByMainName = new Map<string, string>();
  const idByAnyName = new Map<string, string>();
  const faults: Fault[] = [];

  for (const thinker of thinkers) {
    const { id, name, alt_names, wikidata } = thinker;
    const mainName = comparableName(name);
    const altNames = alt_names.map(comparableName);
    const sameItem = wikidata && idByWikidata.get(wikidata);
    const namesake =
      idByAnyName.get(mainName) ??
      altNames.map((altName) => idByMainName.get(altName)).find((match) => match !== undefined);

    if (sameItem) {
      const message = `has the same Wikidata ID (${wikidata}) as "${sameItem}"; merge the two files`;
      faults.push(fault(id, message, { part: 'entry', record: thinker }));
    } else if (namesake) {
      const message = `has the same name as "${namesake}"; merge the two files, or tell the two people apart in \`name\``;
      faults.push(fault(id, message, { part: 'entry', record: thinker }));
    }

    if (wikidata) idByWikidata.set(wikidata, id);
    idByMainName.set(mainName, id);
    for (const anyName of [mainName, ...altNames]) idByAnyName.set(anyName, id);
  }
  return faults;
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

function checkEraReferences({ eras, thinkers, schools }: Dataset): Fault[] {
  const eraIds = new Set(eras.map((era) => era.id));
  return [...thinkers, ...schools].flatMap((entity) =>
    entity.eras
      .filter((era) => !eraIds.has(era))
      .map((era) =>
        fault(entity.id, `unknown era "${era}"`, { part: 'era', record: entity, id: era }),
      ),
  );
}

function checkSchoolReferences({ thinkers, schools }: Dataset): Fault[] {
  const schoolIds = new Set(schools.map((school) => school.id));
  return thinkers.flatMap((thinker) =>
    thinker.schools
      .filter((school) => !schoolIds.has(school))
      .map((school) =>
        fault(thinker.id, `unknown school "${school}"`, {
          part: 'school',
          record: thinker,
          id: school,
        }),
      ),
  );
}

function checkRelations({ thinkers, schools }: Dataset): Fault[] {
  const faults: Fault[] = [];
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  const nodeIds = new Set([...thinkersById.keys(), ...schools.map((school) => school.id)]);
  const seenRelations = new Set<string>();

  for (const entity of [...thinkers, ...schools]) {
    for (const relation of entity.relations) {
      const culprit: FaultyPart = { part: 'link', record: relation };
      const targetProblem = checkTarget(entity.id, relation, nodeIds);
      if (targetProblem) {
        faults.push(fault(entity.id, targetProblem, culprit));
        continue;
      }
      const key = relationKey(entity.id, relation);
      if (seenRelations.has(key)) {
        faults.push(fault(entity.id, describeDuplicate(relation), culprit));
        continue;
      }
      seenRelations.add(key);
      const ageIssue = checkTeacherAge(thinkersById.get(entity.id), relation, thinkersById);
      if (ageIssue) faults.push({ issue: ageIssue });
    }
  }
  return faults;
}

function checkTarget(source: string, relation: Relation, nodeIds: Set<string>): string | undefined {
  if (relation.target === source) return `${relation.type} relation targets itself`;
  if (!nodeIds.has(relation.target)) {
    return `${relation.type} relation targets unknown ID "${relation.target}"`;
  }
  return undefined;
}

function describeDuplicate(relation: Relation): string {
  const where = isSymmetricRelation(relation.type)
    ? 'is recorded more than once (symmetric relations belong on one side only)'
    : 'is recorded more than once';
  return `${relation.type} relation with "${relation.target}" ${where}`;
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

function checkLifespans(thinkers: Thinker[]): Fault[] {
  return thinkers
    .filter((thinker) => thinker.born && thinker.died && thinker.died.year < thinker.born.year)
    .map((thinker) =>
      fault(thinker.id, `died (${thinker.died?.year}) before being born (${thinker.born?.year})`, {
        part: 'dates',
        record: thinker,
      }),
    );
}

/** A published file must not point at a draft: the relation would vanish from the map unnoticed. */
function checkLinksToDrafts({ thinkers, schools }: Dataset): Fault[] {
  const draftIds = new Set(thinkers.filter(isDraft).map((thinker) => thinker.id));
  const published = [...thinkers.filter((thinker) => !isDraft(thinker)), ...schools];
  return published.flatMap((entity) =>
    entity.relations
      .filter((relation) => draftIds.has(relation.target))
      .map((relation) =>
        fault(
          entity.id,
          `${relation.type} relation targets the draft "${relation.target}"; review and publish it first`,
          { part: 'link', record: relation },
        ),
      ),
  );
}

/** Marks a placeholder the Wikidata importer leaves for a human to fill in. */
export const PLACEHOLDER = 'TODO';
const PLACEHOLDER_PATTERN = new RegExp(`\\b${PLACEHOLDER}\\b`);

/** Published thinkers must have every placeholder replaced; drafts may keep them. */
function checkPlaceholders(thinkers: Thinker[]): Fault[] {
  return thinkers
    .filter((thinker) => !isDraft(thinker))
    .flatMap((thinker) => {
      const places = placeholderLocations(thinker);
      if (places.length === 0) return [];
      const message = `still has ${PLACEHOLDER} placeholders in ${places.join(', ')}; finish the review or mark it \`status: draft\``;
      return [fault(thinker.id, message, { part: 'entry', record: thinker })];
    });
}

function placeholderLocations(thinker: Thinker): string[] {
  const has = (text: string) => PLACEHOLDER_PATTERN.test(text);
  const places: string[] = [];
  if (has(thinker.summary)) places.push('summary');
  if (thinker.key_ideas.some((idea) => has(idea.title) || has(idea.text))) places.push('key ideas');
  if (thinker.works.some((work) => has(work.title))) places.push('works');
  for (const relation of thinker.relations) {
    if (has(relation.note) || relation.sources.map(citationText).some(has)) {
      places.push(`${relation.type} ${relation.target}`);
    }
  }
  return places;
}

/** A tour step must open a thinker the map shows, or the tour would stop on nothing. */
function checkTourSteps({ thinkers, tours }: Dataset): Fault[] {
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  return tours.flatMap((tour) =>
    tour.steps.flatMap((step, index) => {
      const thinker = thinkersById.get(step.thinker);
      if (thinker && !isDraft(thinker)) return [];
      const problem = thinker
        ? `names the draft "${step.thinker}"; review and publish it first`
        : `names unknown thinker "${step.thinker}"`;
      return [fault(tour.id, `step ${index + 1} ${problem}`, { part: 'link', record: step })];
    }),
  );
}

/** A concept's links must name published thinkers, each once. */
function checkConceptLinks({ thinkers, concepts }: Dataset): Fault[] {
  const thinkersById = new Map(thinkers.map((thinker) => [thinker.id, thinker]));
  return concepts.flatMap((concept) => {
    const faults: Fault[] = [];
    const seen = new Set<string>();
    for (const link of concept.thinkers) {
      const { thinker: thinkerId } = link;
      const report = (message: string) =>
        faults.push(fault(concept.id, message, { part: 'link', record: link }));
      const thinker = thinkersById.get(thinkerId);
      if (!thinker) report(`links to unknown thinker "${thinkerId}"`);
      else if (isDraft(thinker)) {
        report(`links to the draft "${thinkerId}"; review and publish it first`);
      } else if (seen.has(thinkerId)) report(`links to "${thinkerId}" more than once`);
      seen.add(thinkerId);
    }
    return faults;
  });
}
