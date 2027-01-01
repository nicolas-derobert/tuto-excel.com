// Menus, recherche, sommaire, parcours, feuilles qui se recalculent, exercices et questions
(function () {
  'use strict';
  const q = (s, e) => (e || document).querySelector(s), qq = (s, e) => [...(e || document).querySelectorAll(s)];
  const net = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  // Espaces insécables devant : ; ? ! dans les textes écrits par ce script
  const fin = t => String(t).replace(/ ([:;?!%€»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
  const page = document.body.dataset.f;

  // ---- Fiches lues : gardées dans le navigateur, seulement après un clic sur « J’ai lu cette fiche » ----
  const CLE = 'tuto-excel-fiches-lues'; let memoire = null;
  const lues = () => { if (memoire) return memoire; try { const L = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
  const garde = L => { try { if (L.length) localStorage.setItem(CLE, JSON.stringify(L)); else localStorage.removeItem(CLE); memoire = null; } catch (e) { memoire = L; } };
  const marquer = () => {
    const L = lues();
    qq('[data-lu]').forEach(e => {
      const o = L.includes(e.dataset.lu), a = q('a', e), v = a && q('.dit-lue', a); e.classList.toggle('lu', o);
      // Le mot « lue » est aussi écrit pour les lecteurs d’écran : la coche seule ne se lit pas
      if (a && o && !v) a.append(el('span', 'cache dit-lue', ' (fiche lue)')); else if (v && !o) v.remove();
    });
    qq('.lu-bouton').forEach(b => { const o = L.includes(page); b.hidden = false; b.setAttribute('aria-pressed', o); b.textContent = o ? 'Fiche lue' : 'J’ai lu cette fiche'; });
    qq('.lu-note').forEach(n => { n.hidden = false; });
    qq('.parcours-carte').forEach(c => {
      const F = c.dataset.fiches.split(' '), n = F.filter(f => L.includes(f)).length, reste = F.find(f => !L.includes(f)), b = q('.bouton', c);
      q('.avance', c).textContent = n ? n + (n > 1 ? ' fiches lues' : ' fiche lue') + ' sur ' + F.length : F.length + ' fiches';
      q('.jauge b', c).style.width = n / F.length * 100 + '%';
      b.href = (reste || F[0]) + '.html'; b.textContent = !n ? 'Commencer' : reste ? 'Continuer' : 'Revoir le parcours';
    });
    qq('.effacer-lues').forEach(b => { b.hidden = !L.length; });
  };
  qq('.lu-bouton').forEach(b => b.addEventListener('click', () => { const L = lues().slice(), i = L.indexOf(page); if (i < 0) L.push(page); else L.splice(i, 1); garde(L); marquer(); }));
  qq('.effacer-lues').forEach(b => b.addEventListener('click', () => { garde([]); marquer(); }));
  // Parcours de l'accueil : la liste des fiches est dépliée sur grand écran, repliée sur téléphone
  if (matchMedia('(min-width:641px)').matches) qq('.pc-plie').forEach(d => { d.open = true; });
  marquer();

  // ---- Menu « Toutes les fiches » et recherche ----
  const bt = q('#ouvrir'), menu = q('#menu'), loupe = q('#chercher');
  if (bt && menu) {
    const ch = q('input', menu), vide = q('.vide', menu);
    const etat = o => { bt.setAttribute('aria-expanded', o); menu.hidden = !o; };
    const liens = () => qq('li:not([hidden]) a', menu);
    const chercher = () => { etat(true); ch.focus(); ch.select(); };
    bt.addEventListener('click', e => { e.preventDefault(); const o = menu.hidden; etat(o); if (o && matchMedia('(hover:hover)').matches) ch.focus(); });
    if (loupe) loupe.addEventListener('click', e => { e.preventDefault(); if (!menu.hidden && document.activeElement === ch) etat(false); else chercher(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !menu.hidden) { etat(false); bt.focus(); }
      // La touche / ouvre la recherche, sauf pendant une saisie
      const t = e.target, saisie = t.closest && t.closest('input,textarea,select,[contenteditable],.clavier');
      if (e.key === '/' && !saisie && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); chercher(); }
    });
    document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && !bt.contains(e.target) && !(loupe && loupe.contains(e.target))) etat(false); });
    ch.addEventListener('input', () => {
      const m = net(ch.value.trim()); let n = 0;
      qq('li', menu).forEach(l => { const ok = !m || net(l.dataset.m).includes(m); l.hidden = !ok; l.classList.toggle('premier', ok && !!m && !n); n += ok; });
      qq('.colonne', menu).forEach(c => { c.hidden = !qq('li', c).some(l => !l.hidden); }); vide.hidden = n > 0;
    });
    ch.addEventListener('keydown', e => {
      const L = liens();
      if (e.key === 'Enter' && ch.value.trim() && L[0]) { e.preventDefault(); location.href = L[0].href; }
      if (e.key === 'ArrowDown' && L[0]) { e.preventDefault(); L[0].focus(); }
    });
    menu.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const L = liens(), i = L.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); const n = L[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) n.focus(); else if (e.key === 'ArrowUp') ch.focus();
    });
  }

  // ---- Sommaire de la fiche : il suit la lecture ----
  const plan = q('.plan');
  if (plan) {
    const L = qq('a', plan), S = L.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))), bande = q('ol', plan); let actif = -2;
    // Sécurité après un clic dans le sommaire : si le défilement s'arrête à côté (annonce, police ou image arrivée tard), la section est remise sous le sommaire, une seule fois
    let vise = null, tm = 0;
    const ajuster = () => {
      const s = vise; vise = null; if (!s) return;
      const e = s.getBoundingClientRect().top - (parseFloat(getComputedStyle(s).scrollMarginTop) || 0), reste = document.documentElement.scrollHeight - innerHeight - scrollY;
      const d = e > 0 ? Math.min(e, reste) : e; if (Math.abs(d) > 8) scrollBy({ top: d });
    };
    L.forEach((a, k) => a.addEventListener('click', () => { vise = S[k]; clearTimeout(tm); tm = setTimeout(ajuster, 500); }));
    // Le lecteur reprend la main : plus aucune correction
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => addEventListener(t, () => { vise = null; clearTimeout(tm); }, { passive: true, capture: true }));
    const suivre = () => {
      const bas = plan.getBoundingClientRect().bottom + 48; let i = -1;
      S.forEach((s, k) => { if (s && s.getBoundingClientRect().top <= bas) i = k; });
      if (i !== actif) {
        actif = i; L.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        if (i >= 0) bande.scrollLeft = L[i].offsetLeft - (bande.clientWidth - L[i].offsetWidth) / 2;
      }
      const t = document.documentElement.scrollHeight - innerHeight;
      plan.style.setProperty('--lu', t > 0 ? Math.min(1, Math.max(0, scrollY / t)) : 0);
      plan.classList.toggle('colle', plan.getBoundingClientRect().top <= 0);
      bords();
      if (vise) { clearTimeout(tm); tm = setTimeout(ajuster, 180); }
    };
    // Le sommaire dépasse l'écran : un fondu signale les titres cachés à droite ou à gauche
    const bords = () => { plan.classList.toggle('fondu-fin', bande.scrollWidth - bande.clientWidth - bande.scrollLeft > 6); plan.classList.toggle('fondu-debut', bande.scrollLeft > 6); };
    bande.addEventListener('scroll', bords, { passive: true });
    addEventListener('scroll', suivre, { passive: true });
    addEventListener('resize', suivre); suivre();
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
    // index.html#fonctions ouvre la rubrique Fonctions
    const selon = () => { const i = B.findIndex(b => '#' + b.dataset.h === location.hash); if (i >= 0) { tab = i; ch.value = ''; voir(); q('#fiches').scrollIntoView(); } };
    B.forEach((b, i) => b.addEventListener('click', () => { tab = i; ch.value = ''; voir(); }));
    ch.addEventListener('input', voir); voir(); selon(); addEventListener('hashchange', selon);
  }

  // ---- Feuilles de calcul ----
  qq('.feuille').forEach(F => {
    const g = JSON.parse(F.dataset.g), X = F.dataset.x ? JSON.parse(F.dataset.x) : null; let va = 0, d = Feuille.donnees(g, 0), sel = Feuille.aFor(g, 0), arg = -1, change = false;
    const bar = q('.saisie', F), ret = q('.retablir', F), dire = q('.dire', F), adr = q('.adr', F), cases = {};
    const bp = q('.voir-pas', F), zp = q('.pas', F), retour = q('.retour', F); let E = null, ouvert = false, vus = 1, pour = '';
    qq('td', F).forEach(t => { cases[t.dataset.c] = t; });
    // La barre de formule grandit si la formule est longue
    const hauteur = () => { if (bar) { bar.style.height = 'auto'; bar.style.height = bar.scrollHeight + 'px'; } };
    // Le calcul de la cellule choisie, étape par étape
    function pasAPas(val) {
      E = window.Etapes ? Etapes.pas(d[sel], d, g.nl, g.nc, g.noms, Calcul.affiche(val[sel], Feuille.format(g, sel, d))) : null;
      if (!E) ouvert = false;
      bp.hidden = !E; bp.setAttribute('aria-expanded', ouvert); zp.hidden = !ouvert;
      if (!ouvert) return;
      const cle = sel + d[sel]; if (cle !== pour) { pour = cle; vus = 1; } vus = Math.min(vus, E.length);
      q('.pas-titre', zp).textContent = 'Le calcul de la cellule ' + sel + ', étape par étape';
      const ol = q('ol', zp);
      E.slice(0, vus).forEach((e, i) => {
        const s = JSON.stringify(e), vieux = ol.children[i]; if (vieux && vieux.dataset.s === s) return;
        const li = el('li'), c = el('code'), k = e.m[0][1]; li.dataset.s = s;
        e.m.forEach(([t, m]) => { if (m === 1) c.append(el('mark', '', t)); else c.append(t); });
        if (k > 1) { li.className = k === 2 ? 'fin' : 'fin erreur'; li.append(el('span', 'etiquette', 'Résultat')); }
        li.append(c); if (e.x) li.append(el('span', 'dit', fin(e.x)));
        if (vieux) vieux.replaceWith(li); else ol.append(li);
      });
      while (ol.children.length > vus) ol.lastChild.remove();
      q('.suivant', zp).hidden = q('.tout', zp).hidden = vus >= E.length;
    }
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
      qq('[data-a]', F).forEach(b => b.setAttribute('aria-pressed', +b.dataset.a === arg)); ret.hidden = !change; hauteur(); pasAPas(val);
    }
    const oublie = () => { if (retour && retour.textContent) { retour.textContent = ''; retour.className = 'retour'; } F.classList.remove('reussi'); };
    const ecrire = (a, v, sauf) => { if (v === String(d[a] === undefined ? '' : d[a])) return; d[a] = v; change = true; oublie(); peindre(sauf); };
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
    const charger = n => { va = n; d = Feuille.donnees(g, n); sel = Feuille.aFor(g, n); arg = -1; change = false; oublie(); V.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); if (g.v) dire.textContent = g.v[n].x || g.x || ''; peindre(); };
    V.forEach((b, i) => b.addEventListener('click', () => charger(i)));
    ret.addEventListener('click', () => { charger(va); });
    bp.addEventListener('click', () => { ouvert = !ouvert; pour = ''; peindre(); if (ouvert) zp.scrollIntoView({ block: 'nearest' }); });
    q('.suivant', zp).addEventListener('click', () => { vus++; peindre(); if (vus >= E.length) q('.fermer', zp).focus(); });
    q('.tout', zp).addEventListener('click', () => { vus = 99; peindre(); q('.fermer', zp).focus(); });
    q('.fermer', zp).addEventListener('click', () => { ouvert = false; peindre(); bp.focus(); });

    // Exercice : la réponse est comparée à la solution, avec d’autres valeurs aussi
    if (X) {
      const un = X.cibles[0], dis = (c, t) => { retour.className = 'retour ' + c; retour.textContent = t; };
      const recopier = () => { const f = d[un]; for (const a in X.recopie || {}) d[a] = typeof f === 'string' && f[0] === '=' ? Etapes.decale(f, X.recopie[a][0], X.recopie[a][1]) : ''; };
      const ERR = { '#NOM?': 'un mot de la formule est inconnu d’Excel. Vérifiez le nom de la fonction, les parenthèses et les guillemets autour des textes.', '#DIV/0!': 'la formule divise par zéro ou par une cellule vide.', '#VALEUR!': 'la formule attend un nombre et trouve un texte.', '#REF!': 'la formule désigne une cellule absente de la feuille, ou elle se lit elle-même.', '#N/A': 'la valeur cherchée est absente du tableau de recherche.' };
      q('.verifier', F).addEventListener('click', () => {
        recopier(); change = true;
        const r = Etapes.verifie(X, g, d), c = r.cible, copie = c && X.recopie && c in X.recopie; let t;
        const vu = c ? Calcul.affiche(Calcul.feuille(d, g.nl, g.nc, g.noms)[c], Feuille.format(g, c, d)) : '';
        if (r.code === 'vide') t = 'Écrivez d’abord votre formule dans la cellule ' + c + '.';
        else if (r.code === 'egal') t = 'Une formule commence par le signe =. Ajoutez ce signe au début de la cellule ' + c + '.';
        else if (copie && r.code !== 'fige') { sel = c; t = 'Faux. En ' + un + ', le résultat est bon. Recopiée en ' + c + ', la formule ' + (vu === '' ? 'donne une cellule vide' : d[c] === d[un] ? 'affiche encore ' + vu + '\u00a0: elle lit toujours les mêmes cellules' : 'affiche ' + vu) + '. ' + (d[c] !== d[un] && X.copie ? X.copie : 'Lisez la formule de ' + c + ' dans la barre de formule, au-dessus de la feuille.'); }
        else if (r.code === 'erreur') t = r.inconnue ? 'La fonction ' + r.inconnue + ' est absente de cette feuille d’exercice. Utilisez une autre fonction.' : 'Faux. La cellule ' + c + ' affiche ' + r.err + (r.virgule ? '. Dans Excel en français, séparez les arguments par un point-virgule.' : ERR[r.err] ? '\u00a0: ' + ERR[r.err] : '.');
        else if (r.code === 'faux') t = r.casse ? 'Faux. Respectez les majuscules et les minuscules de la consigne.' : 'Faux. La cellule ' + c + (vu === '' ? ' reste vide\u00a0: un résultat est attendu.' : ' affiche ' + vu + '\u00a0: le résultat attendu est différent.');
        else if (r.code === 'fige') t = 'Faux. Le résultat est bon ici, mais il devient faux quand les valeurs changent. Utilisez des cellules plutôt que des valeurs écrites à la main, et vérifiez les plages.';
        else if (r.code === 'fonction') t = 'Le résultat est juste. Pour cet exercice, utilisez la fonction ' + r.fn + '.';
        else if (r.code === 'nom') t = 'Le résultat est juste. Pour cet exercice, utilisez les noms ' + r.noms.join(' et ') + '.';
        else t = 'Juste.' + (X.recopie ? ' La formule reste juste une fois recopiée.' : X.essais ? ' La formule reste juste quand les valeurs changent.' : '') + (r.autre ? ' Autre écriture possible\u00a0: ' + X.sol[un] : '');
        dis(r.code === 'ok' ? 'ok' : /vide|egal|fonction|nom/.test(r.code) ? 'conseil' : 'non', t); F.classList.toggle('reussi', r.code === 'ok'); peindre();
      });
      q('.indice', F).addEventListener('click', () => { retour.className = 'retour conseil'; retour.innerHTML = X.indice; });
      q('.solution', F).addEventListener('click', () => { X.cibles.forEach(a => { d[a] = X.sol[a]; }); recopier(); sel = un; change = true; F.classList.remove('reussi'); dis('conseil', 'Une formule possible est écrite en ' + X.cibles.join(' et en ') + '. Modifiez-la pour tester une autre écriture.'); peindre(); });
    }
    if (bar) bar.readOnly = !Feuille.editable(g, sel);
    hauteur(); if (document.fonts) document.fonts.ready.then(hauteur); addEventListener('resize', hauteur);
    pasAPas(Calcul.feuille(d, g.nl, g.nc, g.noms));
    // Petit écran : la cellule du résultat est visible dès l’ouverture
    const df = q('.defile', F), ac = cases[sel];
    if (df.scrollWidth > df.clientWidth && ac) df.scrollLeft = Math.max(0, ac.offsetLeft + ac.offsetWidth - df.clientWidth);
  });

  // ---- Questions rapides ----
  qq('.quiz').forEach(Q => {
    const F = qq('.question', Q), bilan = q('.bilan', Q), re = q('.refaire', Q);
    const compte = () => { const n = F.filter(f => f.dataset.ok).length, b = F.filter(f => f.dataset.ok === '1').length; bilan.textContent = n < F.length ? '' : b + (b > 1 ? ' bonnes réponses sur ' : ' bonne réponse sur ') + F.length + '.'; re.hidden = !n; };
    F.forEach(f => f.addEventListener('change', e => {
      const i = +e.target.value, b = +f.dataset.b, ok = i === b, r = q('.retour', f); f.dataset.ok = ok ? '1' : '0';
      qq('label', f).forEach((l, k) => { l.classList.toggle('juste', k === b); l.classList.toggle('faux', k === i && !ok); });
      r.hidden = false; r.className = 'retour ' + (ok ? 'ok' : 'non'); q('strong', r).textContent = ok ? 'Juste. ' : 'Faux. '; compte();
    }));
    re.addEventListener('click', () => { F.forEach(f => { delete f.dataset.ok; qq('input', f).forEach(i => { i.checked = false; }); qq('label', f).forEach(l => l.classList.remove('juste', 'faux')); q('.retour', f).hidden = true; }); compte(); q('input', F[0]).focus(); });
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
