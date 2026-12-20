# Thinkers needing sources

Thinkers held back, or added thinly, because the sources at hand were not enough: each needs at
least one relation backed by a text before it can join the map, or a claim checked against the text
it cites. Fill them in from books and essays, following `CONTRIBUTING.md`, and strike them from this
list once done.

Gaps the data itself can show are not listed here, since they would go stale: run
`npm run report:missing -- relations` for thinkers tied to no one, and `npm run report:missing` for
every missing Wikidata ID, portrait, origin, coordinates, dates or key ideas.

## Not on the map yet

- **Jean Domat** (1625–1696, Clermont-Ferrand; Wikidata Q1347043), jurist; _Les Lois civiles dans
  leur ordre naturel_ (1689–1694). Bouckaert, _What Is Property?_ (1990), names him with Pothier
  among the French jurists who refined the natural-law doctrine of property and whose works were the
  direct sources of the Code civil, and cites him as a precursor of the personalist theory of real
  rights, alongside Kant. Neither is a tie to a particular thinker. Leads: his friendship with Pascal
  and ties to Port-Royal; his debt to Augustine; the natural lawyers he read.
- **Robert Joseph Pothier** (1699–1772, Orléans; Wikidata Q666880), jurist; _Traité des
  obligations_ (1761), _Traité du droit de domaine de propriété_ (1771), _Pandectae Justinianeae_.
  Named in the same passage of Bouckaert. Leads: what he took from Domat; the Code civil's drafters
  who drew on him. Wikidata lists Étienne Benoist de La Grandière and Jean-Marie Pardessus as his
  students; neither is on the map, and Pardessus was born the year Pothier died.
- Bouckaert names as the most direct precursors of the Code civil's definition of property the
  Spanish Jesuit Vázquez and the French jurists François Hotman and Hugues Doneau (Donellus); none
  is on the map yet.

## On the map, needing checks

- **Butler Shaffer → Robert LeFevre** (`influenced_by`, in `data/thinkers/shaffer.yaml`): cites the
  preface of _Boundaries of Order_ (2009), on the strength of a summary rather than the preface
  itself. Check the preface says so, or replace the source.
- **Butler Shaffer**, other influences named in the same summary but not recorded: Rothbard, Nock,
  Hayek and Mises. Each needs a passage in Shaffer's own writing.
- **David T. Beito**, **David Thunder** and **Eugen Richter** have no relations yet; see
  `npm run report:missing -- relations`. Leads for Richter: his opposition to Bismarck's social
  insurance and his _Pictures of the Socialistic Future_ (1891), answering Bebel.
