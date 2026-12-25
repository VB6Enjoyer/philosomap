/**
 * The All thinkers page (scripts/pages/render.ts): opens the section a link
 * jumps to, marks in the index the one being read, and folds or unfolds them all.
 */

/** A section counts as reached this many pixels before its heading meets the top. */
const REACHED_MARGIN_PX = 8;

const sections = [...document.querySelectorAll('.index-section')];
const nav = document.querySelector('.section-links');
const links = new Map([...nav.querySelectorAll('a')].map((link) => [link.hash.slice(1), link]));
let currentId = null;

/** Where headings stick: the top of the window, or under the index on narrow screens. */
function stickingLine() {
  return parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
}

function markCurrent(id) {
  if (id === currentId) return;
  links.get(currentId)?.removeAttribute('aria-current');
  currentId = id;
  const link = links.get(id);
  if (!link) return;
  link.setAttribute('aria-current', 'true');
  // Scrolls the index alone: scrollIntoView would move the page as well.
  const linkBox = link.getBoundingClientRect();
  const navBox = nav.getBoundingClientRect();
  nav.scrollBy({
    left: linkBox.left + linkBox.width / 2 - (navBox.left + navBox.width / 2),
    top: linkBox.top + linkBox.height / 2 - (navBox.top + navBox.height / 2),
  });
}

function markSectionInView() {
  const line = stickingLine() + REACHED_MARGIN_PX;
  const reached = sections.filter((section) => section.getBoundingClientRect().top <= line);
  markCurrent(reached.at(-1)?.id ?? null);
}

/** Opens the section the address names and goes to it. */
function showLinkedSection() {
  const section = sections.find(({ id }) => id === location.hash.slice(1));
  if (!section) return;
  section.open = true;
  section.scrollIntoView();
  // The last sections cannot reach the top, so mark the one asked for, after the scroll has been handled.
  requestAnimationFrame(() => requestAnimationFrame(() => markCurrent(section.id)));
}

for (const section of sections) {
  section.addEventListener('toggle', () => {
    // Folded from its sticking heading, far down a long list: stay with the heading.
    if (!section.open && section.getBoundingClientRect().top < stickingLine()) {
      section.scrollIntoView();
    }
  });
}

nav.addEventListener('click', (event) => {
  // Following a link to the section already in the address changes nothing, so no hashchange fires.
  if (event.target.closest('a')?.hash === location.hash) showLinkedSection();
});
addEventListener('hashchange', showLinkedSection);
addEventListener('scroll', markSectionInView, { passive: true });

const tools = document.querySelector('.section-tools');
tools.hidden = false;
function setAllOpen(open) {
  for (const section of sections) section.open = open;
}
tools.querySelector('[data-open-all]').addEventListener('click', () => setAllOpen(true));
tools.querySelector('[data-close-all]').addEventListener('click', () => setAllOpen(false));

showLinkedSection();
