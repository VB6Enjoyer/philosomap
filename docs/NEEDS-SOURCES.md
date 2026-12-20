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
- **Edmund A. Opitz** (born 1914; Wikidata Q94619265), Congregationalist minister and longtime
  staff member of the Foundation for Economic Education; _Religion and Capitalism: Allies, Not
  Enemies_ (1970). Leads: his writing on Albert Jay Nock and the Nockian Society; Leonard Read, not
  on the map.
- **Emma Rodero Antón** (Wikidata Q107345814), communication scholar at Pompeu Fabra University who
  studies the voice and spoken persuasion. No lead to a thinker on the map yet.
- **Fernando Díaz Villanueva** (born 1973, Madrid; Wikidata Q23035028), journalist and historian,
  host of _La ContraHistoria_. Leads: the liberal authors he names as his own influences.
- **Ferran Gallego** (born 1953, Barcelona; Wikidata Q8961451), historian of fascism at the
  Autonomous University of Barcelona. Leads: his readings of Arendt or Lukács, both on the map;
  fascist thinkers he studies, none on the map.
- **Germà Bel** (born 1963, Las Casas de Alcanar; Wikidata Q8963921), economist; "Against the
  Mainstream: Nazi Privatization in 1930s Germany", _Economic History Review_ (2010). Leads: the
  authors that paper builds on or answers, perhaps Reimann.
- **Günter Reimann** (1904–2005, Angermünde; Wikidata Q108894), economist and journalist, once of
  the German Communist Party; _The Vampire Economy_ (1939), on business under the Nazis. Leads: who
  cites it (Mises? Bel?), and his years in the Communist Party.
- **Douglas Stone** (born 1958; Wikidata Q119268895, very likely him: a lawyer with many library
  records), of the Harvard Negotiation Project; _Difficult Conversations_ (1999, with Bruce Patton
  and Sheila Heen), _Thanks for the Feedback_ (2014, with Heen). Leads: Roger Fisher, William Ury and
  Chris Argyris, whose work his builds on; none is on the map yet.

## On the map, needing checks

- **Axel Kaiser**: his only relation is his book with Gloria Álvarez. His own influences need a
  passage each.
- **Gary North**: no birthplace, since Wikidata gives both Horn Lake, Mississippi, and Los Angeles.
  Not recorded for want of a passage: his debt to Rushdoony (not on the map) and to Rothbard.
- **Butler Shaffer → Robert LeFevre** (`influenced_by`, in `data/thinkers/shaffer.yaml`): cites the
  preface of _Boundaries of Order_ (2009), on the strength of a summary rather than the preface
  itself. Check the preface says so, or replace the source.
- **Butler Shaffer**, other influences named in the same summary but not recorded: Rothbard, Nock,
  Hayek and Mises. Each needs a passage in Shaffer's own writing.
- **David T. Beito**, **David Thunder** and **Eugen Richter** have no relations yet; see
  `npm run report:missing -- relations`. Leads for Richter: his opposition to Bismarck's social
  insurance and his _Pictures of the Socialistic Future_ (1891), answering Bebel.
