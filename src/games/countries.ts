/** Countries that take "the". */
const ARTICLE_PATTERN =
  /^(United|Netherlands|Philippines|U\.S\.|Czech Republic|Democratic Republic|Dominican Republic)/;

/** A country as it reads within a sentence: "Canada", "the Netherlands". */
export function withArticle(country: string): string {
  return ARTICLE_PATTERN.test(country) ? `the ${country}` : country;
}
