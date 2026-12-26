/**
 * An entry's citation in the styles readers are asked for. Entries have no
 * author or date of their own and are revised often, so each is cited as an
 * entry of an online reference work, with the day it was read.
 */

export interface CitedEntry {
  id: string;
  name: string;
  /** The full address of its text page, which needs no map to be read. */
  url: string;
}

export interface Citation {
  style: string;
  /** The citation in parts, so the titles can be set in italics. */
  parts: readonly CitationPart[];
  /** Whether it is code for a reference manager, to be shown line by line. */
  isCode: boolean;
}

export interface CitationPart {
  text: string;
  italic?: true;
}

const SITE: CitationPart = { text: 'Philosomap', italic: true };
/** As MLA shortens them: May, June and July are left whole. */
const MLA_MONTHS = 'Jan. Feb. Mar. Apr. May June July Aug. Sept. Oct. Nov. Dec.'.split(' ');
/** Characters that mean something to TeX. */
const TEX_SPECIAL = /[\\{}#$%&_^~]/g;
const TEX_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
};

/** @param readOn The day the reader opened the entry, in their own time zone. */
export function citationsOf(entry: CitedEntry, readOn: Date): Citation[] {
  const { name, url } = entry;
  const day = readOn.getDate();
  const month = readOn.toLocaleString('en-US', { month: 'long' });
  const year = readOn.getFullYear();
  const longDate = `${month} ${day}, ${year}`;
  return [
    prose('APA', [
      { text: `${withFullStop(name)} (n.d.). In ` },
      SITE,
      { text: `. Retrieved ${longDate}, from ${url}` },
    ]),
    prose('MLA', [
      { text: `“${withFullStop(name)}” ` },
      SITE,
      { text: `, ${url}. Accessed ${day} ${MLA_MONTHS[readOn.getMonth()]} ${year}.` },
    ]),
    prose('Chicago (note)', [SITE, { text: `, s.v. “${name},” accessed ${longDate}, ${url}.` }]),
    {
      style: 'BibTeX',
      isCode: true,
      parts: [{ text: bibtex(entry, isoDate(readOn), `${day} ${month} ${year}`) }],
    },
  ];
}

/** The citation as plain text, to copy. */
export function citationText({ parts }: Citation): string {
  return parts.map(({ text }) => text).join('');
}

function prose(style: string, parts: CitationPart[]): Citation {
  return { style, parts, isCode: false };
}

/** The note repeats the date for the BibTeX styles that know no `urldate`. */
function bibtex({ id, name, url }: CitedEntry, readOn: string, readOnInWords: string): string {
  return `@misc{philosomap-${id},
  title = {{${escapeTex(name)}}},
  howpublished = {Philosomap},
  url = {${url}},
  urldate = {${readOn}},
  note = {Accessed ${readOnInWords}}
}`;
}

function escapeTex(text: string): string {
  return text.replace(TEX_SPECIAL, (character) => TEX_ESCAPES[character] ?? `\\${character}`);
}

/** Names such as "Martin Luther King Jr." bring their own. */
function withFullStop(name: string): string {
  return name.endsWith('.') ? name : `${name}.`;
}

function isoDate(date: Date): string {
  const twoDigits = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}
