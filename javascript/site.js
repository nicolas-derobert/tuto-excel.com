// Menus, recherche et feuilles qui se recalculent
(function () {
  'use strict';
  const q = (s, e) => (e || document).querySelector(s), qq = (s, e) => [...(e || document).querySelectorAll(s)];
  const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // ---- Menu « Toutes les fiches » ----
  const bt = q('#ouvrir'), menu = q('#menu');
  if (bt && menu) {
    const etat = o => { bt.setAttribute('aria-expanded', o); menu.hidden = !o; };
    bt.addEventListener('click', e => { e.preventDefault(); const o = menu.hidden; etat(o); if (o && matchMedia('(hover:hover)').matches) q('input', menu).focus(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { etat(false); bt.focus(); } });
    document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !bt.contains(e.target)) etat(false); });
    const ch = q('input', menu), vide = q('.vide', menu);
    ch.addEventListener('input', () => {
      const m = net(ch.value.trim()); let n = 0;
      qq('li', menu).forEach(l => { const ok = !m || net(l.dataset.m).includes(m); l.hidden = !ok; n += ok; });
      qq('.colonne', menu).forEach(c => { c.hidden = !qq('li', c).some(l => !l.hidden); }); vide.hidden = n > 0;
    });
  }

  // ---- Accueil : onglets et recherche ----
  const cat = q('#catalogue');
  if (cat) {
    const L = qq('tbody tr', cat), B = qq('.onglets button', cat), ch = q('#q'), vide = q('.vide', cat); let tab = 3;
    q('.onglets', cat).hidden = false;
    const voir = () => {
      const m = net(ch.value.trim()); let n = 0;
      L.forEach(l => { const ok = m ? net(l.dataset.m).includes(m) : +l.dataset.r === tab; l.hidden = !ok; n += ok; });
      B.forEach((b, i) => b.setAttribute('aria-pressed', !m && i === tab)); vide.hidden = n > 0;
    };
    B.forEach((b, i) => b.addEventListener('click', () => { tab = i; ch.value = ''; voir(); }));
    ch.addEventListener('input', voir); voir();
  }

  // ---- Feuilles de calcul ----
  qq('.feuille').forEach(F => {
    const g = JSON.parse(F.dataset.g); let va = 0, d = Feuille.donnees(g, 0), sel = Feuille.aFor(g, 0), arg = -1, change = false;
    const bar = q('.saisie', F), ret = q('.retablir', F), dire = q('.dire', F), adr = q('.adr', F), cases = {};
    qq('td', F).forEach(t => { cases[t.dataset.c] = t; });
    // La barre de formule grandit si la formule est longue
    const hauteur = () => { if (bar) { bar.style.height = 'auto'; bar.style.height = bar.scrollHeight + 'px'; } };
    function peindre(sauf) {
      const val = Calcul.feuille(d, g.nl, g.nc, g.noms), T = Feuille.teintes(g, d, sel, arg);
      for (const a in cases) {
        const t = cases[a], v = val[a], txt = Calcul.affiche(v, Feuille.format(g, a, d)), i = q('input', t), s = q('select', t);
        t.classList.toggle('nb', typeof v === 'number'); t.classList.toggle('erreur', !!(v && v.err)); t.classList.toggle('active', a === sel);
        for (let k = 0; k < 4; k++) t.classList.toggle('t' + k, T[a] === k);
        if (i) { if (i !== sauf) i.value = txt; i.size = Math.max(4, Math.min(24, i.value.length + 1)); } else if (s) s.value = d[a]; else t.textContent = txt;
      }
      adr.textContent = sel;
      if (bar && bar !== sauf) { bar.value = d[sel] === undefined ? '' : d[sel]; bar.setAttribute('aria-label', 'Contenu de la cellule ' + sel); }
      if (bar) bar.readOnly = !Feuille.editable(g, sel);
      qq('[data-a]', F).forEach(b => b.setAttribute('aria-pressed', +b.dataset.a === arg)); ret.hidden = !change; hauteur();
    }
    const ecrire = (a, v, sauf) => { if (v === String(d[a] === undefined ? '' : d[a])) return; d[a] = v; change = true; peindre(sauf); };
    for (const a in cases) {
      const i = q('input', cases[a]), s = q('select', cases[a]);
      if (s) s.addEventListener('change', () => ecrire(a, s.value));
      if (i) {
        i.addEventListener('focus', () => { if (!g.a) sel = a; i.value = d[a] === undefined ? '' : d[a]; peindre(i); });
        i.addEventListener('input', () => { ecrire(a, i.value, i); });
        i.addEventListener('blur', () => peindre());
        i.addEventListener('keydown', e => {
          const m = /([A-Z]+)(\d+)/.exec(a), vers = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (vers) { e.preventDefault(); const n = cases[m[1] + (+m[2] + vers)], x = n && q('input', n); if (x) x.focus(); else i.blur(); }
          if (e.key === 'Escape') i.blur();
        });
      } else if (!g.a) cases[a].addEventListener('click', () => { sel = a; peindre(); });
    }
    if (bar) { bar.addEventListener('input', () => ecrire(sel, bar.value, bar)); bar.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); bar.blur(); } }); bar.addEventListener('blur', () => peindre()); }
    qq('[data-a]', F).forEach(b => b.addEventListener('click', () => { arg = arg === +b.dataset.a ? -1 : +b.dataset.a; peindre(); }));
    const V = qq('[data-v]', F);
    const charger = n => { va = n; d = Feuille.donnees(g, n); sel = Feuille.aFor(g, n); arg = -1; change = false; V.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); if (g.v) dire.textContent = g.v[n].x || g.x || ''; peindre(); };
    V.forEach((b, i) => b.addEventListener('click', () => charger(i)));
    ret.addEventListener('click', () => { charger(va); });
    if (bar) bar.readOnly = !Feuille.editable(g, sel);
    hauteur(); if (document.fonts) document.fonts.ready.then(hauteur); addEventListener('resize', hauteur);
    // Petit écran : la cellule du résultat est visible dès l’ouverture
    const df = q('.defile', F), ac = cases[sel];
    if (df.scrollWidth > df.clientWidth && ac) df.scrollLeft = Math.max(0, ac.offsetLeft + ac.offsetWidth - df.clientWidth);
  });

  // ---- Diagramme de Gantt ----
  qq('.gantt').forEach(G => {
    const lignes = qq('tbody tr', G), dess = q('.dessin', G), err = q('.probleme', G);
    const lit = s => { const l = Calcul.lire(s); return l.f === 'j' ? l.v : null; };
    function tracer() {
      const T = lignes.map(l => { const I = qq('input', l), a = lit(I[1].value), b = lit(I[2].value); q('.duree', l).textContent = a !== null && b !== null && b >= a ? b - a : '–'; return { n: I[0].value, a, b }; });
      const ok = T.filter(t => t.a !== null && t.b !== null && t.b >= t.a); err.hidden = ok.length === T.length;
      if (!ok.length) { dess.innerHTML = ''; return; }
      const mi = Math.min(...ok.map(t => t.a)), ma = Math.max(...ok.map(t => t.b)), e = Math.max(1, ma - mi), dt = x => Calcul.affiche(x, 'j').slice(0, 5);
      dess.textContent = '';
      ok.forEach(t => { const r = document.createElement('div'); r.className = 'tache'; const n = document.createElement('span'); n.textContent = t.n; const p = document.createElement('div'), b = document.createElement('b'); b.style.left = (t.a - mi) / e * 100 + '%'; b.style.width = Math.max(1, (t.b - t.a) / e * 100) + '%'; p.append(b); r.append(n, p); dess.append(r); });
      const x = document.createElement('div'); x.className = 'tache axe'; const n = document.createElement('span'), p = document.createElement('div'); [0, .5, 1].forEach(f => { const s = document.createElement('i'); s.textContent = dt(mi + Math.round(e * f)); p.append(s); }); x.append(n, p); dess.append(x);
    }
    G.addEventListener('input', tracer); tracer();
  });

  // ---- Histogramme avec un axe coupé ou non ----
  qq('.axes').forEach(X => {
    const I = qq('input', X), B = qq('[data-z]', X), dess = q('.colonnes-axes', X), dire = q('.dire', X); let zero = false;
    const noms = qq('label', X).map(l => l.firstChild.textContent), fr = (v, n) => v.toLocaleString('fr-FR', { maximumFractionDigits: n });
    function tracer() {
      const V = I.map(i => Calcul.lire(i.value).v), ok = V.every(v => typeof v === 'number' && v > 0), ma = Math.max(...V), mi = Math.min(...V);
      B.forEach(b => b.setAttribute('aria-pressed', (b.dataset.z === '1') === zero));
      if (!ok || ma === mi) { dess.textContent = ''; dire.textContent = 'Écrivez trois nombres plus grands que 0, avec au moins une différence.'; return; }
      const bas = zero ? 0 : Math.max(0, mi - (ma - mi) / 2), haut = v => (v - bas) / (ma - bas) * 100;
      dess.textContent = '';
      V.forEach((v, i) => { const d = document.createElement('div'), n = document.createElement('strong'), b = document.createElement('b'), t = document.createElement('span'), z = document.createElement('div'); n.textContent = fr(v, 2); b.style.height = haut(v) * .85 + '%'; z.append(n, b); t.textContent = noms[i]; d.append(z, t); dess.append(d); });
      dess.dataset.bas = 'Axe : départ à ' + fr(bas, 2);
      const g = V.indexOf(ma), p = V.indexOf(mi), r = haut(ma) / haut(mi);
      dire.textContent = noms[g] + ' dépasse ' + noms[p] + ' de ' + fr((ma / mi - 1) * 100, 1) + '\u00a0%. ' + (zero || bas === 0 ? 'Les hauteurs des barres respectent cet écart.' : 'Avec cet axe, sa barre est pourtant ' + fr(r, 1) + ' fois plus haute.');
    }
    B.forEach(b => b.addEventListener('click', () => { zero = b.dataset.z === '1'; tracer(); }));
    X.addEventListener('input', tracer); tracer();
  });
})();
