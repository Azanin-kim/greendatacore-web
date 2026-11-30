/* KiRo · panel de control interactivo. Demostración con datos simulados: no se conecta a ningún sistema. */
(() => {
  const root = document.getElementById('kp');
  if (!root) return;
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const SPEED = 20;            // segundos simulados por segundo real
  const TICK = 100;            // ms
  const PHASES = [
    { base: 25, start: 'Inicio de la descarga de avisos.', end: s => `Descarga de avisos completada. ${s.n} avisos recibidos.` },
    { base: 61, start: 'Clasificando por palabras clave y cruce geográfico…', end: s => `Clasificación completada. ${s.n} avisos situados en el mapa y clasificados.` },
    { base: 28, start: 'Publicando en el visor de mapas…', end: s => s.sim ? 'Publicación simulada: sin cambios en el visor de mapas.' : 'Publicación en el visor de mapas completada.' },
    { base: 52, start: 'Repartiendo avisos por zonas…', end: s => s.sim ? 'Reparto simulado: sin cambios en la hoja de avisos.' : `Reparto por zonas completado. ${s.n} avisos asignados.` },
    { base: 18, start: 'Actualizando la hoja de capataces…', end: s => s.sim ? 'Copia simulada: hoja de capataces sin cambios.' : 'Hoja de capataces actualizada.' }
  ];
  const cards = $$('.kp-ph'), log = $('.kp-log'), runBtn = $('.kp-run'), stopBtn = $('.kp-stop');
  const startSel = $('#kp-start'), simChk = $('#kp-sim'), toast = $('.kp-toast');
  const k = id => $(`[data-k="${id}"]`);
  const hist = [176, 186, 180, 178, -64, 190, 182, 178, 188, 182]; // negativo = ejecución con incidencia
  let runsToday = 1, lastN = 48, job = null, lastEnd = 0;

  const pad = n => String(n).padStart(2, '0');
  const mmss = s => `${pad(Math.floor(s / 60))}:${pad(Math.round(s % 60))}`;
  const clock = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const say = (text, cls, at) => {
    const li = document.createElement('li');
    li.textContent = `[${clock(at || job?.now || new Date())}] ${text}`;
    if (cls) li.className = cls;
    log.append(li);
    while (log.children.length > 60) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  };
  const setCard = (i, state, label, secs) => {
    const c = cards[i]; c.dataset.state = state;
    c.querySelector('.kp-st b').textContent = label;
    c.querySelector('.kp-st time').textContent = secs == null ? '--:--' : mmss(secs);
  };
  const busy = on => {
    runBtn.disabled = on; startSel.disabled = on; simChk.disabled = on;
    $$('.kp-ph button').forEach(b => b.disabled = on);
    stopBtn.disabled = !on;
  };
  const bar = (state, text) => { const s = $('[data-bar="flow"]'); s.className = state; s.textContent = text; };

  const chart = () => {
    const svg = $('.kp-chart svg'), W = 300, H = 110, n = hist.length, gap = 8, bw = (W - gap * (n - 1)) / n;
    const max = Math.max(...hist.map(Math.abs), 200);
    svg.replaceChildren();
    const NS = 'http://www.w3.org/2000/svg';
    const base = document.createElementNS(NS, 'line');
    Object.entries({ x1: 0, x2: W, y1: H - 0.5, y2: H - 0.5, stroke: '#4a4a4a' }).forEach(([a, v]) => base.setAttribute(a, v));
    svg.append(base);
    hist.forEach((v, i) => {
      const h = Math.max(4, (Math.abs(v) / max) * (H - 8));
      const r = document.createElementNS(NS, 'rect');
      Object.entries({ x: i * (bw + gap), y: H - h, width: bw, height: h, rx: 3, fill: v > 0 ? '#80cc28' : '#c9cfca' }).forEach(([a, val]) => r.setAttribute(a, val));
      const t = document.createElementNS(NS, 'title'); t.textContent = v > 0 ? `Correcto · ${mmss(v)}` : `Con incidencia · ${mmss(-v)}`;
      r.append(t); svg.append(r);
    });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  };
  const kpis = (status, sub) => {
    const s = k('last'); s.textContent = status.text; s.className = status.cls; k('last-sub').textContent = sub;
    k('runs').textContent = runsToday;
    const ok = hist.filter(v => v > 0);
    k('rate').textContent = `${Math.round(ok.length / hist.length * 100)} %`;
    k('n').textContent = lastN;
    k('avg').textContent = mmss(ok.reduce((a, b) => a + b, 0) / ok.length);
  };

  const run = (from, to, full) => {
    const now = new Date(Math.max(Date.now(), lastEnd + 60000));
    job = { i: from, to, full, t: 0, total: 0, now, start: now, sim: simChk.checked, n: lastN, dur: 0 };
    busy(true);
    for (let i = from; i <= to; i++) setCard(i, 'wait', 'En espera', null);
    if (full) {
      log.replaceChildren();
      say(`Inicio del flujo completo${from ? ` desde la fase ${from + 1}` : ''}${job.sim ? ' (simulación)' : ''}.`);
      kpis({ text: 'En curso', cls: 'run' }, `Flujo completo KiRo · hoy ${clock(now).slice(0, 5)}`);
      bar('run', 'Flujo en curso');
    } else {
      say(`Ejecución manual de la fase ${from + 1}${job.sim ? ' (simulación)' : ''}.`, 'dim');
      bar('run', `Fase ${from + 1} en curso`);
    }
    begin();
    job.timer = setInterval(tick, TICK);
  };
  const begin = () => {
    const p = PHASES[job.i];
    job.dur = Math.round(p.base * (0.8 + Math.random() * 0.4));
    job.t = 0;
    if (job.i === 0) job.n = 30 + Math.floor(Math.random() * 35);
    setCard(job.i, 'run', 'En curso', 0);
    say(p.start, 'dim');
  };
  const tick = () => {
    const step = SPEED * TICK / 1000;
    job.t += step; job.total += step; job.now = new Date(job.now.getTime() + step * 1000);
    if (job.t < job.dur) { setCard(job.i, 'run', 'En curso', job.t); return; }
    job.now = new Date(job.now.getTime() - (job.t - job.dur) * 1000); job.total -= job.t - job.dur;
    setCard(job.i, 'ok', 'Correcto', job.dur);
    if (job.i === 0) { lastN = job.n; k('n').textContent = lastN; }
    say(PHASES[job.i].end(job));
    if (job.i < job.to) { job.i++; begin(); return; }
    finish(true);
  };
  const finish = ok => {
    clearInterval(job.timer);
    const j = job; job = null; busy(false); lastEnd = j.now.getTime();
    if (j.full) {
      runsToday++;
      hist.shift(); hist.push(ok ? Math.round(j.total) : -Math.round(j.total)); chart();
      kpis(ok ? { text: 'Correcto', cls: 'ok' } : { text: 'Detenido', cls: 'stop' }, `Flujo completo KiRo · hoy ${clock(j.start).slice(0, 5)}`);
      k('runs-sub').textContent = ok ? 'Sin incidencias' : 'Con incidencias';
      k('avg-sub').textContent = ok ? 'Flujo completo correcto' : 'Última ejecución detenida';
      if (ok) say(`Flujo completo finalizado en ${mmss(j.total)}.`, null, j.now);
      bar(ok ? '' : 'stop', ok ? 'Último flujo completado' : 'Último flujo detenido');
    } else bar(ok ? '' : 'stop', ok ? `Fase ${j.to + 1} completada` : `Fase ${j.to + 1} detenida`);
  };

  runBtn.addEventListener('click', () => run(Number(startSel.value), PHASES.length - 1, true));
  cards.forEach((c, i) => c.querySelector('button').addEventListener('click', () => run(i, i, false)));
  stopBtn.addEventListener('click', () => {
    if (!job) return;
    setCard(job.i, 'stop', 'Detenido', job.t);
    for (let i = job.i + 1; i <= job.to; i++) setCard(i, 'wait', 'Sin ejecutar', null);
    say('Flujo detenido por el usuario.', 'err');
    finish(false);
  });
  $$('.kp-acc button').forEach(b => b.addEventListener('click', () => {
    toast.textContent = `«${b.textContent}»: en esta demostración los accesos directos están desactivados.`;
  }));
  busy(false); chart();
})();
