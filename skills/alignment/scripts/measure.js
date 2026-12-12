/*
 * alignment/measure.js
 *
 * Measures the rendered page at the current viewport size and returns a JSON report:
 *   centering  - things laid out to be centered, and how far off center they really are
 *   edges      - per visual frame (page, card, dialog...): the shared left/right edge,
 *                the gutter that produces it, and items that almost (but don't) line up
 *   overflowX  - horizontal page overflow, which makes everything look off center on mobile
 *
 * Usage: evaluate this whole file as an expression in the page (DevTools console,
 * a preview/evaluate tool, Playwright `page.evaluate(source)`). Set
 * `window.__ALIGN_ROOT = '<css selector>'` first to scope it to one component.
 * Run it once per screen width and compare the reports.
 */
(() => {
  const TOL = 1;        // px of rounding we ignore
  const NEAR = 12;      // an edge this close to the shared edge, but not on it, is a near miss
  const FRAME_REF = 32; // only compare to the frame's center when already this close to it

  const root = (window.__ALIGN_ROOT && document.querySelector(window.__ALIGN_ROOT)) || document.body;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'HEAD', 'BR', 'WBR']);
  const REPLACED = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'IFRAME', 'INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'PROGRESS', 'METER', 'OBJECT', 'EMBED']);

  const r1 = (n) => Math.round(n * 10) / 10;
  const px = (v) => parseFloat(v) || 0;
  const csOf = new Map();
  const cs = (el) => { let s = csOf.get(el); if (!s) { s = getComputedStyle(el); csOf.set(el, s); } return s; };
  const mid = (a, b) => (a + b) / 2;

  const alpha = (c) => {
    if (!c || c === 'transparent') return 0;
    let m = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/);
    if (m) return +m[1];
    m = c.match(/\/\s*([\d.]+%?)\s*\)$/);
    if (m) return parseFloat(m[1]) / (m[1].endsWith('%') ? 100 : 1);
    return 1;
  };
  const hasBorder = (s) => ['Top', 'Right', 'Bottom', 'Left'].some((d) => px(s[`border${d}Width`]) > 0 && s[`border${d}Style`] !== 'none' && alpha(s[`border${d}Color`]) > 0);
  const hasBox = (s) => alpha(s.backgroundColor) > 0 || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || hasBorder(s);

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    const s = cs(el);
    return s.visibility !== 'hidden' && px(s.opacity) > 0;
  };
  const alignOf = (s) => {
    const a = s.textAlign, rtl = s.direction === 'rtl';
    if (a === 'start' || a === '-webkit-auto') return rtl ? 'right' : 'left';
    if (a === 'end') return rtl ? 'left' : 'right';
    if (a === 'justify') return rtl ? 'right' : 'left';
    return a;
  };
  const isOut = (s) => s.position === 'absolute' || s.position === 'fixed';
  const inline = (s) => s.display.startsWith('inline') || s.display === 'contents';

  const label = (el) => {
    if (!el || el.nodeType !== 1) return '#text';
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const tid = el.getAttribute('data-testid');
    if (tid) s += `[data-testid="${tid}"]`;
    const cls = [...el.classList].slice(0, 4).join('.');
    if (cls) s += '.' + cls;
    const text = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ');
    if (text) s += ` "${text.slice(0, 32)}${text.length > 32 ? '…' : ''}"`;
    return s;
  };
  const where = (el) => {
    let a = el.parentElement;
    while (a && a !== document.body && !(a.id || /^(HEADER|NAV|MAIN|ASIDE|FOOTER|SECTION|ARTICLE|FORM|DIALOG)$/.test(a.tagName))) a = a.parentElement;
    return a && a !== document.body ? label(a).replace(/ ".*$/, '') : 'body';
  };

  // Content box, excluding scrollbars.
  const contentBox = (el) => {
    if (el === document.body || el === document.documentElement) {
      const w = document.documentElement.clientWidth, s = cs(el);
      return { left: px(s.paddingLeft), right: w - px(s.paddingRight), top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom };
    }
    const r = el.getBoundingClientRect(), s = cs(el);
    const left = r.left + el.clientLeft;
    const top = r.top + el.clientTop;
    return {
      left: left + px(s.paddingLeft),
      right: left + el.clientWidth - px(s.paddingRight),
      top: top + px(s.paddingTop),
      bottom: top + el.clientHeight - px(s.paddingBottom),
    };
  };
  const borderBox = (el) => {
    if (el === document.body || el === document.documentElement) {
      const r = el.getBoundingClientRect();
      return { left: 0, right: document.documentElement.clientWidth, top: r.top, bottom: r.bottom };
    }
    return el.getBoundingClientRect();
  };

  const textRect = (node) => {
    const t = node.textContent;
    const start = t.search(/\S/);
    if (start < 0) return null;
    const end = t.length - (t.match(/\s*$/)[0].length);
    const rg = document.createRange();
    rg.setStart(node, start);
    rg.setEnd(node, end);
    const b = rg.getBoundingClientRect();
    return b.width > 0 ? b : null;
  };

  // In-flow children (elements and non-empty text) with their visible rects.
  const flowKids = (el) => {
    const out = [];
    for (const n of el.childNodes) {
      if (n.nodeType === 1) {
        if (SKIP.has(n.tagName)) continue;
        const s = cs(n);
        if (s.display === 'none' || isOut(s) || !visible(n)) continue;
        out.push({ el: n, rect: n.getBoundingClientRect() });
      } else if (n.nodeType === 3) {
        const rect = textRect(n);
        if (rect) out.push({ el: null, rect });
      }
    }
    return out;
  };
  const union = (rs) => rs.reduce((a, r) => ({
    left: Math.min(a.left, r.left), right: Math.max(a.right, r.right),
    top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom),
  }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });

  // The nearest element that visibly frames this one (background, border or shadow), or the page.
  const frameOf = (el) => {
    let a = el;
    while (a && a !== root) {
      if (a.nodeType === 1 && hasBox(cs(a)) && a !== document.body) return a;
      a = a.parentElement;
    }
    return root;
  };

  const centering = [];
  const addCentering = (container, kind, axis, target, note) => {
    const box = contentBox(container);
    const offset = axis === 'x' ? mid(target.left, target.right) - mid(box.left, box.right)
                                : mid(target.top, target.bottom) - mid(box.top, box.bottom);
    let frameOffset = null, frame = null;
    const f = frameOf(container);
    const fb = borderBox(f);
    if (axis === 'x') {
      const fo = mid(target.left, target.right) - mid(fb.left, fb.right);
      if (Math.abs(fo) <= FRAME_REF) { frameOffset = r1(fo); frame = f === document.body ? 'page' : label(f); }
    } else if (f === container) {
      frameOffset = r1(mid(target.top, target.bottom) - mid(fb.top, fb.bottom));
      frame = label(f);
    }
    const off = Math.abs(offset) > TOL || (frameOffset !== null && Math.abs(frameOffset) > TOL);
    if (off) centering.push({ element: label(container), in: where(container), kind, axis, offset: r1(offset), frameOffset, frame, note: note || undefined });
  };

  const checkFlex = (el, s) => {
    const kids = flowKids(el);
    if (!kids.length) return;
    const row = s.flexDirection.startsWith('row');
    const main = row ? 'x' : 'y', cross = row ? 'y' : 'x';
    const u = union(kids.map((k) => k.rect));
    const maxCross = Math.max(...kids.map((k) => (row ? k.rect.height : k.rect.width)));
    const multiLine = s.flexWrap !== 'nowrap' && (row ? u.bottom - u.top : u.right - u.left) > maxCross + TOL;
    if (multiLine) return;
    if (/center/.test(s.justifyContent)) addCentering(el, 'flex justify-content:center', main, u);
    if (row && s.justifyContent === 'space-between' && kids.length === 3) {
      addCentering(el, 'space-between middle item', 'x', kids[1].rect, 'the middle item only lands in the center when both sides are equally wide; use grid-template-columns: 1fr auto 1fr');
    }
    for (const k of kids) {
      const self = k.el ? cs(k.el).alignSelf : 'auto';
      const align = self === 'auto' ? s.alignItems : self;
      if (/center/.test(align)) addCentering(el, 'flex align-items:center', cross, k.rect, k.el ? `child ${label(k.el)}` : 'text child');
    }
  };

  const checkGrid = (el, s) => {
    const kids = flowKids(el);
    if (!kids.length) return;
    const cols = s.gridTemplateColumns.split(' ').filter(Boolean).length;
    const rows = s.gridTemplateRows.split(' ').filter(Boolean).length;
    const u = union(kids.map((k) => k.rect));
    if (/center/.test(s.justifyContent)) addCentering(el, 'grid justify-content:center', 'x', u);
    if (/center/.test(s.alignContent)) addCentering(el, 'grid align-content:center', 'y', u);
    for (const k of kids) {
      const ks = k.el ? cs(k.el) : null;
      const js = ks && ks.justifySelf !== 'auto' ? ks.justifySelf : s.justifyItems;
      const as = ks && ks.alignSelf !== 'auto' ? ks.alignSelf : s.alignItems;
      if (cols === 1 && /center/.test(js)) addCentering(el, 'grid justify-items:center', 'x', k.rect, k.el ? `child ${label(k.el)}` : 'text child');
      if (rows === 1 && /center/.test(as)) addCentering(el, 'grid align-items:center', 'y', k.rect, k.el ? `child ${label(k.el)}` : 'text child');
    }
  };

  // text-align:center on a block holding inline content: every line should be centered.
  const checkTextLines = (el) => {
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const rects = [...rg.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
    if (!rects.length) return;
    rects.sort((a, b) => a.top - b.top);
    const lines = [];
    for (const r of rects) {
      const c = mid(r.top, r.bottom);
      const line = lines.find((l) => c >= l.top && c <= l.bottom);
      if (line) Object.assign(line, union([line, r])); else lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
    const box = contentBox(el);
    const offs = lines.map((l) => mid(l.left, l.right) - mid(box.left, box.right));
    const worst = lines[offs.reduce((bi, o, i) => (Math.abs(o) > Math.abs(offs[bi]) ? i : bi), 0)];
    const pseudo = ['::before', '::after'].some((p) => !/^(none|normal)$/.test(getComputedStyle(el, p).content));
    addCentering(el, `text-align:center (${lines.length} line${lines.length > 1 ? 's' : ''})`, 'x', worst,
      pseudo ? 'has ::before/::after content, which is not measured; confirm on a screenshot' : undefined);
  };

  const checkAutoMargins = (el, s) => {
    if (inline(s) || isOut(s) || !el.parentElement) return;
    const ps = cs(el.parentElement);
    if (ps.display.includes('flex') || ps.display.includes('grid')) return;
    const ml = px(s.marginLeft), mr = px(s.marginRight);
    if (ml > TOL && Math.abs(ml - mr) <= TOL && s.maxWidth !== 'none') addCentering(el.parentElement, 'margin-inline:auto', 'x', el.getBoundingClientRect(), `child ${label(el)}`);
  };

  const checkAbsolute = (el, s) => {
    const r = el.getBoundingClientRect();
    let cb;
    if (s.position === 'fixed') cb = { left: 0, right: document.documentElement.clientWidth, top: 0, bottom: document.documentElement.clientHeight };
    else {
      const op = el.offsetParent || document.documentElement;
      const b = op.getBoundingClientRect();
      cb = { left: b.left + op.clientLeft, right: b.left + op.clientLeft + op.clientWidth, top: b.top + op.clientTop, bottom: b.top + op.clientTop + op.clientHeight };
    }
    for (const axis of ['x', 'y']) {
      const [a, b] = axis === 'x' ? ['left', 'right'] : ['top', 'bottom'];
      const size = r[b] - r[a];
      const cc = mid(cb[a], cb[b]);
      const d = mid(r[a], r[b]) - cc;
      if (Math.abs(r[a] - cc) <= TOL && size > 4 && cb[b] - cb[a] > size * 1.5) {
        centering.push({ element: label(el), in: where(el), kind: `position:${s.position}`, axis, offset: r1(d), note: `starts exactly at the center: ${axis === 'x' ? 'left' : 'top'}: 50% without translate(-50%)` });
      } else if (Math.abs(d) > TOL && Math.abs(d) <= 8 && r[a] - cb[a] > TOL && cb[b] - r[b] > TOL) {
        centering.push({ element: label(el), in: where(el), kind: `position:${s.position}`, axis, offset: r1(d), note: 'almost centered in its containing block' });
      }
    }
  };

  // ---------- edges ----------
  const frames = new Map(); // frame element -> items
  const LANDMARK_FRAME = (el) => el.tagName === 'DIALOG' || el.getAttribute('role') === 'dialog';
  const isFrame = (el, s) => {
    if (el === root) return true;
    if (LANDMARK_FRAME(el) || isOut(s)) return true;
    const r = el.getBoundingClientRect();
    return hasBox(s) && r.width >= 120 && r.height >= 32;
  };
  const itemsOf = (f) => { let a = frames.get(f); if (!a) { a = []; frames.set(f, a); } return a; };

  // Declared spacing between an item's visual edge and its frame's border edge (padding,
  // border, margin), ignoring margins that only center a max-width container.
  const declaredGutter = (item, frame, side, includeOwn) => {
    const S = side === 'left' ? 'Left' : 'Right';
    let sum = 0;
    for (let a = item; a && a !== frame.parentElement; a = a.parentElement) {
      const s = cs(a);
      const centeringMargins = s.maxWidth !== 'none' && Math.abs(px(s.marginLeft) - px(s.marginRight)) <= TOL;
      if (a !== frame && !centeringMargins) sum += px(s[`margin${S}`]);
      if (a !== item || includeOwn) sum += px(s[`padding${S}`]) + px(s[`border${S}Width`]);
      if (a === frame) break;
    }
    return sum;
  };

  // checksOnly: inside a text block, still run the centering checks on inline buttons,
  // badges and positioned children, but don't add them as edge items.
  const walk = (el, frame, checksOnly = false) => {
    for (const n of el.childNodes) {
      if (checksOnly && n.nodeType !== 1) continue;
      if (n.nodeType === 3) {
        // Bare text sitting next to block children.
        if (el.children.length && [...el.children].some((c) => !inline(cs(c)))) {
          const rect = textRect(n);
          if (rect) itemsOf(frame).push({ el, rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }, kind: 'text', align: alignOf(cs(el)), own: true });
        }
        continue;
      }
      if (n.nodeType !== 1 || SKIP.has(n.tagName)) continue;
      const s = cs(n);
      if (s.display === 'none') continue;
      if (s.display === 'contents') { walk(n, frame, checksOnly); continue; }
      if (!visible(n)) continue;

      // centering checks for every visible container
      if (s.display.includes('flex')) checkFlex(n, s);
      else if (s.display.includes('grid')) checkGrid(n, s);
      if (isOut(s)) checkAbsolute(n, s);
      else checkAutoMargins(n, s);

      const r = n.getBoundingClientRect();
      const replaced = REPLACED.has(n.tagName.toUpperCase()) || n.getAttribute('role') === 'button';
      const blockChildren = [...n.children].some((c) => !SKIP.has(c.tagName) && !inline(cs(c)) && !isOut(cs(c)));
      const hasText = [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());

      const inlineKids = [...n.children].some((c) => !SKIP.has(c.tagName) && !isOut(cs(c)) && inline(cs(c)));
      const textual = !blockChildren && (hasText || inlineKids) && s.display !== 'inline';
      if (/center/.test(s.textAlign) && textual && !/flex|grid/.test(s.display) && (n.tagName === 'BUTTON' || !REPLACED.has(n.tagName.toUpperCase()))) checkTextLines(n);

      if (checksOnly) {
        if (isOut(s) && !replaced) walk(n, n); else walk(n, frame, true);
        continue;
      }

      if (!replaced && isFrame(n, s)) {
        if (!isOut(s)) itemsOf(frame).push({ el: n, rect: r, kind: 'box', align: 'box' });
        if (textual && !s.display.includes('flex') && !s.display.includes('grid')) {
          const b = contentBox(n);
          itemsOf(n).push({ el: n, rect: { left: b.left, right: b.right, top: b.top, bottom: b.bottom }, kind: 'text', align: alignOf(s), own: true, self: true });
          walk(n, n, true);
        } else walk(n, n);
      } else if (replaced || (hasBox(s) && !isOut(s))) {
        if (!isOut(s)) itemsOf(frame).push({ el: n, rect: r, kind: 'box', align: 'box' });
      } else if (textual && !inline(s)) {
        const b = contentBox(n);
        itemsOf(frame).push({ el: n, rect: { left: b.left, right: b.right, top: r.top, bottom: r.bottom }, kind: 'text', align: alignOf(s), own: true });
        walk(n, frame, true);
      } else {
        walk(n, frame);
      }
    }
  };
  if (root !== document.body) { const s = cs(root); if (s.display.includes('flex')) checkFlex(root, s); else if (s.display.includes('grid')) checkGrid(root, s); }
  walk(root, root);

  const vw = document.documentElement.clientWidth;
  const edges = [];
  for (const [f, items] of frames) {
    const fb = borderBox(f);
    const usable = items.filter((i) => i.rect.right > 0 && i.rect.left < vw && i.rect.left >= fb.left - TOL && i.rect.right <= fb.right + TOL);
    const overlapsY = (a, b) => Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top) > 4;
    const fullBleedL = (i) => Math.abs(i.rect.left - fb.left) <= TOL;
    const fullBleedR = (i) => Math.abs(i.rect.right - fb.right) <= TOL;
    const lefts = usable.filter((i) => i.align !== 'center' && i.align !== 'right' && !fullBleedL(i) && !usable.some((o) => o !== i && overlapsY(o, i) && o.rect.right <= i.rect.left + TOL));
    const reachesParentEnd = (i) => i.self || i.el.parentElement && Math.abs(i.rect.right - contentBox(i.el.parentElement).right) <= TOL;
    const rights = usable.filter((i) => (i.kind === 'box' || i.align === 'right' || reachesParentEnd(i)) && !fullBleedR(i) && !usable.some((o) => o !== i && overlapsY(o, i) && o.rect.left >= i.rect.right - TOL));
    if (!lefts.length && !rights.length) continue;

    const histogram = (list, side) => {
      const m = new Map();
      for (const i of list) { const k = Math.round(side === 'left' ? i.rect.left - fb.left : fb.right - i.rect.right); m.set(k, (m.get(k) || 0) + 1); }
      return [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    };
    const report = { el: f, frame: f === document.body ? 'page' : label(f), in: f === document.body ? '' : where(f), frameWidth: r1(fb.right - fb.left) };
    const nearMisses = [];
    for (const [side, list] of [['left', lefts], ['right', rights]]) {
      if (!list.length) continue;
      const h = histogram(list, side);
      const edge = h[0][0];
      const anchor = list.find((i) => Math.round(side === 'left' ? i.rect.left - fb.left : fb.right - i.rect.right) === edge);
      report[side] = {
        edge,                      // distance from the frame's border edge to the shared edge
        gutter: r1(declaredGutter(anchor.el, f, side, anchor.own)), // the part of it that is declared padding/margin
        otherEdges: h.slice(1, 5).map(([x, n]) => `${x}px ×${n}`),
      };
      for (const i of list) {
        const d = (side === 'left' ? i.rect.left - fb.left : fb.right - i.rect.right) - edge;
        if (Math.abs(d) > TOL && Math.abs(d) <= NEAR) nearMisses.push({ element: label(i.el), in: where(i.el), side, delta: r1(d) });
      }
    }
    if (report.left && report.right && Math.abs(report.left.gutter - report.right.gutter) > TOL) report.asymmetric = true;
    if (nearMisses.length) report.nearMisses = nearMisses.slice(0, 20);
    edges.push(report);
  }
  // A frame that spans its parent frame edge to edge (a full-width header, band or section)
  // should put its content on the parent's edge: margins are owned higher up.
  const reportOf = new Map(edges.map((e) => [e.el, e]));
  for (const e of edges) {
    if (e.el === root || isOut(cs(e.el))) continue;
    const parent = frameOf(e.el.parentElement);
    const pe = reportOf.get(parent);
    if (!pe) continue;
    const fb = borderBox(e.el), pb = borderBox(parent);
    if (Math.abs(fb.left - pb.left) > TOL || Math.abs(fb.right - pb.right) > TOL) continue;
    for (const side of ['left', 'right']) {
      const diff = e[side] && pe[side] ? Math.abs(e[side].edge - pe[side].edge) : 0;
      if (diff > TOL && diff <= FRAME_REF) {
        (e.parentMismatch ||= []).push({ side, edge: e[side].edge, parentFrame: pe.frame, parentEdge: pe[side].edge });
      }
    }
  }
  for (const e of edges) delete e.el;
  edges.sort((a, b) => (b.parentMismatch ? 1 : 0) - (a.parentMismatch ? 1 : 0) || (b.nearMisses?.length || 0) - (a.nearMisses?.length || 0) || (b.asymmetric ? 1 : 0) - (a.asymmetric ? 1 : 0));

  // ---------- horizontal overflow ----------
  const overflowX = Math.max(0, document.documentElement.scrollWidth - vw);
  const overflowing = [];
  if (overflowX > 0) {
    for (const el of document.body.querySelectorAll('*')) {
      if (SKIP.has(el.tagName) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + TOL || r.left < -TOL) {
        let p = el.parentElement, clipped = false;
        for (; p && p !== document.body; p = p.parentElement) { if (cs(p).overflowX !== 'visible') { clipped = true; break; } }
        if (!clipped) overflowing.push({ element: label(el), in: where(el), right: r1(r.right), left: r1(r.left) });
      }
      if (overflowing.length >= 8) break;
    }
  }

  centering.sort((a, b) => Math.max(Math.abs(b.offset), Math.abs(b.frameOffset || 0)) - Math.max(Math.abs(a.offset), Math.abs(a.frameOffset || 0)));
  return {
    viewport: { width: vw, height: document.documentElement.clientHeight },
    root: root === document.body ? 'body' : label(root),
    tolerancePx: TOL,
    overflowX: overflowX ? { by: overflowX, offenders: overflowing } : 0,
    centering: centering.slice(0, 60),
    edges: edges.slice(0, 40),
  };
})();
