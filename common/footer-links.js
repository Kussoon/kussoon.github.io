(() => {
  if (document.querySelector('[data-kussoon-common-footer]')) return;
  const links = [
    ['/', 'Kussoonトップ'], ['/sitemap/', 'サイトマップ'],
    ['/about/', 'このサイトについて'], ['/contact/', 'お問い合わせ'],
    ['/privacy/', 'プライバシーポリシー'], ['/sources/', 'データ出典'],
    ['/terms/', '利用上の注意']
  ];
  function pathOf(a) {
    if (a.origin !== location.origin || a.hash || a.search) return '';
    return a.pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
  }
  const candidates = Array.from(document.querySelectorAll(
    'footer nav, footer .footlinks, nav.site-links, nav.kussoon-site-links, nav.kussoon-footer-links'
  )).filter(el => !el.closest('header') && Array.from(el.querySelectorAll('a[href]')).some(a => pathOf(a) === '/privacy/'));
  const existing = candidates.find(el => el.closest('footer')) || candidates[0];
  if (!existing) return;
  const nav = existing;
  const style = document.createElement('style');
  style.textContent = '[data-kussoon-common-footer] a:focus-visible{outline:2px solid currentColor;outline-offset:3px}';
  document.head.appendChild(style);
  // Reuse existing anchors (including analytics attributes), keeping local navigation intact.
  const fragment = document.createDocumentFragment();
  const anchors = Array.from(nav.querySelectorAll('a[href]'));
  for (const [href, label] of links) {
    const matches = anchors.filter(a => pathOf(a) === href);
    const a = matches.shift() || document.createElement('a');
    for (const duplicate of matches) duplicate.remove();
    a.href = href;
    a.textContent = label;
    fragment.appendChild(a);
  }
  nav.prepend(fragment);
  nav.dataset.kussoonCommonFooter = 'true';
})();
