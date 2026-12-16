'use strict';

const mode = document.querySelector('#mode');
const input = document.querySelector('#query');
const results = document.querySelector('#results');
const status = document.querySelector('#search-status');
const page = '/nagata/map/';
const normalize = value => value.normalize('NFKC').trim()
  .replace(/[ァ-ヶ]/gu, char => String.fromCharCode(char.charCodeAt(0) - 96));
const normalizeTown = value => normalize(value.replace(/鴬/g,'鶯').replace(/桧/g,'檜').replace(/塚/g,'塚').replace(/十一丁目/g,'11丁目').replace(/杤/gu, '栃').replace(/ヶ/gu, 'ケ')).replace(/[一二三四五六七八九十]丁目/gu,
  match => (('一二三四五六七八九十'.indexOf(match[0])) + 1) + '丁目');
const postalInput = /^〒?\s*(\d{3})[-ー−\s]?(\d{4})$/u;
const catalogs = new Map();

async function loadCatalog(detail) {
  if (!catalogs.has(detail)) {
    const suffix = detail ? '-detail' : '';
    const response = await fetch(page + 'data/28106' + suffix + '.json');
    if (!response.ok) throw new Error('検索データを取得できませんでした。');
    catalogs.set(detail, await response.json());
  }
  return catalogs.get(detail);
}

let request = 0;
async function search() {
  const current = ++request;
  const query = normalizeTown(input.value);
  const postal = query.match(postalInput)?.slice(1).join('');
  const detail = mode.value === 'detail';
  results.replaceChildren();
  if (!query) {
    status.textContent = '';
    return;
  }
  status.textContent = '検索しています。';
  try {
    const { catalog, readings, postalCodes, searchOnly = {} } = await loadCatalog(detail);
    if (request !== current) return;
    const matches = catalog.concat(Object.keys(searchOnly)).filter(name => postal
      ? postalCodes[name]?.some(entry => entry.code === postal)
      : normalizeTown(name).includes(query) || normalize(readings[name] || '').includes(query) || (name === '東尻池新町' && 'ひがししりいけしんまち'.includes(query)));
    for (const name of matches.slice(0, 35)) {
      const params = new URLSearchParams({ town: name });
      if (detail) params.set('mode', 'detail');
      const link = document.createElement(searchOnly[name] ? 'span' : 'a');
      if (!searchOnly[name]) link.href = page + '?' + params;
      link.textContent = readings[name] ? name + '（' + readings[name] + '）' : name;
      const item = document.createElement('li');
      item.append(link);
      for (const entry of postalCodes[name] || []) {
        if (postal && entry.code !== postal) continue;
        const code = document.createElement('span');
        code.className = 'result-postal';
        code.textContent = entry.code.slice(0, 3) + '-' + entry.code.slice(3)
          + (entry.qualifier ? '（' + entry.qualifier + '）' : '');
        item.append(code);
      }
      if (searchOnly[name]) item.append(' — ' + searchOnly[name]);
      results.append(item);
    }
    status.textContent = matches.length > 35 ? matches.length + '件のうち35件を表示しています。'
      : matches.length ? matches.length + '件見つかりました。' : '該当する町名や郵便番号が見つかりません。';
  } catch {
    if (request === current) status.textContent = '検索データを読み込めませんでした。';
  }
}
input.addEventListener('input', search);
mode.addEventListener('change', search);
