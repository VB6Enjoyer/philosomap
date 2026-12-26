/**
 * The fixed vocabulary of the dataset. It has no dependency on zod, so the
 * browser app can use it without downloading the schemas; schema.ts builds on
 * it and re-exports it.
 */

/** Lowercase, hyphen-separated slug, e.g. `zeno-of-elea`. Also the file name. */
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const THINKER_KINDS = [
  'philosopher',
  'mathematician',
  'scientist',
  'economist',
  'writer',
  'psychologist',
  'sociologist',
  'theologian',
  'religious-leader',
  'statesman',
  'entrepreneur',
  'artist',
  'musician',
  /** A group known by one name, such as a band, whose work is entered as one. */
  'band',
] as const;

export const FIELDS = [
  'metaphysics',
  'epistemology',
  'logic',
  'ethics',
  'politics',
  'aesthetics',
  'rhetoric',
  'natural-philosophy',
  'philosophy-of-mind',
  'philosophy-of-religion',
  'philosophy-of-science',
  'philosophy-of-language',
  'mathematics',
  'economics',
  'law',
  'psychology',
  'literature',
  'history',
  'music',
  'visual-arts',
] as const;

/** The Nobel Prizes, counting the prize in economic sciences founded in 1968. */
export const NOBEL_PRIZES = [
  'physics',
  'chemistry',
  'medicine',
  'literature',
  'peace',
  'economics',
] as const;

/** Relations drawn with an arrow, from the acting thinker to the target. */
export const DIRECTED_RELATION_TYPES = ['studied_under', 'influenced_by', 'critiqued'] as const;
/** Relations with no direction; recorded once, on either side. */
export const SYMMETRIC_RELATION_TYPES = ['collaborated', 'debated'] as const;
export const RELATION_TYPES = [...DIRECTED_RELATION_TYPES, ...SYMMETRIC_RELATION_TYPES] as const;
/**
 * Relations through which ideas were passed on, recorded on the learner's side:
 * their target taught or influenced their source.
 */
export const LEARNING_RELATION_TYPES = ['studied_under', 'influenced_by'] as const;

/**
 * What a thinker did with a concept: put it forward first, worked it out or
 * carried it further, took it up as a premise of their own work, or argued against it.
 */
export const CONCEPT_ROLES = ['originated', 'developed', 'adopted', 'critiqued'] as const;

export const CONFIDENCE_LEVELS = ['documented', 'traditional', 'scholarly', 'contested'] as const;

/** Who `checked.by` names for the checks made by the AI assistant that drafts most entries. */
export const AI_CHECKER = 'AI assistant';
