// Fetches Food_Products from Firestore and exposes:
//   window.PRODUCT_CATALOG     -- { FP01: {productId, name, isAvailable, isStockAvailable, ...}, ... } (isAvailable=1 only)
//   window.PRODUCT_CATALOG_ALL -- all products including unavailable
//   window.PRODUCT_ID_MAP      -- { "Natural Baby Food Mix": "FP01", ... }
//   window.getProductId(name)  -- productId for a name, current or an old one ('' if unknown). ONLY for old records that
//                                 never stored a productId; everything else must key on productId.
//   window.getProductName(id)  -- current catalog name for a productId ('' if unknown)
//   window.LEGACY_PRODUCT_NAMES -- names the three original products have had, by productId
//   window.PRODUCT_CATALOG_FALLBACK -- true only when the live list could not be loaded and the built-in 3 are used

(function () {
  const PROJECT_ID = 'maathruthva';
  const CACHE_KEY  = 'mtr_product_catalog';
  const CACHE_TTL  = 30 * 1000; // 30 seconds

  // Names the three original products have had. Orders, carts and reviews saved before product IDs were stored only have a
  // name; this lets them be matched to a product. New products need no entry: their orders carry the productId.
  var LEGACY = {
    'Natural Baby Food Mix': 'FP01', 'Natural Baby Starter Mix': 'FP01', 'Baby Starter Cereal': 'FP01',
    'Growth Mix': 'FP02', 'Natural Baby Growth Mix': 'FP02', 'Baby Growth Cereal': 'FP02',
    'Daily Millet Mix': 'FP03', 'Natural Baby Millet Mix': 'FP03', 'Baby Millet Cereal': 'FP03'
  };
  var allNames = {}, namesById = {};   // filled from the live catalog (every product, hidden ones too)
  function stripSuffix(n) { return String(n || '').replace(/\s*\([^)]*\)\s*$/, '').trim(); }
  // Defined immediately (not after the catalog loads) so cart pages can read old saved lines straight away.
  window.LEGACY_PRODUCT_NAMES = LEGACY;
  window.getProductId = function (name) {
    var n = String(name || '').trim(), s = stripSuffix(n);
    return allNames[n] || LEGACY[n] || allNames[s] || LEGACY[s] || '';
  };
  window.getProductName = function (id) { return namesById[id] || ''; };

  function fsVal(v) {
    if (!v) return undefined;
    if (v.stringValue  !== undefined) return v.stringValue;
    if (v.integerValue !== undefined) return Number(v.integerValue);
    if (v.doubleValue  !== undefined) return Number(v.doubleValue);
    if (v.booleanValue !== undefined) return v.booleanValue;
    // Lists (tags, features, images) are saved by the admin panel as arrays of text.
    if (v.arrayValue   !== undefined) return (v.arrayValue.values || []).map(fsVal);
    return undefined;
  }

  function applyData(docs) {
    const catalog    = {};
    const catalogAll = [];
    const idMap      = {};
    docs.forEach(function (d) {
      const f   = d.fields || {};
      const pid = (f.productId && f.productId.stringValue) || d.name.split('/').pop();
      // Build entry with ALL Firestore fields
      const entry = { productId: pid };
      Object.keys(f).forEach(function (key) { entry[key] = fsVal(f[key]); });
      catalogAll.push(entry);
      // Only add to PRODUCT_CATALOG if isAvailable == 1
      const isAvailable = f.isAvailable && (f.isAvailable.integerValue == 1 || f.isAvailable.booleanValue === true);
      if (!isAvailable) return;
      const name = entry.name || '';
      catalog[pid] = entry;
      if (name) idMap[name] = pid;
    });
    window.PRODUCT_CATALOG     = catalog;
    window.PRODUCT_CATALOG_ALL = catalogAll;
    window.PRODUCT_ID_MAP      = idMap;
    allNames = {}; namesById = {};
    catalogAll.forEach(function (e) { if (e.name) { allNames[e.name] = e.productId; namesById[e.productId] = e.name; } });
    document.dispatchEvent(new Event('productCatalogReady'));
  }

  // Try cache first
  try {
    const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.ts && (Date.now() - cached.ts) < CACHE_TTL && cached.docs) {
      applyData(cached.docs);
      return;
    }
  } catch (e) {}

  // Fetch from Firestore REST API
  var url = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID +
            '/databases/(default)/documents/Food_Products?pageSize=300';  // default page size is 20
  fetch(url)
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) {
      var docs = (data.documents || []);
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), docs: docs })); } catch (e) {}
      applyData(docs);
    })
    .catch(function (e) {
      console.warn('Product catalog fetch failed, using fallback:', e);
      window.PRODUCT_CATALOG_FALLBACK = true;
      applyData([
        { name: 'projects/maathruthva/databases/(default)/documents/Food_Products/FP01', fields: { productId: { stringValue: 'FP01' }, name: { stringValue: 'Natural Baby Food Mix' }, isAvailable: { integerValue: '1' }, isStockAvailable: { integerValue: '1' } } },
        { name: 'projects/maathruthva/databases/(default)/documents/Food_Products/FP02', fields: { productId: { stringValue: 'FP02' }, name: { stringValue: 'Growth Mix' },            isAvailable: { integerValue: '1' }, isStockAvailable: { integerValue: '1' } } },
        { name: 'projects/maathruthva/databases/(default)/documents/Food_Products/FP03', fields: { productId: { stringValue: 'FP03' }, name: { stringValue: 'Daily Millet Mix' },      isAvailable: { integerValue: '1' }, isStockAvailable: { integerValue: '0' } } },
      ]);
    });
})();