// Shared storefront helpers for products and categories that the owner manages from the admin panel
// (Firestore collection Food_Products, loaded by product-catalog.js). Used by Food_Products.html, shop.html,
// product.html and index.html. No page needs to be edited by hand when a product is added.
(function () {
  // The shop's categories. `slug` is what the admin panel stores on each product; add a line here to add a category.
  var CATEGORIES = [
    { slug: 'food',     name: 'Food Products',    icon: '🥣', page: 'Food_Products.html',     blurb: 'Sprouted-grain baby food in age-stage formulas. Lab-tested, no added sugar.' },
    { slug: 'snacks',   name: 'Snacks',           icon: '🍪', page: 'shop.html?c=snacks',     blurb: 'Wholesome, natural snacks for toddlers and growing kids. Made the Maathruthva way.' },
    { slug: 'skincare', name: 'Skin & Hair Care', icon: '🧴', page: 'shop.html?c=skincare',   blurb: 'Gentle, natural skin and hair care for babies and mothers. Free from harsh chemicals.' },
    { slug: 'clothes',  name: 'Clothes',          icon: '👕', page: 'shop.html?c=clothes',    blurb: 'Soft, breathable, natural-fabric clothing for little ones. Kind to delicate skin.' },
    { slug: 'toys',     name: 'Toys',             icon: '🧸', page: 'shop.html?c=toys',       blurb: 'Safe, natural, and developmental toys to delight and nurture growing minds.' },
    { slug: 'gifting',  name: 'Gifting',          icon: '🎁', page: 'shop.html?c=gifting',    blurb: 'Thoughtful, natural gift sets for new parents and little ones.' }
  ];
  var BY_SLUG = {};
  CATEGORIES.forEach(function (c) { BY_SLUG[c.slug] = c; });

  // The three original products have their own hand-made pages; everything added later uses product.html.
  var BUILTIN_PAGES = { FP01: 'Natural_Baby_Food_Mix.html', FP02: 'Growth_Mix.html', FP03: 'Daily_Millet_Mix.html' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Only https links and files inside assets/ are ever used as image sources.
  function safeUrl(u) {
    u = String(u == null ? '' : u).trim();
    if (/^https:\/\/[^\s"'<>]+$/i.test(u)) return u;
    if (/^assets\/[A-Za-z0-9_\-\/.]+$/.test(u) && u.indexOf('..') < 0) return u;
    return '';
  }
  function categoryOf(e) { return e && BY_SLUG[e.category] ? e.category : 'food'; }
  function pageFor(e) { return BUILTIN_PAGES[e.productId] || ('product.html?id=' + encodeURIComponent(e.productId)); }
  function imagesOf(e) {
    var out = [], seen = {};
    [e.image].concat(Array.isArray(e.images) ? e.images : []).forEach(function (u) {
      var s = safeUrl(u);
      if (s && !seen[s]) { seen[s] = 1; out.push(s); }
    });
    return out;
  }
  function numOf(pid) { var m = /(\d+)$/.exec(pid || ''); return m ? parseInt(m[1], 10) : 0; }
  function isOutOfStock(e) { return e.isStockAvailable === 0 || e.isStockAvailable === false; }
  function discountPct(e) {
    return (typeof e.actualPrice === 'number' && typeof e.price === 'number' && e.actualPrice > e.price)
      ? Math.round((1 - e.price / e.actualPrice) * 100) : 0;
  }
  // Available products of one category, oldest first.
  function productsIn(slug) {
    var cat = window.PRODUCT_CATALOG || {};
    return Object.keys(cat).map(function (k) { return cat[k]; })
      .filter(function (e) { return categoryOf(e) === slug && typeof e.price === 'number' && e.price > 0; })
      .sort(function (a, b) { return numOf(a.productId) - numOf(b.productId); });
  }

  function cardHtml(e) {
    var url = pageFor(e), imgs = imagesOf(e), oos = isOutOfStock(e), cat = BY_SLUG[categoryOf(e)];
    var feats = (Array.isArray(e.features) ? e.features : []).slice(0, 3)
      .map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    var tagline = (Array.isArray(e.tags) && e.tags[0]) || cat.name;
    var was = discountPct(e) ? ' <s class="price-was">₹' + esc(e.actualPrice) + '</s>' : '';
    var pack = e.packSize ? ' <small>/ ' + esc(e.packSize) + '</small>' : '';
    var top = (imgs[0] ? '<img src="' + esc(imgs[0]) + '" alt="' + esc(e.name) + '" loading="lazy">' : '<span class="card-figure">' + cat.icon + '</span>');
    return '<div class="card card-dyn" data-product-id="' + esc(e.productId) + '">' +
      '<a href="' + esc(url) + '" class="card-top">' +
        (e.ageGroup ? '<span class="age-tag">' + esc(e.ageGroup) + '</span>' : '') + top + '</a>' +
      '<div class="card-body">' +
        '<h3><a href="' + esc(url) + '">' + esc(e.name) + '</a></h3>' +
        '<div class="tagline">' + esc(tagline) + '</div>' +
        '<p>' + esc(e.shortDescription || '') + '</p>' +
        (feats ? '<ul class="card-feats">' + feats + '</ul>' : '') +
        '<div class="card-foot"><div class="price">₹' + esc(e.price) + was + pack + '</div>' +
          (oos ? '<button class="add-btn" disabled>Out of Stock</button>'
               : '<button class="add-btn" onclick="location.href=\'' + esc(url) + '\'">Buy Now</button>') +
        '</div>' +
      '</div></div>';
  }

  // Small style block so dynamic cards look right on every page that shows them.
  function injectCss() {
    if (document.getElementById('mtr-sf-css')) return;
    var s = document.createElement('style');
    s.id = 'mtr-sf-css';
    s.textContent = '.card-dyn .card-top{background:#F1F4E6;}' +
      '.card-dyn .card-top .card-figure{margin:auto;}' +
      '.card-dyn .price-was{color:#9a9a8a;font-size:.62em;font-weight:400;margin-left:8px;text-decoration:line-through;font-family:Jost,sans-serif;white-space:nowrap;}' +
      '.card-dyn .add-btn:disabled{background:#ccc;color:#888;cursor:not-allowed;}' +
      '.card-dyn.is-oos .card-top img{filter:grayscale(60%) opacity(.75);}' +
      '.card-dyn .oos-ribbon{position:absolute;top:14px;left:14px;background:#c0392b;color:#fff;font-size:.68rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;padding:5px 12px;border-radius:20px;z-index:2;}';
    document.head.appendChild(s);
  }

  // Appends cards for the given products to a grid, skipping any already on the page (the three hand-made cards).
  function renderInto(grid, entries) {
    injectCss();
    var html = entries.filter(function (e) {
      return !grid.querySelector('[data-product-id="' + String(e.productId).replace(/"/g, '') + '"]');
    }).map(cardHtml).join('');
    if (!html) return 0;
    grid.insertAdjacentHTML('beforeend', html);
    grid.querySelectorAll('.card-dyn').forEach(function (card) {
      var e = (window.PRODUCT_CATALOG || {})[card.getAttribute('data-product-id')];
      if (e && isOutOfStock(e) && !card.classList.contains('is-oos')) {
        card.classList.add('is-oos');
        var top = card.querySelector('.card-top');
        if (top) top.insertAdjacentHTML('beforeend', '<div class="oos-ribbon">Out of Stock</div>');
      }
    });
    return entries.length;
  }

  // True when the owner has switched a product off (Visible = off) in the admin panel. Never true while the live list
  // could not be loaded, so a network problem cannot hide the shop.
  function isHidden(pid) {
    if (window.PRODUCT_CATALOG_FALLBACK) return false;
    var all = window.PRODUCT_CATALOG_ALL || [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].productId === pid) return !(all[i].isAvailable === 1 || all[i].isAvailable === true);
    }
    return false;
  }

  // The three original products have hand-made cards, footer links and pages. When one is switched off, remove every
  // card or link for it and turn its own page into a "not available" notice.
  function pageKey(p) { return String(p || '').split('?')[0].replace(/\.html$/i, '').toLowerCase(); }
  function showUnavailable() {
    if (document.getElementById('mtr-unavailable')) return;
    ['.crumb', 'section.product', 'section.detail', 'section.nutrition', 'section.steps', 'section.faq', 'section.related']
      .forEach(function (sel) { document.querySelectorAll(sel).forEach(function (el) { el.style.display = 'none'; }); });
    var foot = document.querySelector('footer');
    if (!foot) return;
    var d = document.createElement('section');
    d.id = 'mtr-unavailable';
    d.innerHTML = '<div class="wrap" style="text-align:center;padding:90px 20px;color:var(--olive);font-size:1.05rem;line-height:1.7;">' +
      '<div style="font-size:2.4rem;margin-bottom:12px;">🌿</div>Sorry, this product is not available right now.<br><br>' +
      '<a href="Food_Products.html" style="color:var(--sage-deep);text-decoration:underline;">See our other products</a></div>';
    foot.parentNode.insertBefore(d, foot);
    window.__outOfStock = true;   // the page's own add-to-cart and buy-now buttons check this
    document.title = 'Product unavailable \u2014 Maathruthva';
    var m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
  }
  function applyHiddenBuiltins() {
    var here = pageKey((location.pathname.split('/').pop()) || '');
    Object.keys(BUILTIN_PAGES).forEach(function (pid) {
      if (!isHidden(pid)) return;
      var page = BUILTIN_PAGES[pid];
      document.querySelectorAll('a[href="' + page + '"]').forEach(function (a) {
        var box = a.closest('.prod, .card, .rel-card, li');
        if (box) box.style.display = 'none';
      });
      if (here === pageKey(page)) showUnavailable();
    });
  }
  function boot() {
    if (window.PRODUCT_CATALOG) applyHiddenBuiltins();
    document.addEventListener('productCatalogReady', applyHiddenBuiltins);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.MTR = {
    CATEGORIES: CATEGORIES, BY_SLUG: BY_SLUG, BUILTIN_PAGES: BUILTIN_PAGES,
    esc: esc, safeUrl: safeUrl, categoryOf: categoryOf, pageFor: pageFor, imagesOf: imagesOf, numOf: numOf,
    isOutOfStock: isOutOfStock, discountPct: discountPct, productsIn: productsIn, cardHtml: cardHtml,
    renderInto: renderInto, injectCss: injectCss, isHidden: isHidden
  };
})();
