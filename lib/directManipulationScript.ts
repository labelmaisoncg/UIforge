/**
 * Direct Manipulation Script — Injected into preview iframe.
 * Provides: bounding box, resize handles, drag-to-move, measurement overlay, snap grid.
 */

export const DIRECT_MANIPULATION_SCRIPT = `
(function() {
  const HOVER_CLASS = '__uiforge-hover';
  const SELECTED_CLASS = '__uiforge-selected';
  const SNAP = 4;

  const style = document.createElement('style');
  style.textContent = \`
    .\${HOVER_CLASS} { outline: 2px solid #6366f1 !important; outline-offset: 2px !important; cursor: pointer !important; }
    .\${SELECTED_CLASS} { outline: 2px solid #10b981 !important; outline-offset: 2px !important; }
    .__cp-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; pointer-events: none; z-index: 2147483646; }
    .__cp-overlay * { pointer-events: auto; }
    .__cp-box { position: absolute; border: 2px solid #10b981; border-radius: 4px; box-sizing: border-box; }
    .__cp-handle { position: absolute; width: 10px; height: 10px; background: #10b981; border: 2px solid white; border-radius: 2px; cursor: nwse-resize; }
    .__cp-handle.n { top: -5px; left: 50%; margin-left: -5px; cursor: ns-resize; }
    .__cp-handle.s { bottom: -5px; left: 50%; margin-left: -5px; cursor: ns-resize; }
    .__cp-handle.e { right: -5px; top: 50%; margin-top: -5px; cursor: ew-resize; }
    .__cp-handle.w { left: -5px; top: 50%; margin-top: -5px; cursor: ew-resize; }
    .__cp-handle.ne { top: -5px; right: -5px; cursor: nesw-resize; }
    .__cp-handle.nw { top: -5px; left: -5px; cursor: nwse-resize; }
    .__cp-handle.se { bottom: -5px; right: -5px; cursor: nwse-resize; }
    .__cp-handle.sw { bottom: -5px; left: -5px; cursor: nesw-resize; }
    .__cp-measure { position: fixed; background: rgba(0,0,0,0.85); color: #10b981; padding: 4px 8px; border-radius: 4px; font: 11px monospace; z-index: 2147483647; pointer-events: none; }
    .__cp-drag { cursor: move !important; }
  \`;
  if (document.head) safeAppend(document.head, style);

  let hoverEl = null;
  let selectedEl = null;
  let overlay = null;
  let measureEl = null;

  function getClasses(el) {
    if (!el) return '';
    const c = el.className;
    return (c && typeof c === 'object' && 'baseVal' in c) ? c.baseVal : String(c || '');
  }

  function clearHover() {
    if (hoverEl) { hoverEl.classList.remove(HOVER_CLASS); hoverEl = null; }
  }

  function clearSelection() {
    if (selectedEl) {
      try { selectedEl.classList.remove(SELECTED_CLASS); } catch (_) {}
      selectedEl = null;
    }
    if (overlay?.parentNode) {
      try { overlay.parentNode.removeChild(overlay); } catch (_) {}
    }
    overlay = null;
    if (measureEl?.parentNode) {
      try { measureEl.parentNode.removeChild(measureEl); } catch (_) {}
    }
    measureEl = null;
  }

  function safeAppend(parent, child) {
    if (!parent || !child || !document.contains(parent)) return;
    try { parent.appendChild(child); } catch (_) {}
  }

  function safeRemove(parent, child) {
    if (!parent || !child || !parent.contains(child)) return;
    try { parent.removeChild(child); } catch (_) {}
  }

  function snap(v) { return Math.round(v / SNAP) * SNAP; }

  function pxToTw(px) {
    const map = { 0:0, 1:1, 2:2, 4:4, 8:8, 12:12, 16:16, 20:20, 24:24, 32:32, 40:40, 48:48, 56:56, 64:64, 80:80, 96:96, 128:128, 160:160, 192:192, 224:224, 256:256, 288:288, 320:320, 384:384 };
    const keys = Object.keys(map).map(Number).sort((a,b)=>a-b);
    let best = keys[0];
    for (const k of keys) { if (Math.abs(k - px) < Math.abs(best - px)) best = k; }
    return map[best];
  }

  function showMeasure(x, y, w, h) {
    if (!measureEl && document.body) {
      measureEl = document.createElement('div');
      measureEl.className = '__cp-measure';
      safeAppend(document.body, measureEl);
    }
    measureEl.textContent = w + ' × ' + h + ' px';
    measureEl.style.left = (x + 4) + 'px';
    measureEl.style.top = (y - 24) + 'px';
    measureEl.style.display = 'block';
  }

  function hideMeasure() {
    if (measureEl) measureEl.style.display = 'none';
  }

  function updateOverlay() {
    if (!selectedEl || !overlay || !document.contains(selectedEl)) return;
    const rect = selectedEl.getBoundingClientRect();
    const box = overlay.querySelector('.__cp-box');
    if (box) {
      box.style.left = rect.left + 'px';
      box.style.top = rect.top + 'px';
      box.style.width = rect.width + 'px';
      box.style.height = rect.height + 'px';
    }
  }

  function createOverlay(el) {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = '__cp-overlay';
    const rect = el.getBoundingClientRect();

    const box = document.createElement('div');
    box.className = '__cp-box';
    box.style.left = rect.left + 'px';
    box.style.top = rect.top + 'px';
    box.style.width = rect.width + 'px';
    box.style.height = rect.height + 'px';

    const handles = ['n','s','e','w','ne','nw','se','sw'];
    handles.forEach(h => {
      const handle = document.createElement('div');
      handle.className = '__cp-handle ' + h;
      handle.dataset.handle = h;
      handle.addEventListener('mousedown', function(ev) {
        ev.preventDefault();
        ev.stopPropagation();
        startResize(ev, h);
      });
      box.appendChild(handle);
    });

    overlay.appendChild(box);
    if (document.body) safeAppend(document.body, overlay);

    window.addEventListener('scroll', updateOverlay, true);

    function startResize(ev, handle) {
      var r = selectedEl.getBoundingClientRect();
      var startX = ev.clientX, startY = ev.clientY;
      var startW = r.width, startH = r.height;

      function onMove(e) {
        var dw = 0, dh = 0, dx = 0, dy = 0;
        if (handle.indexOf('e') >= 0) dw = e.clientX - startX;
        if (handle.indexOf('w') >= 0) { dw = startX - e.clientX; dx = e.clientX - startX; }
        if (handle.indexOf('s') >= 0) dh = e.clientY - startY;
        if (handle.indexOf('n') >= 0) { dh = startY - e.clientY; dy = e.clientY - startY; }
        var nw = Math.max(24, snap(startW + dw));
        var nh = Math.max(24, snap(startH + dh));
        selectedEl.style.width = nw + 'px';
        selectedEl.style.height = nh + 'px';
        if (dx !== 0 || dy !== 0) {
          var ml = parseFloat(selectedEl.style.marginLeft || '0') + dx;
          var mt = parseFloat(selectedEl.style.marginTop || '0') + dy;
          selectedEl.style.marginLeft = ml + 'px';
          selectedEl.style.marginTop = mt + 'px';
        }
        startX = e.clientX;
        startY = e.clientY;
        startW = nw;
        startH = nh;
        updateOverlay();
        var rr = selectedEl.getBoundingClientRect();
        showMeasure(rr.left, rr.top, Math.round(nw), Math.round(nh));
      }

      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        hideMeasure();
        var w = Math.round(selectedEl.offsetWidth);
        var h = Math.round(selectedEl.offsetHeight);
        selectedEl.style.width = '';
        selectedEl.style.height = '';
        selectedEl.style.marginLeft = '';
        selectedEl.style.marginTop = '';
        var rawClasses = getClasses(selectedEl);
        var classes = rawClasses.split(' ').filter(function(c){ return c !== SELECTED_CLASS && c !== HOVER_CLASS; }).join(' ').replace(/\\s+/g,' ').trim();
        window.parent.postMessage({
          type: 'CP_RESIZE',
          tagName: selectedEl.tagName ? selectedEl.tagName.toLowerCase() : 'div',
          oldClasses: classes,
          width: w,
          height: h
        }, '*');
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    }
  }

  document.addEventListener('mouseover', function(e) {
    const el = e.target;
    if (!el || el === document.body) return;
    clearHover();
    hoverEl = el;
    el.classList.add(HOVER_CLASS);
  }, true);

  document.addEventListener('mouseout', function(e) {
    if (e.target === hoverEl) clearHover();
  }, true);

  document.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    const el = e.target;
    if (!el || el === document.body || !document.contains(el)) return;
    if (el.classList.contains('__cp-handle') || el.classList.contains('__cp-box')) return;
    clearSelection();
    selectedEl = el;
    el.classList.add(SELECTED_CLASS);
    createOverlay(el);
    var rawClasses = getClasses(el);
    var classes = rawClasses.split(' ').filter(function(c){ return c !== SELECTED_CLASS && c !== HOVER_CLASS; }).join(' ').replace(/\\s+/g,' ').trim();
    const tag = el.tagName ? el.tagName.toLowerCase() : 'div';
    const text = (el.innerText || '').slice(0, 100);
    window.parent.postMessage({
      type: 'ELEMENT_SELECTED',
      tagName: tag,
      classes: classes,
      text: text
    }, '*');
  }, true);

  window.addEventListener('message', function(ev) {
    if (ev.data?.type === 'UIFORGE_DESELECT') clearSelection();
    if (ev.data?.type === 'PF_UPDATE_CLASSES') {
      var el = document.querySelector('.' + SELECTED_CLASS);
      if (el) {
        var nc = (ev.data.newClasses || '').trim();
        el.setAttribute('class', nc ? nc + ' ' + SELECTED_CLASS : SELECTED_CLASS);
        updateOverlay();
      }
    }
  });
})();
`;
