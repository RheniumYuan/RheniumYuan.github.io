'use strict';
const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const theme = $('.theme');
function syncTheme() {
  const dark = root.dataset.theme === 'dark';
  theme.setAttribute('aria-pressed', String(dark));
  theme.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
}
syncTheme();
theme.onclick = () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  syncTheme();
  try { localStorage.setItem('ymh-theme', root.dataset.theme); } catch {}
};

const nav = $('nav');
const links = [...nav.querySelectorAll('a')];
const slider = $('.slider');
function trackScroll() {
  const max = root.scrollHeight - innerHeight;
  $('.progress').style.transform = 'scaleX(' + (max > 0 ? Math.min(scrollY / max, 1) : 0) + ')';
  const current = links.filter(a => $(a.hash).getBoundingClientRect().top <= 125).pop() || links[0];
  if (!current.hasAttribute('aria-current')) {
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
    current.setAttribute('aria-current', 'location');
  }
  slider.style.width = current.offsetWidth + 'px';
  slider.style.transform = 'translateX(' + current.offsetLeft + 'px)';
}
trackScroll();
document.fonts.ready.then(() => { trackScroll(); nav.classList.add('ready'); });
window.addEventListener('resize', trackScroll);
window.addEventListener('scroll', trackScroll, { passive: true });
document.querySelectorAll('.glass, .paper').forEach(item => {
  item.onpointermove = event => {
    item.style.setProperty('--light', event.clientX - item.getBoundingClientRect().left + 'px');
  };
  item.onpointerleave = () => item.style.removeProperty('--light');
});

const email = $('#copy-email');
let noticeTimer;
email.onclick = async event => {
  if (!navigator.clipboard) return;
  event.preventDefault();
  try {
    await navigator.clipboard.writeText(email.href.slice(7));
    $('#notice').textContent = 'Email copied';
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 1800);
  } catch { location.href = email.href; }
};

const papers = [...document.querySelectorAll('.paper')];
const filters = document.querySelectorAll('[data-filter]');
function matchesFilter(paper, value) {
  if (value === 'all') return true;
  if (value === 'selected') return paper.hasAttribute('data-selected');
  return (paper.dataset.topics || '').split(/\s+/).includes(value);
}
function filterPapers(value) {
  filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === value)));
  papers.forEach(paper => { paper.hidden = !matchesFilter(paper, value); });
  $('#publications .related').hidden = value !== 'methods';
  trackScroll();
}
for (const button of filters) {
  const value = button.dataset.filter;
  button.querySelector('small').textContent = papers.filter(paper => matchesFilter(paper, value)).length;
  button.onclick = () => filterPapers(value);
}
$('.filters').hidden = false;

// Reveal a paper before an anchor jump, including links inside the news archive.
document.addEventListener('click', event => {
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor) return;
  anchor.closest('dialog')?.close();
  if (document.getElementById(anchor.hash.slice(1))?.hidden) filterPapers('all');
});
window.addEventListener('hashchange', () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.hidden && target.classList.contains('paper')) {
    filterPapers('all');
    target.scrollIntoView();
  }
});

const news = $('#news .rows');
const archive = $('#all-news');
if (news.children.length > 5) {
  archive.append(news.cloneNode(true));
  [...news.children].slice(5).forEach(row => row.hidden = true);
  $('#archive').hidden = false;
  $('#archive').onclick = () => { archive.showModal(); archive.scrollTop = 0; };
}

const viewer = $('#viewer');
document.querySelectorAll('.figure').forEach(link => {
  link.setAttribute('aria-haspopup', 'dialog');
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const img = viewer.querySelector('img');
    img.alt = link.querySelector('img').alt;
    img.src = link.href;
    viewer.querySelector('p').textContent = link.dataset.credit || img.alt;
    viewer.showModal();
  };
});
for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector('button').onclick = () => modal.close();
  modal.onclick = event => {
    if (event.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
  };
}

