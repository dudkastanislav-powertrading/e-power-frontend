// Вкладка Jarvis: стан підпроєкту. Дані пише jarvis/site/build_site.py у гілку jarvis-data,
// щоб не заважати снапшотам у main; data/jarvis.json лишається запасною копією.
const JV_SOURCES = [
  'https://raw.githubusercontent.com/dudkastanislav-powertrading/e-power-frontend/jarvis-data/jarvis.json',
  './data/jarvis.json',
];
const JV_STAGE = { done: 'Готово', active: 'У роботі', next: 'Далі', later: 'Пізніше' };
const JV_BLOCK = { ok: 'Працює', partial: 'Частково', code: 'Код є, без калібрування', wait: 'Чекає', todo: 'Ще не почато' };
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
    return `<p class="jv-note">Приховані тижні, ${jvEsc(d.accuracy.period)}, днів: ${jvEsc(d.accuracy.days)}. Менше означає краще.</p>
      <h4>Рівень ціни</h4>${jvTable(rows, JV_ZONES, r => r.m)}<h4>Спреди</h4>${jvTable(rows, JV_SPREADS, r => r.m)}`;
  }
  return `<p class="jv-empty">Точність Jarvis ще не рахувалася. Порівняння з hybrid і unified з'явиться після прогонів на прихованих тижнях, окремо для рівня і спредів.</p>`;
}

export function renderJarvis(root, d, now = new Date()) {
  const upd = new Date(d.generated_at), days = Math.floor((now - upd) / 864e5);
  const when = upd.toLocaleString('uk-UA', { timeZone: 'Europe/Zagreb', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const n = v => d.journal.filter(r => r.verdict === v).length;
  root.innerHTML = `
    <header class="jv-head">
      <div><h2>Jarvis</h2><p class="jv-sub">Стек-модель цін DAM з маркет-каплінгом</p></div>
      <p class="jv-upd${days >= 2 ? ' jv-stale' : ''}">Оновлено ${jvEsc(when)}${days >= 2 ? `, ${days} дн. тому` : ''}</p>
    </header>
    <section class="jv-now">
      <p class="jv-state">${jvEsc(d.state)}</p>
      <dl>
        <div><dt>Наступний крок</dt><dd>${jvEsc(d.next)}</dd></div>
        ${d.waiting ? `<div><dt>На що чекає</dt><dd>${jvEsc(d.waiting)}</dd></div>` : ''}
        <div><dt>Мета</dt><dd>${jvEsc(d.goal)}</dd></div>
        <div><dt>Пріоритетні зони</dt><dd>${jvEsc(d.zones)}</dd></div>
      </dl>
    </section>
    <section><h3>Етапи</h3><ol class="jv-stages">${d.stages.map(s => `
      <li class="jv-${jvEsc(s.status)}"><div class="jv-row"><b>${jvEsc(s.title)}</b><span class="jv-chip jv-c-${jvEsc(s.status)}">${JV_STAGE[s.status] || ''}</span></div>
      <div class="jv-when">${jvEsc(s.when)}</div><p>${jvEsc(s.note)}</p></li>`).join('')}</ol></section>
    <section><h3>Архітектура</h3><div class="jv-arch">${d.architecture.map(l => `
      <div class="jv-layer"><h4>${jvEsc(l.layer)}</h4>${l.blocks.map(b => `
        <div class="jv-block"><b>${jvEsc(b.name)}</b><p>${jvEsc(b.note)}</p><span class="jv-chip jv-c-${jvEsc(b.status)}">${JV_BLOCK[b.status] || ''}</span></div>`).join('')}</div>`).join('')}</div></section>
    <section><h3>Точність</h3>${jvAccuracy(d)}</section>
    <section><h3>Журнал перевірок</h3>
      <div class="jv-filter" role="group" aria-label="Рішення">
        <button type="button" data-v="" aria-pressed="true">Усі ${d.journal.length}</button>
        ${['yes', 'later', 'no'].map(v => `<button type="button" data-v="${v}" aria-pressed="false">${JV_VERDICT[v]} ${n(v)}</button>`).join('')}
      </div>
      <p class="jv-note">Тестів змін на історії: ${d.lab.tests}${d.lab.tests ? `, залишено: ${d.lab.kept}` : ''}.</p>
      <ul class="jv-log">${d.journal.map(r => `
        <li data-v="${r.verdict}"><div class="jv-when">${jvDay(jvEsc(r.date))} · ${jvEsc(r.role)}</div>
        <div><b>${jvEsc(r.what)}</b><p>${jvEsc(r.numbers)}</p></div>
        <div class="jv-dec"><span class="jv-chip jv-v-${r.verdict}">${JV_VERDICT[r.verdict]}</span><p>${jvEsc(r.decision)}</p></div></li>`).join('')}</ul></section>
    ${d.queue.length ? `<section><h3>Черга пошуку даних</h3><ol class="jv-queue">${d.queue.map(q => `<li>${jvEsc(q)}</li>`).join('')}</ol></section>` : ''}`;
  const btns = [...root.querySelectorAll('.jv-filter button')];
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    root.querySelectorAll('.jv-log li').forEach(li => { li.hidden = !!b.dataset.v && li.dataset.v !== b.dataset.v; });
  }));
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
