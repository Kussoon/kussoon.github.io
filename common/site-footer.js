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
  let footer = document.querySelector('footer');
  if (!footer) {
    footer = document.createElement('footer');
    footer.className = 'kussoon-common-footer';
    const copy = document.createElement('small');
    copy.textContent = '© 2026 Kussoon';
    footer.appendChild(copy);
    document.body.appendChild(footer);
  }
  const nav = existing || document.createElement('nav');
  nav.classList.add('kussoon-footer-links-unified');
  nav.setAttribute('aria-label', 'サイト共通案内');
  if (!footer.contains(nav)) footer.prepend(nav);
  const style = document.createElement('style');
  style.textContent = `
    .kussoon-footer-links-unified{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 18px;margin:0 auto 12px;padding:0 12px;font:500 13px/1.8 -apple-system,BlinkMacSystemFont,"Segoe UI","Yu Gothic",Meiryo,sans-serif}
    .kussoon-footer-links-unified a{color:inherit;text-decoration:underline;text-underline-offset:3px}
    .kussoon-footer-links-unified a:focus-visible{outline:2px solid #2386d1;outline-offset:3px}
    .kussoon-common-footer{margin-top:32px;padding:20px 16px;background:#16352d;color:#eff8f5;font:14px/1.7 -apple-system,BlinkMacSystemFont,"Segoe UI","Yu Gothic",Meiryo,sans-serif;text-align:center}
    .kussoon-common-footer a{color:#fff}
  `;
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
