// Вкладка Jarvis: стан підпроєкту. Дані пише jarvis/site/build_site.py у гілку jarvis-data,
// щоб не заважати снапшотам у main; data/jarvis.json лишається запасною копією.
const JV_SOURCES = [
  'https://raw.githubusercontent.com/dudkastanislav-powertrading/e-power-frontend/jarvis-data/jarvis.json',
  './data/jarvis.json',
];
const JV_NODE = { ok: 'Дані є', partial: 'Частково', code: 'Код є, без калібрування', stop: 'Стоїть', todo: 'Ще не почато' };
const JV_VERDICT = { yes: 'Прийнято', no: 'Не беремо', later: 'Відкладено' };
const JV_ZONES = ['HU', 'RO', 'BG', 'DE-LU'];
const JV_SPREADS = ['HU-DE', 'HU-RO', 'RO-BG'];
const jvEsc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jvNum = v => (v === '' || v == null || !isFinite(v)) ? '—' : Number(v).toFixed(1).replace('.', ',');
const jvDay = s => s.split('-').reverse().join('.');

function jvTable(rows, cols, name) {
  return `<div class="jv-scroll"><table class="jv-table"><thead><tr><th>MAE, €/MWh</th>${cols.map(c => `<th>${jvEsc(c.replace(/-(?=DE$|RO$|BG$)/, '−'))}</th>`).join('')}</tr></thead><tbody>`
    + rows.map(r => `<tr><td>${jvEsc(name(r))}</td>${cols.map(c => `<td>${jvNum(r[c])}</td>`).join('')}</tr>`).join('') + '</tbody></table></div>';
}

function jvAccuracy(d) {
  if (d.accuracy) {
    const rows = Object.entries(d.accuracy.models).map(([m, v]) => ({ m, ...v }));
    return `<p class="jv-mut">Приховані тижні, ${jvEsc(d.accuracy.period)}, днів: ${jvEsc(d.accuracy.days)}. Менше означає краще.</p>
      <h4>Рівень ціни</h4>${jvTable(rows, JV_ZONES, r => r.m)}<h4>Спреди</h4>${jvTable(rows, JV_SPREADS, r => r.m)}`;
  }
  return `<p class="jv-empty">Точність Jarvis ще не рахувалася. Порівняння з hybrid і unified з'явиться після прогонів на прихованих тижнях, окремо для рівня і спредів.</p>`;
}

const jvOf = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };

function jvLog(rows) {
  return `<ul class="jv-log">${rows.map(r => `
    <li data-v="${r.verdict}"><div class="jv-mut">${jvEsc(jvDay(r.date))} · ${jvEsc(r.role)}</div>
    <div><b>${jvEsc(r.what)}</b><p>${jvEsc(r.numbers)}</p></div>
    <div><span class="jv-chip jv-v-${r.verdict}">${JV_VERDICT[r.verdict]}</span><p>${jvEsc(r.decision)}</p></div></li>`).join('')}</ul>`;
}

export function renderJarvis(root, d, now = new Date()) {
  if (root._jv) root._jv.disconnect();
  const upd = new Date(d.generated_at), days = Math.floor((now - upd) / 864e5);
  const when = upd.toLocaleString('uk-UA', { timeZone: 'Europe/Zagreb', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const nodes = {}, layerOf = {};
  d.layers.forEach((l, i) => l.nodes.forEach(n => { nodes[n.id] = n; layerOf[n.id] = i; }));
  const st = d.stages.map(s => ({ ...s, n: s.tasks.filter(t => t.done).length, all: s.tasks.length }));
  const cur = Math.max(0, st.findIndex(s => s.n < s.all));
  const done = st.reduce((a, s) => a + s.n, 0), all = st.reduce((a, s) => a + s.all, 0);
  const blocks = d.problems.filter(p => p.level === 'block').length, risks = d.problems.length - blocks;
  const bad = id => d.problems.filter(p => p.node === id);
  const active = st.map((s, i) => i).filter(i => st[i].n > 0 && st[i].n < st[i].all);
  const nowTxt = active.length > 1 ? `Етапи ${active[0] + 1}–${active[active.length - 1] + 1} з ${st.length}` : `Етап ${cur + 1} з ${st.length}`;
  const cnt = v => d.journal.filter(r => r.verdict === v).length;

  root.innerHTML = `
    <header class="jv-head"><h2>Jarvis</h2>
      <p class="jv-mut${days >= 2 ? ' jv-stale' : ''}">Оновлено ${jvEsc(when)}${days >= 2 ? `, ${days} дн. тому` : ''}</p></header>
    <p class="jv-lead">${jvEsc(d.headline)}</p>
    <nav class="jv-nav" aria-label="Розділи Jarvis">
      <button type="button" data-go="plan"><b>${nowTxt}</b><span>зроблено ${done} з ${all} пунктів плану</span></button>
      <button type="button" data-go="map"><b>Схема даних</b><span>${d.edges.filter(e => e[2] === 'flow').length} потоків іде, ${d.edges.filter(e => e[2] === 'stop').length} стоїть</span></button>
      <button type="button" data-go="prob"><b class="${blocks ? 'jv-red' : ''}">${blocks ? `${blocks} ${jvOf(blocks, 'блокер', 'блокери', 'блокерів')}` : 'Блокерів немає'}</b><span>${risks} ${jvOf(risks, 'ризик', 'ризики', 'ризиків')} для точності</span></button>
      <button type="button" data-go="acc"><b>${d.accuracy ? 'Точність' : 'Точності ще немає'}</b><span>${d.accuracy ? 'приховані тижні' : 'після бектесту'}</span></button>
      <button type="button" data-go="log"><b>Журнал</b><span>${d.journal.length} ${jvOf(d.journal.length, 'перевірка', 'перевірки', 'перевірок')}</span></button>
    </nav>

    <section data-sec="plan"><h3>Де ми зараз</h3>
      <ol class="jv-rail">${st.map((s, i) => `
        <li class="${s.n === s.all ? 'is-done' : s.n ? 'is-on' : ''}"><button type="button" data-st="${i}" aria-expanded="false">
          <i style="--p:${(s.n / s.all * 100).toFixed(0)}%"></i><b>${i + 1}. ${jvEsc(s.title)}</b>
          <span>${s.n} з ${s.all} · ${jvEsc(s.when)}</span></button></li>`).join('')}</ol>
      <div class="jv-tasks" aria-live="polite"></div>
      <p class="jv-next"><b>Наступний крок.</b> ${jvEsc(d.next)}</p></section>

    <section data-sec="map"><h3>Звідки йдуть дані й де вони стоять</h3>
      <div class="jv-key"><span><i class="k-flow"></i>дані йдуть</span><span><i class="k-stop"></i>стоять</span><span><i class="k-later"></i>ще не під'єднано</span><span><i class="k-bad">!</i>зупиняє роботу</span><span><i class="k-bad k-risk">!</i>ризик для точності</span></div>
      <p class="jv-mut jv-tip">Натисни на вузол, щоб побачити його шлях і деталі.</p>
      <div class="jv-map"><svg aria-hidden="true"></svg>${d.layers.map((l, i) => `
        <div class="jv-layer" data-l="${i}"><h4>${jvEsc(l.title)}</h4><div class="jv-nodes">${l.nodes.map(n => `
          <button type="button" class="jv-node n-${n.status}" data-n="${jvEsc(n.id)}" aria-pressed="false" aria-label="${jvEsc(n.name)}: ${JV_NODE[n.status]}${bad(n.id).length ? ', є проблема' : ''}">
            <b>${jvEsc(n.name)}</b><span>${jvEsc(n.sub)}</span>${bad(n.id).length ? `<em class="${bad(n.id).some(p => p.level === 'block') ? '' : 'k-risk'}">!</em>` : ''}</button>`).join('')}</div></div>`).join('')}
      </div><div class="jv-detail" hidden></div></section>

    <section data-sec="prob"><h3>Де проблеми</h3><ul class="jv-prob">${d.problems.map(p => `
      <li class="p-${p.level}"><div><span class="jv-chip">${p.level === 'block' ? 'Зупиняє роботу' : 'Ризик для точності'}</span><b>${jvEsc(p.title)}</b></div>
      <p>${jvEsc(p.why)}</p><p><b>Що робимо:</b> ${jvEsc(p.fix)}</p>
      <button type="button" class="jv-link" data-show="${jvEsc(p.node)}">Показати на схемі: ${jvEsc(nodes[p.node].name)}</button></li>`).join('')}</ul></section>

    <section data-sec="acc"><h3>Точність</h3>${jvAccuracy(d)}</section>

    <section data-sec="log"><h3>Журнал перевірок</h3>
      <div class="jv-filter" role="group" aria-label="Рішення"><button type="button" data-v="" aria-pressed="true">Усі ${d.journal.length}</button>
        ${['yes', 'later', 'no'].map(v => `<button type="button" data-v="${v}" aria-pressed="false">${JV_VERDICT[v]} ${cnt(v)}</button>`).join('')}</div>
      <p class="jv-mut">Тестів змін на історії: ${d.lab.tests}${d.lab.tests ? `, залишено: ${d.lab.kept}` : ''}.</p>
      ${jvLog(d.journal)}
      ${d.queue.length ? `<h4>Що шукаємо далі</h4><ol class="jv-queue">${d.queue.map(q => `<li>${jvEsc(q)}</li>`).join('')}</ol>` : ''}</section>`;

  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const goTo = el => { const bar = document.querySelector('.topbar'); el.style.scrollMarginTop = (bar ? bar.offsetHeight : 0) + 12 + 'px'; el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); };
  const map = $('.jv-map'), svg = map.querySelector('svg'), det = $('.jv-detail');
  const narrow = () => getComputedStyle(map).flexDirection === 'column';
  let sel = null;

  // Шлях вузла: усе, з чого він живиться, і все, куди веде.
  const walk = (id, a, b, seen = new Set()) => { d.edges.forEach(e => { if (e[a] === id && !seen.has(e[b])) { seen.add(e[b]); walk(e[b], a, b, seen); } }); return seen; };

  function draw() {
    const R = map.getBoundingClientRect(); if (!R.width) return;
    svg.setAttribute('width', R.width); svg.setAttribute('height', R.height); svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
    const box = el => { const r = el.getBoundingClientRect(); return { l: r.left - R.left, r: r.right - R.left, t: r.top - R.top, b: r.bottom - R.top, x: (r.left + r.right) / 2 - R.left, y: (r.top + r.bottom) / 2 - R.top }; };
    const el = id => map.querySelector(`[data-n="${id}"]`);
    const path = sel ? new Set([sel, ...walk(sel, 1, 0), ...walk(sel, 0, 1)]) : null;
    let out = '';
    if (narrow()) {
      // Телефон: між сусідніми рядами одна стрілка на кожен стан потоку, з кількістю.
      const L = $$('.jv-layer').map(box);
      const gap = {};
      d.edges.forEach(e => { const g = Math.min(layerOf[e[1]], L.length - 1); if (layerOf[e[0]] === layerOf[e[1]]) return; if (path && !(path.has(e[0]) && path.has(e[1]))) return; (gap[g] = gap[g] || { flow: 0, stop: 0, later: 0 })[e[2]]++; });
      Object.entries(gap).forEach(([g, c]) => {
        const ks = ['flow', 'stop', 'later'].filter(k => c[k]), y0 = L[g - 1].b + 3, y1 = L[g].t - 4;
        ks.forEach((k, i) => { const x = R.width * (i + 1) / (ks.length + 1); out += `<path class="e-${k}" d="M${x} ${y0}V${y1 - 5}"/><path class="a-${k}" d="M${x - 5} ${y1 - 6}h10l-5 7z"/><text x="${x + 11}" y="${(y0 + y1) / 2 + 4}">${c[k]}</text>`; });
      });
    } else {
      const inn = {}, outn = {};
      const same = e => layerOf[e[0]] === layerOf[e[1]];
      const E = d.edges.filter(e => !same(e));
      E.forEach(e => { (outn[e[0]] = outn[e[0]] || []).push(e); (inn[e[1]] = inn[e[1]] || []).push(e); });
      const by = i => (a, b) => box(el(a[i])).y - box(el(b[i])).y;
      Object.values(outn).forEach(v => v.sort(by(1))); Object.values(inn).forEach(v => v.sort(by(0)));
      const slot = (v, e, b) => b.y + (v.indexOf(e) - (v.length - 1) / 2) * Math.min(9, (b.b - b.t - 14) / v.length);
      d.edges.forEach(e => {
        const a = box(el(e[0])), b = box(el(e[1])), off = path && !(path.has(e[0]) && path.has(e[1]));
        let p, ax, ay;
        if (same(e)) { // сусіди в одному стовпчику: стрілка вниз
          out += `<g class="${off ? 'off' : ''}"><path class="e-${e[2]}" d="M${a.x} ${a.b}V${b.t - 7}"/><path class="a-${e[2]}" d="M${a.x - 4} ${b.t - 8}h8l-4 7z"/></g>`; return;
        }
        const y0 = slot(outn[e[0]], e, a); ay = slot(inn[e[1]], e, b); ax = b.l - 2;
        const wide = layerOf[e[1]] - layerOf[e[0]] > 1;
        if (wide) { // повз проміжний стовпчик: вільним рядом під або між вузлами
          const mids = d.layers.slice(layerOf[e[0]] + 1, layerOf[e[1]]).flatMap(l => l.nodes.map(n => box(el(n.id))));
          const free = y => mids.every(m => y < m.t - 5 || y > m.b + 5);
          let y = (y0 + ay) / 2; for (let k = 0; k < 400 && !free(y); k++) y = (y0 + ay) / 2 + (k % 2 ? 1 : -1) * k * 2;
          const x1 = Math.min(...mids.map(m => m.l)) - 4, x2 = Math.max(...mids.map(m => m.r)) + 4, h1 = (x1 - a.r) / 2, h2 = (ax - 6 - x2) / 2;
          p = `M${a.r} ${y0}C${a.r + h1} ${y0} ${x1 - h1} ${y} ${x1} ${y}H${x2}C${x2 + h2} ${y} ${ax - 6 - h2} ${ay} ${ax - 6} ${ay}`;
        } else { const h = (ax - a.r) / 2; p = `M${a.r} ${y0}C${a.r + h} ${y0} ${ax - h} ${ay} ${ax - 6} ${ay}`; }
        out += `<g class="${off ? 'off' : ''}"><path class="e-${e[2]}" d="${p}"/><path class="a-${e[2]}" d="M${ax - 7} ${ay - 4}v8l7-4z"/></g>`;
      });
    }
    svg.innerHTML = out;
    $$('.jv-node').forEach(b => { b.classList.toggle('off', !!path && !path.has(b.dataset.n)); b.setAttribute('aria-pressed', String(b.dataset.n === sel)); });
  }

  function pick(id) {
    sel = sel === id ? null : id;
    det.hidden = !sel;
    if (sel) {
      const n = nodes[sel], links = (i, j) => d.edges.filter(e => e[i] === sel).map(e => `<button type="button" class="jv-hop h-${e[2]}" data-show="${jvEsc(e[j])}">${jvEsc(nodes[e[j]].name)}</button>`).join('');
      const from = links(1, 0), to = links(0, 1), log = n.log.map(i => d.journal[i]);
      det.innerHTML = `<div class="jv-dh"><b>${jvEsc(n.name)}</b><span class="jv-chip c-${n.status}">${JV_NODE[n.status]}</span><button type="button" class="jv-x" aria-label="Закрити">×</button></div>
        <p>${jvEsc(n.about)}</p>
        ${n.has ? `<dl>${n.has.map(h => `<div><dt>${jvEsc(h[0])}</dt><dd>${jvEsc(h[1])}</dd></div>`).join('')}</dl>` : ''}
        ${bad(sel).map(p => `<p class="jv-warn"><b>${jvEsc(p.title)}.</b> ${jvEsc(p.why)} <b>Що робимо:</b> ${jvEsc(p.fix)}</p>`).join('')}
        <div class="jv-hops">${from ? `<div><span class="jv-mut">Звідки</span>${from}</div>` : ''}${to ? `<div><span class="jv-mut">Куди</span>${to}</div>` : ''}</div>
        ${log.length ? `<details><summary>Перевірки в журналі: ${log.length}</summary>${jvLog(log)}</details>` : ''}`;
      // На телефоні деталі стають одразу під рядом вузла.
      if (narrow()) map.querySelector(`[data-l="${layerOf[sel]}"]`).append(det); else map.after(det);
    }
    draw();
  }

  function stage(i) {
    const same = $(`[data-st="${i}"]`).getAttribute('aria-expanded') === 'true';
    $$('[data-st]').forEach((b, k) => b.setAttribute('aria-expanded', String(k === i && !same)));
    const box = $('.jv-tasks');
    if (innerWidth <= 900) $(`[data-st="${i}"]`).after(box); else $('.jv-rail').after(box);
    box.innerHTML = same ? '' : `<ul>${st[i].tasks.map(t => `<li class="${t.done ? 'ok' : ''}"><i aria-hidden="true">${t.done ? '✓' : ''}</i><span>${jvEsc(t.t)}${t.done ? '<span class="jv-sr"> (зроблено)</span>' : ''}</span></li>`).join('')}</ul>`;
  }

  root.onclick = ev => {
    const t = ev.target.closest('button'); if (!t || !root.contains(t)) return;
    const D = t.dataset;
    if (D.go) goTo($(`[data-sec="${D.go}"]`));
    else if (D.st) stage(+D.st);
    else if (D.n) pick(D.n);
    else if (D.show) { if (sel !== D.show) pick(D.show); goTo(narrow() ? map.querySelector(`[data-l="${layerOf[D.show]}"]`) : $('[data-sec="map"]')); }
    else if (t.classList.contains('jv-x')) pick(sel);
    else if (D.v !== undefined) {
      $$('.jv-filter button').forEach(x => x.setAttribute('aria-pressed', String(x === t)));
      $$('[data-sec="log"] .jv-log li').forEach(li => { li.hidden = !!D.v && li.dataset.v !== D.v; });
    }
  };
  stage(cur);
  root._jv = new ResizeObserver(() => { if (sel) { if (narrow()) map.querySelector(`[data-l="${layerOf[sel]}"]`).append(det); else if (map.nextElementSibling !== det) map.after(det); } draw(); });
  root._jv.observe(map);
  draw();
}

export async function openJarvis(root) {
  try {
    const got = await Promise.allSettled(JV_SOURCES.map(async u => {
      const r = await fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(u + ' HTTP ' + r.status);
      return r.json();
    }));
    const ok = got.filter(g => g.status === 'fulfilled').map(g => g.value)
      .sort((a, b) => Date.parse(b.generated_at) - Date.parse(a.generated_at));
    if (!ok.length) throw got[0].reason;
    renderJarvis(root, ok[0]);
  } catch (e) {
    console.error('[jarvis]', e);
    root.innerHTML = '<p class="jv-empty">Не вдалося завантажити стан Jarvis. Онови сторінку; якщо не допоможе, перевір data/jarvis.json.</p>';
  }
}
