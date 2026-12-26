// Take the labels and permalinks from the rendered guide, including translated headings.
const outline = document.getElementById('outline');
const headings = [...document.querySelectorAll('article h2[id]')];
if (headings.length) {
  const links = headings.map(heading => {
    const link = document.createElement('a');
    link.href = '#' + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    outline.querySelector('nav').append(link);
    return link;
  });
  const wide = matchMedia('(min-width: 821px)');
  const display = () => { outline.open = wide.matches; };
  wide.addEventListener('change', display);
  display();
  outline.hidden = false;
  outline.querySelector('nav').addEventListener('click', event => {
    if (!wide.matches && event.target.closest('a')) outline.open = false;
  });
  let current;
  function markSection() {
    const active = headings.filter(h => h.getBoundingClientRect().top < 100).length - 1;
    if (current === links[active]) return;
    current?.removeAttribute('aria-current');
    current = links[active];
    current?.setAttribute('aria-current', 'location');
  }
  window.addEventListener('scroll', markSection, {passive: true});
  window.addEventListener('resize', markSection);
  markSection();
}
