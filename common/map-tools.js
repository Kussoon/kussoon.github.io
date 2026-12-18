(() => {
  const atlas = document.querySelector('#atlas');
  const map = atlas || document.querySelector('#map');
  const stage = map.parentElement;
  stage.classList.add('map-stage');
  stage.insertAdjacentHTML('beforeend', `<button class="full" id="fullscreen" type="button">全画面</button>
<div class="zoom-slider-slot"><button id="zoomIn" type="button" aria-label="地図を拡大">＋</button><div class="zoom-slider-track"><span class="zoom-slider-thumb" aria-hidden="true"></span><div id="zoomSlider" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="地図の拡大縮小" aria-orientation="vertical"></div></div><button id="zoomOut" type="button" aria-label="地図を縮小">−</button></div>
<div class="map-buttons" aria-label="地図操作">
<div class="pair"><button id="larger" type="button"><span>文字</span><span>＋</span></button><button id="smaller" type="button"><span>文字</span><span>−</span></button></div>
<button id="size" type="button">文字
100
％</button>
<button id="reading" type="button" aria-pressed="false">よみ
がな
OFF</button>
<button id="anchorMode" type="button" aria-pressed="false" title="ラベルの配置" hidden tabindex="-1" aria-hidden="true">配置：現行SVG</button>
</div>`);
  const byId = id => document.getElementById(id);
  const readings = JSON.parse(byId('map-readings').textContent);
  const leaflet = map.leafletMap;
  let percent = 100;
  let kana = false;
  let scale = 1;
  let setScale;
  let resize = () => {};
  const slider = KussoonTownMapZoomSlider.install({
    element: byId('zoomSlider'),
    onStart() {},
    onChange: value => setScale(40 ** (value / 100))
  });
  function sync(value) {
    scale = value;
    slider.setValue(100 * Math.log(value) / Math.log(40));
  }
  function updateLabels() {
    stage.style.setProperty('--text-scale', percent / 100);
    for (const label of map.querySelectorAll(leaflet ? '.town-label' : 'text')) {
      const name = label.dataset.original || label.textContent.trim();
      label.dataset.original = name;
      const text = kana && readings[name] ? readings[name] : name;
      if (label.textContent !== text) label.textContent = text;
      if (!leaflet) {
        label.style.removeProperty('font-size');
        const size = label.dataset.baseSize || getComputedStyle(label).fontSize;
        const factor = atlas ? scale ** -0.65 : 1;
        label.style.fontSize = parseFloat(size) * percent / 100 * factor + 'px';
        if (atlas) label.style.strokeWidth = parseFloat(size) * factor * 0.2 + 'px';
      }
    }
    byId('size').textContent = '文字\n' + percent + '\n％';
  }
  if (atlas) {
    const layer = document.createElementNS(atlas.namespaceURI, 'g');
    layer.append(...atlas.childNodes);
    atlas.append(layer);
    for (const label of atlas.querySelectorAll('text')) {
      label.dataset.baseSize = getComputedStyle(label).fontSize;
    }
    const svg = d3.select(atlas);
    const bounds = atlas.viewBox.baseVal;
    const zoom = d3.zoom().scaleExtent([1,40])
      .translateExtent([[bounds.x,bounds.y],[bounds.x+bounds.width,bounds.y+bounds.height]])
      .on('zoom', event => {
        layer.setAttribute('transform',event.transform);
        const changed = scale !== event.transform.k;
        sync(event.transform.k);
        if (changed) updateLabels();
      });
    svg.call(zoom).on('dblclick.zoom',null);
    setScale = value => svg.call(zoom.scaleTo,value);
  } else if (leaflet) {
    const minimum = () => leaflet.getMinZoom();
    const range = () => leaflet.getMaxZoom() - minimum();
    setScale = value => leaflet.setZoom(minimum()+range()*Math.log(value)/Math.log(40),{animate:false});
    const refresh = () => {
      sync(40 ** ((leaflet.getZoom()-minimum())/range()));
      updateLabels();
    };
    leaflet.on('zoomend', refresh);
    leaflet.whenReady(refresh);
    new MutationObserver(updateLabels).observe(map.querySelector('.leaflet-tooltip-pane'),{childList:true});
    resize = () => leaflet.invalidateSize({animate:false});
  } else {
    const width = map.viewBox.baseVal.width;
    setScale = value => map.scaleBy(scale/value);
    new MutationObserver(() => {
      sync(width/map.viewBox.baseVal.width);
      updateLabels();
    }).observe(map,{attributes:true,attributeFilter:['viewBox']});
    resize = () => map.scaleBy(1);
    for (const id of ['plus','minus']) byId(id).style.display = 'none';
  }
  byId('zoomIn').onclick = () => setScale(Math.min(40,scale*2));
  byId('zoomOut').onclick = () => setScale(Math.max(1,scale/2));
  byId('larger').onclick = () => { percent = Math.min(200,percent+25); updateLabels(); };
  byId('smaller').onclick = () => { percent = Math.max(75,percent-25); updateLabels(); };
  byId('size').onclick = () => { percent = 100; updateLabels(); };
  byId('reading').onclick = () => {
    kana = !kana;
    byId('reading').textContent = 'よみ\nがな\n' + (kana ? 'ON' : 'OFF');
    byId('reading').setAttribute('aria-pressed',String(kana));
    updateLabels();
  };
  function fullscreen(active) {
    stage.classList.toggle('fullscreen',active);
    byId('fullscreen').textContent = active ? '戻る' : '全画面';
    requestAnimationFrame(resize);
  }
  byId('fullscreen').onclick = () => fullscreen(!stage.classList.contains('fullscreen'));
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape') fullscreen(false);
  });
  new ResizeObserver(() => {
    stage.style.setProperty('--control-height',stage.querySelector('.map-buttons').offsetHeight+'px');
  }).observe(stage.querySelector('.map-buttons'));
  updateLabels();
})();
