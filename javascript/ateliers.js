// Exemples à manipuler : chaque bloc <div class="atelier" data-a="…"> est construit ici
(function () {
  'use strict';
  const qq = (s, e) => [...(e || document).querySelectorAll(s)];
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const bouton = (x, c, f) => { const b = el('button', c, x); b.type = 'button'; if (f) b.addEventListener('click', f); return b; };
  const svg = (t, A) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in A || {}) e.setAttribute(k, A[k]); return e; };
  const calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const fr = v => Calcul.affiche(v), A = {}; let num = 0;
  // Un nombre à régler avec les boutons − et +
  const compteur = (nom, lit, ecrit, min, max) => {
    const z = el('div', 'compteur'), l = el('label', '', nom), i = el('input'), g = el('div'); i.id = l.htmlFor = 'at' + ++num; i.type = 'number'; i.inputMode = 'numeric';
    const pose = v => ecrit(Math.max(min(), Math.min(max(), Math.round(v) || 0)));
    const moins = bouton('−', '', () => pose(lit() - 1)), plus = bouton('+', '', () => pose(lit() + 1));
    moins.setAttribute('aria-label', nom + ' : retirer 1'); plus.setAttribute('aria-label', nom + ' : ajouter 1');
    i.addEventListener('change', () => pose(+i.value)); g.append(moins, i, plus); z.append(l, g);
    z.maj = () => { i.value = lit(); i.min = min(); i.max = max(); moins.disabled = lit() <= min(); plus.disabled = lit() >= max(); };
    return z;
  };
  // Un choix entre plusieurs boutons
  const bascule = (nom, L, lit, ecrit) => {
    const z = el('div', 'bascule'); z.setAttribute('role', 'group'); z.setAttribute('aria-label', nom);
    const B = L.map(([v, t]) => { const b = bouton(t, '', () => ecrit(v)); z.append(b); return [v, b]; });
    z.maj = () => B.forEach(([v, b]) => b.setAttribute('aria-pressed', v === lit())); return z;
  };
  const champ = (nom, i) => { const l = el('label', 'champ-texte'); l.append(el('span', '', nom), i); return l; };
  const texte = (v, max, taille) => { const i = el('input'); i.type = 'text'; i.maxLength = max; i.value = v; i.spellcheck = false; i.autocomplete = 'off'; if (taille) i.size = taille; return i; };

  // ---- La règle des caractères : GAUCHE, DROITE, STXT, NBCAR, CHERCHE, TROUVE, SUPPRESPACE ----
  A.regle = (Z, c) => {
    const M = c.modes || [c.mode]; let mode = M[0], n = c.n === undefined ? 4 : c.n, dep = c.d || 6;
    const ch = texte(c.texte || "L'oiseau est bleu", 40), cq = texte(c.q === undefined ? 'e' : c.q, 10, 6), lon = () => ch.value.length;
    const cn = compteur('Nombre de caractères', () => n, v => { n = v; dessiner(); }, () => 0, () => Math.max(1, lon()));
    const cd = compteur('Départ', () => dep, v => { dep = v; dessiner(); }, () => 1, () => Math.max(1, lon()));
    const choix = M.length > 1 ? bascule('Fonction', M.map(m => [m, m]), () => mode, v => { mode = v; dessiner(); }) : null;
    const lq = champ('Texte cherché', cq), regl = el('div', 'reglages'), cases = el('div', 'cases'), res = el('p', 'resultat');
    cases.setAttribute('role', 'img'); res.setAttribute('role', 'status');
    regl.append(champ('Texte de la cellule A1', ch), cd, cn, lq); if (choix) Z.append(choix); Z.append(regl, cases, res);
    function dessiner() {
      const t = ch.value, l = t.length, avecN = mode === 'GAUCHE' || mode === 'DROITE' || mode === 'STXT', avecQ = mode === 'CHERCHE' || mode === 'TROUVE', rech = cq.value;
      n = Math.min(n, Math.max(1, l)); dep = Math.min(dep, Math.max(1, l));
      cd.hidden = mode !== 'STXT'; cn.hidden = !avecN; lq.hidden = !avecQ; cd.maj(); cn.maj(); if (choix) choix.maj();
      const f = mode === 'STXT' ? `=STXT(A1;${dep};${n})` : avecN ? `=${mode}(A1;${n})` : avecQ ? `=${mode}("${rech.replace(/"/g, '""')}";A1)` : `=${mode}(A1)`;
      const v = Calcul.feuille({ A1: "'" + t, B1: f }, 1, 2).B1, ote = new Set(); let a = 0, b = 0, dit;
      const s = k => k > 1 ? 's' : '';
      if (mode === 'GAUCHE') { b = Math.min(n, l); dit = n === 1 ? 'le premier caractère' : 'les ' + n + ' premiers caractères'; }
      else if (mode === 'DROITE') { a = Math.max(0, l - n); b = l; dit = n === 1 ? 'le dernier caractère' : 'les ' + n + ' derniers caractères'; }
      else if (mode === 'STXT') { a = dep - 1; b = Math.min(l, a + n); dit = n + ' caractère' + s(n) + ' à partir du ' + dep + (dep === 1 ? 'er' : 'e'); }
      else if (mode === 'NBCAR') { b = l; dit = 'le nombre de caractères, espaces comprises'; }
      else if (avecQ) {
        if (typeof v === 'number') { a = v - 1; b = a + (mode === 'CHERCHE' && /[*?]/.test(rech) ? 1 : Math.max(1, rech.length)); dit = 'la position du texte cherché' + (mode === 'TROUVE' ? ', en respectant les majuscules' : ', majuscule ou minuscule'); }
        else dit = mode === 'TROUVE' ? 'ce texte est absent de la cellule, ou écrit avec d’autres majuscules' : 'ce texte est absent de la cellule';
      } else {
        for (let i = 0; i < l; i++) if (t[i] === ' ' && (!t.slice(0, i).trim() || !t.slice(i).trim() || t[i - 1] === ' ')) ote.add(i);
        dit = ote.size ? ote.size + ' espace' + s(ote.size) + ' en trop supprimée' + s(ote.size) : 'aucune espace en trop';
      }
      cases.textContent = '';
      for (let i = 0; i < l; i++) { const k = el('span', 'case' + (t[i] === ' ' ? ' esp' : '') + (ote.has(i) ? ' ote' : i >= a && i < b ? ' pris' : '')); k.append(el('b', '', t[i] === ' ' ? '\u00a0' : t[i]), el('i', '', i + 1)); cases.append(k); }
      if (!l) cases.append(el('span', 'rien', 'La cellule est vide.'));
      cases.setAttribute('aria-label', 'Le texte, caractère par caractère, avec sa position. ' + (ote.size ? 'Espaces supprimées aux positions ' + [...ote].map(i => i + 1).join(', ') + '.' : b > a ? 'Caractères surlignés : de ' + (a + 1) + ' à ' + b + '.' : ''));
      res.textContent = ''; const err = v && v.err;
      res.append(el('code', f.length > 34 ? 'long' : '', f), ' donne ', el('strong', err ? 'erreur' : '', err ? v.err : typeof v === 'string' ? '«\u00a0' + v + '\u00a0»' : fr(v)), '\u00a0: ' + dit + '.');
    }
    ch.addEventListener('input', dessiner); cq.addEventListener('input', dessiner); dessiner();
  };

  // ---- Le chemin de la fonction SI ----
  A.si = (Z, c) => {
    let v = c.v === undefined ? 4 : c.v, op = c.op || '>', s = c.s === undefined ? 3 : c.s; const cel = c.cellule || 'B2', oui = c.oui || 'oui', non = c.non || 'non';
    const so = el('select'); ['>', '>=', '<', '<=', '=', '<>'].forEach(o => so.append(el('option', '', o))); so.value = op; so.addEventListener('change', () => { op = so.value; dessiner(); });
    const cv = compteur(c.nom || 'Nombre en ' + cel, () => v, x => { v = x; dessiner(); }, () => -99, () => 999), cs = compteur('Nombre comparé', () => s, x => { s = x; dessiner(); }, () => -99, () => 999);
    const regl = el('div', 'reglages'), test = el('div', 'test'), vrai = el('div', 'branche'), faux = el('div', 'branche'), br = el('div', 'branches'), res = el('p', 'resultat'), ch = el('div', 'chemin');
    res.setAttribute('role', 'status'); regl.append(cv, champ('Signe', so), cs); br.append(vrai, faux); ch.append(test, br); Z.append(regl, ch, res);
    function dessiner() {
      cv.maj(); cs.maj();
      const f = `=SI(${cel}${op}${s};"${oui}";"${non}")`, d = { [cel]: v, Z9: f, Z8: `=${cel}${op}${s}` }, R = Calcul.feuille(d, 9, 26), ok = R.Z8 === true;
      test.textContent = ''; test.append(el('span', 'petit', 'Condition'), el('code', '', cel + op + s), el('span', 'avec', fr(v) + ' ' + op + ' ' + fr(s) + '\u00a0?'));
      [[vrai, true, oui, 'deuxième'], [faux, false, non, 'troisième']].forEach(([b, x, t, rang]) => { b.className = 'branche' + (ok === x ? ' prise' : ''); b.textContent = ''; b.append(el('strong', '', x ? 'VRAI' : 'FAUX'), el('span', 'petit', rang + ' partie'), el('code', '', '"' + t + '"')); });
      res.textContent = ''; res.append(el('code', 'long', f), ' donne ', el('strong', '', '«\u00a0' + R.Z9 + '\u00a0»'), '\u00a0: la condition est ' + (ok ? 'vraie' : 'fausse') + '.');
    }
    dessiner();
  };

  // ---- La touche F4 et la recopie ----
  A.f4 = Z => {
    const E = [['A1', 'Référence relative', 'La colonne et la ligne suivent la recopie.'], ['$A$1', 'Référence absolue', 'La colonne A et la ligne 1 restent fixes.'], ['A$1', 'Ligne absolue', 'La ligne 1 reste fixe. La colonne suit la recopie.'], ['$A1', 'Colonne absolue', 'La colonne A reste fixe. La ligne suit la recopie.']]; let i = 0;
    const haut = el('div', 'f4-haut'), ref = el('code', 'grand'), nom = el('p', 'f4-nom'), tab = el('table', 'tableau'), tb = el('tbody'), res = el('p', 'resultat');
    const bt = bouton('Appuyer sur F4', 'touche', () => { i = (i + 1) % 4; dessiner(); });
    tab.innerHTML = '<thead><tr><th scope="col">La formule de B2 est recopiée</th><th scope="col">Elle devient</th></tr></thead>'; tab.append(tb); res.setAttribute('role', 'status');
    haut.append(el('span', 'petit', 'Formule écrite en B2'), ref, bt); Z.append(haut, nom, tab, res);
    Z.addEventListener('keydown', e => { if (e.key === 'F4') { e.preventDefault(); bt.click(); } });
    function dessiner() {
      const f = '=' + E[i][0] + '*2'; ref.textContent = f; nom.textContent = ''; nom.append(el('strong', '', E[i][1] + '. '), E[i][2]);
      tb.textContent = '';
      [['en B3, une ligne plus bas', 1, 0], ['en C2, une colonne à droite', 0, 1], ['en C3, en diagonale', 1, 1]].forEach(([t, dl, dc]) => { const r = el('tr'), g = Etapes.decale(f, dl, dc), td = el('td'); td.append(el('code', '', g), g === f ? ' (inchangée)' : ''); r.append(el('th', '', t), td); r.firstChild.scope = 'row'; tb.append(r); });
      res.textContent = i ? 'Appuyez encore sur F4 pour passer à l’écriture suivante.' : 'Appuyez sur F4 : les signes $ apparaissent.';
    }
    dessiner();
  };

  // ---- La poignée de recopie ----
  A.poignee = Z => {
    const J = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], N = 6, D0 = Calcul.lire('01/01/2027').v; let type = 0, fil = null;
    const T = [['Un nombre', '1', i => '1', i => String(1 + i), 'Excel recopie le nombre.', 'Avec Ctrl, Excel ajoute 1 à chaque cellule.'],
      ['Un jour', 'lundi', i => J[i], i => 'lundi', 'Excel continue la série des jours.', 'Avec Ctrl, Excel recopie le même jour.'],
      ['Une date', '01/01/2027', i => Calcul.affiche(D0 + i, 'j'), i => '01/01/2027', 'Excel avance d’un jour à chaque cellule.', 'Avec Ctrl, Excel recopie la même date.'],
      ['Un texte', 'Pommes', i => 'Pommes', i => 'Pommes', 'Excel recopie le texte.', 'Avec Ctrl, Excel recopie aussi le texte.']];
    const choix = bascule('Contenu de la première cellule', T.map((t, i) => [i, t[0]]), () => type, v => { type = v; vider(); });
    const col = el('div', 'colonne-poignee'), C = [], res = el('p', 'resultat'), bts = el('div', 'boutons'); res.setAttribute('role', 'status');
    for (let i = 0; i < N; i++) { const c = el('div', 'cel'); col.append(c); C.push(c); }
    const vider = () => { clearInterval(fil); choix.maj(); C.forEach((c, i) => { c.textContent = i ? '' : T[type][1]; c.className = 'cel' + (i ? '' : ' tire bout'); }); res.textContent = 'La poignée est le petit carré vert, en bas à droite de la cellule.'; };
    const tirer = ctrl => {
      vider(); let i = 1; res.textContent = '';
      const pas = () => { C[i - 1].classList.remove('bout'); C[i].textContent = T[type][ctrl ? 3 : 2](i); C[i].className = 'cel tire bout'; if (++i >= N) { clearInterval(fil); res.textContent = T[type][ctrl ? 5 : 4]; } };
      if (calme) { while (i < N) pas(); } else fil = setInterval(pas, 260);
    };
    bts.append(bouton('Tirer la poignée', '', () => tirer(false)), bouton('Tirer en maintenant Ctrl', '', () => tirer(true)), bouton('Effacer', 'discret', vider));
    Z.append(choix, col, bts, res); vider();
  };

  // ---- Trouver une cellule par son adresse ----
  A.reperer = Z => {
    const NL = 5, NC = 5, TOTAL = 5; let cible = '', fait = 0, bons = 0, rate = false;
    const dire = el('p', 'consigne'), res = el('p', 'resultat'), tab = el('table', 'grille mini'), re = bouton('Recommencer', 'discret', () => { fait = bons = 0; suivante(); }), B = {};
    dire.setAttribute('role', 'status'); res.setAttribute('role', 'status');
    const th = el('thead'), tr = el('tr'); tr.append(el('th')); for (let k = 1; k <= NC; k++) { const h = el('th', '', Calcul.num2col(k)); h.scope = 'col'; tr.append(h); } th.append(tr); tab.append(th);
    const tb = el('tbody'); tab.append(tb);
    for (let r = 1; r <= NL; r++) {
      const l = el('tr'), h = el('th', '', r); h.scope = 'row'; l.append(h);
      for (let k = 1; k <= NC; k++) { const a = Calcul.num2col(k) + r, td = el('td'), b = bouton('', '', () => clic(a)); b.setAttribute('aria-label', 'Cellule'); B[a] = b; td.append(b); l.append(td); }
      tb.append(l);
    }
    const suivante = () => {
      qq('button', tab).forEach(b => { b.className = ''; b.disabled = fait >= TOTAL; }); re.hidden = fait < TOTAL;
      if (fait >= TOTAL) { dire.textContent = 'Terminé.'; res.className = 'resultat'; res.textContent = bons + (bons > 1 ? ' cellules trouvées' : ' cellule trouvée') + ' du premier coup, sur ' + TOTAL + '.'; return; }
      let a; do { a = Calcul.num2col(1 + Math.floor(Math.random() * NC)) + (1 + Math.floor(Math.random() * NL)); } while (a === cible); cible = a; rate = false;
      dire.textContent = ''; dire.append('Cliquez sur la cellule ', el('strong', '', cible), '. ', el('span', 'petit', '(' + (fait + 1) + ' sur ' + TOTAL + ')'));
    };
    const clic = a => {
      if (a === cible) { B[a].className = 'juste'; if (!rate) bons++; fait++; res.className = 'resultat ok'; res.textContent = 'Juste. La colonne ' + a[0] + ' et la ligne ' + a.slice(1) + ' se croisent ici.'; setTimeout(suivante, calme ? 0 : 650); qq('button', tab).forEach(b => { b.disabled = true; }); }
      else { rate = true; B[a].className = 'faux'; res.className = 'resultat non'; res.textContent = 'Faux. Cette cellule est ' + a + '. Dans ' + cible + ', la lettre ' + cible[0] + ' donne la colonne et le chiffre ' + cible.slice(1) + ' donne la ligne.'; }
    };
    Z.append(dire, tab, res, re); suivante(); res.textContent = '';
  };

  // ---- Se déplacer et sélectionner au clavier ----
  A.clavier = Z => {
    const NL = 9, NC = 6, T = [['Produit', 'Ville', 'Mois', 'Quantité'], ['Cahier', 'Lyon', 'janvier', 120], ['Stylo', 'Nantes', 'janvier', 80], ['Classeur', 'Lyon', 'février', 45], ['Cahier', '', 'février', 60], ['Stylo', 'Lyon', 'mars', 150], ['Classeur', 'Nantes', 'mars', 30]];
    const val = (r, k) => (T[r - 1] && T[r - 1][k - 1] !== undefined ? T[r - 1][k - 1] : ''), plein = (r, k) => val(r, k) !== '', dans = (r, k) => r >= 1 && r <= NL && k >= 1 && k <= NC, adr = (r, k) => Calcul.num2col(k) + r;
    const FL = { '1,0': '↓', '-1,0': '↑', '0,1': '→', '0,-1': '←' };
    let act = [1, 1], ext = [1, 1], S = [1, 1, 1, 1], ctrl = true, maj = false, gestes = 0, defi = 0, gagne = false;
    const D = [['Allez tout en bas de la colonne A en un seul geste.', [1, 1], () => act.join() === '7,1' && S.join() === '7,1,7,1', 'Ctrl + ↓'],
      ['Sélectionnez toutes les quantités, de D2 à D7.', [2, 4], () => S.join() === '2,4,7,4', 'Ctrl + Maj + ↓'],
      ['Sélectionnez tout le tableau, de A1 à D7.', [3, 2], () => S.join() === '1,1,7,4', 'Ctrl + A'],
      ['Revenez dans la cellule A1.', [6, 3], () => act.join() === '1,1' && S.join() === '1,1,1,1', 'Ctrl + Origine'],
      ['Descendez avec Ctrl + ↓. Où Excel s’arrête-t-il ?', [1, 2], () => act.join() === '4,2', 'Ctrl + ↓', ' Excel s’arrête en B4, juste avant la cellule vide B5. Un second appui saute jusqu’en B6.']];
    const cadre = el('div', 'clavier'), tab = el('table', 'grille mini'), etat = el('p', 'etat'), pourquoi = el('p', 'resultat'), zd = el('div', 'defi'), dd = el('p'), dr = el('p', 'resultat'), C = {};
    cadre.tabIndex = 0; cadre.setAttribute('role', 'group'); cadre.setAttribute('aria-label', 'Mini-feuille. Utilisez les flèches du clavier, avec Ctrl et Maj.'); etat.setAttribute('role', 'status'); dr.setAttribute('role', 'status');
    const th = el('thead'), l0 = el('tr'); l0.append(el('th')); for (let k = 1; k <= NC; k++) { const h = el('th', '', Calcul.num2col(k)); h.scope = 'col'; l0.append(h); } th.append(l0);
    const tb = el('tbody'); tab.append(th, tb);
    for (let r = 1; r <= NL; r++) { const l = el('tr'), h = el('th', '', r); h.scope = 'row'; l.append(h); for (let k = 1; k <= NC; k++) { const td = el('td', typeof val(r, k) === 'number' ? 'nb' : r === 1 ? 'gras' : '', val(r, k)); td.addEventListener('click', () => { act = ext = [r, k]; S = [r, k, r, k]; dessiner(); }); C[adr(r, k)] = td; l.append(td); } tb.append(l); }
    cadre.append(tab);
    const saut = (r, k, dl, dc) => {
      let nr = r + dl, nk = k + dc; if (!dans(nr, nk)) return [r, k, 'bord'];
      if (plein(r, k) && plein(nr, nk)) { while (dans(nr + dl, nk + dc) && plein(nr + dl, nk + dc)) { nr += dl; nk += dc; } return [nr, nk, 'fin']; }
      while (dans(nr, nk) && !plein(nr, nk)) { nr += dl; nk += dc; }
      return dans(nr, nk) ? [nr, nk, 'saut'] : [nr - dl, nk - dc, 'bord'];
    };
    const region = (r, k) => {
      let a = r, b = k, c = r, d = k, encore = true;
      const ligne = (x, k1, k2) => { for (let y = Math.max(1, k1); y <= Math.min(NC, k2); y++) if (plein(x, y)) return true; return false; }, colonne = (y, r1, r2) => { for (let x = Math.max(1, r1); x <= Math.min(NL, r2); x++) if (plein(x, y)) return true; return false; };
      while (encore) { encore = false; if (a > 1 && ligne(a - 1, b - 1, d + 1)) { a--; encore = true; } if (c < NL && ligne(c + 1, b - 1, d + 1)) { c++; encore = true; } if (b > 1 && colonne(b - 1, a - 1, c + 1)) { b--; encore = true; } if (d < NC && colonne(d + 1, a - 1, c + 1)) { d++; encore = true; } }
      return [a, b, c, d];
    };
    const geste = (nom, f) => {
      gestes++; const x = f(); pourquoi.textContent = ''; pourquoi.append(el('strong', '', nom + '. '), x || ''); dessiner();
      if (!gagne && D[defi][2]()) { gagne = true; dr.className = 'resultat ok'; dr.textContent = (gestes === 1 ? 'Réussi en un seul geste.' : 'Réussi en ' + gestes + ' gestes. Avec ' + D[defi][3] + ', un seul suffit.') + (D[defi][4] || '') + (defi === D.length - 1 ? ' Vous avez terminé les cinq défis.' : ''); suivant.hidden = defi === D.length - 1; }
    };
    const vers = (r, k, m) => { ext = [r, k]; if (!m) act = [r, k]; S = [Math.min(act[0], r), Math.min(act[1], k), Math.max(act[0], r), Math.max(act[1], k)]; };
    const bouger = (dl, dc, c, m) => geste((c ? 'Ctrl + ' : '') + (m ? 'Maj + ' : '') + FL[dl + ',' + dc], () => {
      const [r0, k0] = m ? ext : act; let r, k, dit = '';
      if (c) { const s = saut(r0, k0, dl, dc); r = s[0]; k = s[1]; dit = s[2] === 'saut' ? 'Arrêt en ' + adr(r, k) + ' : c’est la première cellule remplie dans cette direction.' : s[2] === 'fin' && dans(r + dl, k + dc) ? 'Arrêt en ' + adr(r, k) + ' : la cellule suivante, ' + adr(r + dl, k + dc) + ', est vide.' : s[2] === 'fin' ? 'Arrêt en ' + adr(r, k) + ' : c’est le bord de la feuille.' : 'Plus aucune cellule remplie dans cette direction : arrêt au bord de la mini-feuille. Dans Excel, le bord est bien plus loin.'; }
      else { r = Math.max(1, Math.min(NL, r0 + dl)); k = Math.max(1, Math.min(NC, k0 + dc)); }
      vers(r, k, m); return dit;
    });
    const origine = m => geste('Ctrl + ' + (m ? 'Maj + ' : '') + 'Origine', () => { vers(1, 1, m); return 'A1 est la première cellule de la feuille.'; });
    const fin = m => geste('Ctrl + ' + (m ? 'Maj + ' : '') + 'Fin', () => { vers(T.length, 4, m); return 'D7 est la dernière cellule utilisée : dernière ligne et dernière colonne remplies.'; });
    const tout = () => geste('Ctrl + A', () => {
      const R = region(act[0], act[1]), isolee = R[0] === R[2] && R[1] === R[3] && !plein(act[0], act[1]);
      if (isolee || S.join() === R.join() || S.join() === [1, 1, NL, NC].join()) { S = [1, 1, NL, NC]; ext = [NL, NC]; return isolee ? 'La cellule active est isolée : toute la feuille est sélectionnée.' : 'Deuxième appui : toute la feuille est sélectionnée.'; }
      S = R; ext = [R[2], R[3]]; return 'Le tableau autour de la cellule active est sélectionné. Un second appui sélectionne toute la feuille.';
    });
    cadre.addEventListener('keydown', e => {
      const f = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[e.key], c = e.ctrlKey || e.metaKey;
      if (f) { e.preventDefault(); bouger(f[0], f[1], c, e.shiftKey); }
      else if (c && e.key === 'Home') { e.preventDefault(); origine(e.shiftKey); }
      else if (c && e.key === 'End') { e.preventDefault(); fin(e.shiftKey); }
      else if (c && e.key.toLowerCase() === 'a') { e.preventDefault(); tout(); }
    });
    // Touches à l’écran, pour la souris et les écrans tactiles
    const pave = el('div', 'pave'), bc = bouton('Ctrl', 'touche', () => { ctrl = !ctrl; dessiner(); }), bm = bouton('Maj', 'touche', () => { maj = !maj; dessiner(); }), fl = el('div', 'fleches'), autres = el('div', 'boutons');
    [['↑', -1, 0, 'Flèche vers le haut'], ['←', 0, -1, 'Flèche vers la gauche'], ['↓', 1, 0, 'Flèche vers le bas'], ['→', 0, 1, 'Flèche vers la droite']].forEach(([t, dl, dc, n]) => { const b = bouton(t, 'touche', () => bouger(dl, dc, ctrl, maj)); b.setAttribute('aria-label', n); fl.append(b); });
    const mod = el('div', 'modif'); mod.append(el('span', 'petit', 'Touches maintenues'), bc, bm);
    autres.append(bouton('Ctrl + Origine', 'touche', () => origine(maj)), bouton('Ctrl + Fin', 'touche', () => fin(maj)), bouton('Ctrl + A', 'touche', tout)); pave.append(mod, fl, autres);
    const poser = i => { defi = i; gestes = 0; gagne = false; act = ext = D[i][1].slice(); S = [act[0], act[1], act[0], act[1]]; dd.textContent = ''; dd.append(el('strong', '', 'Défi ' + (i + 1) + ' sur ' + D.length + '. '), 'Vous partez de ' + adr(act[0], act[1]) + '. ' + D[i][0]); dr.textContent = ''; dr.className = 'resultat'; pourquoi.textContent = ''; suivant.hidden = true; dessiner(); };
    const suivant = bouton('Défi suivant', '', () => { poser(defi + 1); cadre.focus(); }), refaire = bouton('Reprendre ce défi', 'discret', () => { poser(defi); cadre.focus(); }), bd = el('div', 'boutons');
    bd.append(suivant, refaire); zd.append(dd, dr, bd);
    function dessiner() {
      for (let r = 1; r <= NL; r++) for (let k = 1; k <= NC; k++) { const t = C[adr(r, k)]; t.classList.toggle('sel', r >= S[0] && r <= S[2] && k >= S[1] && k <= S[3]); t.classList.toggle('ici', r === act[0] && k === act[1]); }
      const n = (S[2] - S[0] + 1) * (S[3] - S[1] + 1);
      etat.textContent = 'Cellule active : ' + adr(act[0], act[1]) + '. ' + (n > 1 ? 'Sélection : ' + adr(S[0], S[1]) + ':' + adr(S[2], S[3]) + ', ' + n + ' cellules.' : 'Une seule cellule sélectionnée.');
      bc.setAttribute('aria-pressed', ctrl); bm.setAttribute('aria-pressed', maj);
    }
    Z.append(zd, cadre, etat, pave, pourquoi); poser(0);
  };

  // ---- Renommer et colorer les onglets des feuilles ----
  A.onglets = Z => {
    const C = [['', '', 'Aucune couleur', ''], ['#C0392B', '#F4D3CF', 'Rouge', '#fff'], ['#E67E22', '#FADFC6', 'Orange', '#17231C'], ['#F1C40F', '#FBF0C0', 'Jaune', '#17231C'], ['#1E8449', '#CDE8D6', 'Vert', '#fff'], ['#2471A3', '#CFE2F0', 'Bleu', '#fff'], ['#7D3C98', '#E4D3EC', 'Violet', '#fff']];
    const T = [{ n: 'Feuil1', c: 0 }, { n: 'Feuil2', c: 0 }, { n: 'Feuil3', c: 0 }]; let actif = 0, edit = -1;
    const page = el('div', 'page-feuille'), barre = el('div', 'barre-onglets'), res = el('p', 'resultat'), pal = el('div', 'palette'), regl = el('div', 'reglages'); res.setAttribute('role', 'status');
    const refus = (n, i) => !n ? 'Excel refuse un nom vide.' : /[\\/?*:[\]]/.test(n) ? 'Excel refuse ce nom : il contient le signe ' + /[\\/?*:[\]]/.exec(n)[0] + '.' : T.some((t, k) => k !== i && t.n.toLowerCase() === n.toLowerCase()) ? 'Excel refuse ce nom : une autre feuille le porte déjà.' : '';
    const valider = (i, v, garder) => {
      const n = v.trim(), r = n === T[i].n ? '' : refus(n, i);
      if (r) { res.className = 'resultat non'; res.textContent = r; if (garder) return false; } else if (n !== T[i].n) { T[i].n = n; res.className = 'resultat ok'; res.textContent = 'La feuille s’appelle maintenant «\u00a0' + n + '\u00a0».'; }
      edit = -1; dessiner(); return true;
    };
    function dessiner(focus) {
      barre.textContent = '';
      T.forEach((t, i) => {
        if (i === edit) {
          const inp = texte(t.n, 31, 14); inp.className = 'onglet'; inp.setAttribute('aria-label', 'Nouveau nom de la feuille, 31 caractères au maximum');
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (valider(i, inp.value, true)) barre.children[i].focus(); else inp.select(); } if (e.key === 'Escape') { edit = -1; dessiner(i); } });
          inp.addEventListener('blur', () => { if (edit === i) valider(i, inp.value, false); });
          barre.append(inp); setTimeout(() => { inp.focus(); inp.select(); });
        } else {
          const b = bouton(t.n, 'onglet' + (i === actif ? ' actif' : ''), () => { actif = i; dessiner(i); }), c = C[t.c];
          b.setAttribute('aria-pressed', i === actif); b.addEventListener('dblclick', () => { actif = i; edit = i; dessiner(); });
          if (c[0]) { b.style.background = i === actif ? c[1] : c[0]; b.style.color = i === actif ? '#17231C' : c[3]; b.style.borderBottomColor = c[0]; }
          barre.append(b);
        }
      });
      page.textContent = ''; page.append('Feuille affichée : ', el('strong', '', T[actif].n));
      qq('button', pal).forEach((b, k) => b.setAttribute('aria-pressed', k === T[actif].c));
      if (focus !== undefined && barre.children[focus]) barre.children[focus].focus();
    }
    C.forEach((c, k) => { const b = bouton('', 'pastille', () => { T[actif].c = k; res.className = 'resultat'; res.textContent = k ? 'Onglet ' + c[2].toLowerCase() + '. La feuille ouverte garde une couleur pâle : cliquez sur un autre onglet pour voir la couleur vive.' : 'La couleur est retirée.'; dessiner(); }); b.setAttribute('aria-label', c[2]); b.title = c[2]; if (c[0]) b.style.background = c[0]; pal.append(b); });
    const gp = el('div', 'groupe'); gp.append(el('span', 'petit', 'Couleur de l’onglet sélectionné'), pal);
    regl.append(bouton('Renommer l’onglet sélectionné', '', () => { edit = actif; dessiner(); }), gp);
    Z.append(page, barre, regl, res); res.textContent = 'Double-cliquez sur un onglet pour le renommer.'; dessiner();
  };

  // ---- La fenêtre d’Excel : le ruban et ses affichages, les zones de la fenêtre ----
  const GROUPES = { Accueil: ['Presse-papiers', 'Police', 'Alignement', 'Nombre', 'Styles', 'Cellules', 'Édition'], Insertion: ['Tableaux', 'Illustrations', 'Graphiques', 'Filtres', 'Liens', 'Texte'], 'Mise en page': ['Thèmes', 'Mise en page', 'Mise à l’échelle', 'Organiser'], Formules: ['Bibliothèque de fonctions', 'Noms définis', 'Vérification des formules', 'Calcul'], 'Données': ['Trier et filtrer', 'Outils de données', 'Prévision', 'Plan'], 'Révision': ['Vérification', 'Commentaires', 'Protéger'], Affichage: ['Modes d’affichage', 'Afficher', 'Zoom', 'Fenêtre'] };
  const commandes = (z, onglet) => { z.textContent = ''; GROUPES[onglet].forEach(g => { const d = el('span', 'f-groupe'), b = el('span', 'f-boutons'); for (let i = 0; i < 3; i++) b.append(el('i')); d.append(b, el('span', '', g)); z.append(d); }); };
  A.ruban = Z => {
    const E = [['Toujours afficher le ruban', 'Le ruban est toujours affiché. Ctrl + F1 ou un double-clic sur un onglet le réduit.'], ['Afficher les onglets uniquement', 'Seuls les noms des onglets sont visibles. Cliquez sur un onglet : le ruban s’ouvre le temps d’une commande.'], ['Mode plein écran', 'La feuille occupe toute la fenêtre. Cliquez sur la bande du haut pour revoir le ruban.']];
    let etat = 0, onglet = 'Accueil', temp = false;
    const fen = el('div', 'fenetre'), haut = bouton('', 'f-titre', () => { if (etat === 2) { temp = !temp; dessiner(); } }), og = el('div', 'f-onglets'), cm = el('div', 'f-commandes'), gr = bouton('', 'f-grille', () => { if (temp) { temp = false; dessiner(); } }), res = el('p', 'resultat'); res.setAttribute('role', 'status');
    gr.setAttribute('aria-label', 'La feuille de calcul');
    const choix = bascule('Affichage du ruban', E.map((e, i) => [i, e[0]]), () => etat, v => { etat = v; temp = false; dessiner(); });
    const f1 = bouton('Ctrl + F1', 'touche', () => { etat = etat === 0 ? 1 : 0; temp = false; dessiner(); });
    og.append(el('span', 'fichier', 'Fichier'));
    Object.keys(GROUPES).forEach(n => { const b = bouton(n, '', () => { onglet = n; if (etat > 0) temp = true; dessiner(); }); b.addEventListener('dblclick', () => { etat = etat === 0 ? 1 : 0; temp = false; dessiner(); }); og.append(b); });
    Z.addEventListener('keydown', e => { if (e.key === 'F1' && e.ctrlKey) { e.preventDefault(); f1.click(); } });
    function dessiner() {
      choix.maj(); commandes(cm, onglet); og.hidden = etat === 2 && !temp; cm.hidden = etat > 0 && !temp;
      haut.textContent = etat === 2 && !temp ? '···' : 'Classeur1 – Excel'; haut.setAttribute('aria-label', etat === 2 ? 'Bande du haut : afficher le ruban' : 'Barre de titre'); fen.classList.toggle('plein', etat === 2 && !temp);
      qq('button', og).forEach(b => b.setAttribute('aria-pressed', b.textContent === onglet && !cm.hidden));
      res.textContent = temp ? 'Le ruban est ouvert le temps d’une commande. Un clic dans la feuille le referme.' : E[etat][1];
    }
    const regl = el('div', 'reglages'); regl.append(choix, f1); fen.append(haut, og, cm, gr); Z.append(regl, fen, res); dessiner();
  };
  A.fenetre = Z => {
    const INFO = { onglets: ['Les onglets du ruban', 'Accueil, Insertion, Formules… Chaque onglet ouvre une famille de commandes.', ''], ruban: ['Le ruban', 'Le bandeau d’outils. Il a disparu ? Appuyez sur Ctrl + F1.', ['excel-gerer-le-ruban-dans-excel.html', 'Afficher ou masquer le ruban']], nom: ['La zone Nom', 'Elle affiche l’adresse de la cellule sélectionnée, ici C2. Écrivez-y un nom pour nommer la cellule.', ['excel-nom-cellule.html', 'Donner un nom à une cellule']], formule: ['La barre de formule', 'Elle montre le contenu de la cellule : ici, la formule =B2*2. La cellule affiche le résultat : 8.', ['excel-formules.html', 'Écrire une formule']], colonnes: ['Les en-têtes de colonnes', 'Une lettre par colonne. Un clic sur une lettre sélectionne toute la colonne.', ''], lignes: ['Les numéros de lignes', 'Un numéro par ligne. Un clic sur un numéro sélectionne toute la ligne.', ['excel-inserer-ligne.html', 'Insérer une ligne']], cellule: ['La cellule active', 'La cellule sélectionnée, entourée en vert. Son adresse réunit la lettre de la colonne et le numéro de la ligne : C2.', ''], poignee: ['La poignée de recopie', 'Le petit carré en bas à droite de la cellule. Tirez ce carré pour recopier ou numéroter.', ''], feuilles: ['Les onglets des feuilles', 'Un classeur contient plusieurs feuilles. Double-cliquez sur un onglet pour le renommer.', ['excel-feuille-nom-onglet.html', 'Renommer une feuille']] };
    const fen = el('div', 'fenetre anatomie'), exp = el('div', 'explication'), Zs = {}; let n = 0; exp.setAttribute('role', 'status');
    const zone = (id, c) => { const b = bouton('', 'zone ' + c, () => choisir(id)); b.setAttribute('aria-label', ++n + '. ' + INFO[id][0]); b.append(el('span', 'num', n)); Zs[id] = b; return b; };
    const choisir = id => { for (const k in Zs) Zs[k].setAttribute('aria-pressed', k === id); exp.textContent = ''; const p = el('p', '', INFO[id][1]); exp.append(el('h3', '', INFO[id][0]), p); if (INFO[id][2]) { const a = el('a', '', INFO[id][2][1]); a.href = INFO[id][2][0]; exp.append(a); } };
    const og = zone('onglets', 'f-onglets'); ['Fichier', 'Accueil', 'Insertion', 'Formules', 'Données'].forEach((t, i) => og.append(el('span', i ? (i === 1 ? 'choisi' : '') : 'fichier', t)));
    const rb = zone('ruban', 'f-commandes'), nr = rb.firstChild; commandes(rb, 'Accueil'); rb.append(nr);
    const barre = el('div', 'f-barre'), zn = zone('nom', 'f-nom'), zf = zone('formule', 'f-formule'); zn.append('C2'); zf.append(el('i', '', 'fx'), ' =B2*2'); barre.append(zn, zf);
    const fe = el('div', 'f-feuille'), zc = zone('colonnes', 'f-colonnes'), zl = zone('lignes', 'f-lignes'), cel = el('div', 'f-cellules');
    ['A', 'B', 'C', 'D'].forEach(x => zc.append(el('span', '', x))); [1, 2, 3, 4].forEach(x => zl.append(el('span', '', x)));
    [['Fruit', 'Quantité', 'Double', ''], ['Pommes', '4', '8', ''], ['Poires', '7', '14', ''], ['', '', '', '']].forEach((L, r) => L.forEach((v, k) => {
      if (r === 1 && k === 2) { const za = zone('cellule', 'f-active'), zp = zone('poignee', 'f-poignee'), w = el('div', 'f-cel porte'); za.append(v); zp.append(el('i')); w.append(za, zp); cel.append(w); }
      else cel.append(el('div', 'f-cel' + (r === 0 ? ' gras' : /^\d/.test(v) ? ' nb' : ''), v));
    }));
    fe.append(el('span', 'f-coin'), zc, zl, cel);
    const zo = zone('feuilles', 'f-feuilles'); ['Feuil1', 'Feuil2', '+'].forEach((t, i) => zo.append(el('span', i ? '' : 'choisi', t)));
    fen.append(og, rb, barre, fe, zo); exp.append(el('p', '', 'Cliquez sur une zone numérotée pour connaître son nom et son rôle.')); Z.append(fen, exp);
  };

  // ---- Insérer ou supprimer une ligne : la formule du total suit-elle ? ----
  A.inserer = Z => {
    const DEP = [['Cahier', '12'], ['Stylo', '8'], ['Classeur', '15']], MAX = 7; let L, a, b, sel, dit;
    const tab = el('table', 'grille mini'), tb = el('tbody'), res = el('p', 'resultat'), barre = el('p', 'f-ligne'), bts = el('div', 'boutons'); res.setAttribute('role', 'status');
    tab.innerHTML = '<thead><tr><th></th><th scope="col">A</th><th scope="col">B</th></tr></thead>'; tab.append(tb);
    const debut = () => { L = DEP.map(x => x.slice()); a = 2; b = 4; sel = 3; dit = 'La ligne 3 est sélectionnée. Insérez une ligne : Excel la place au-dessus.'; dessiner(); };
    const total = () => 2 + L.length, f = () => '=SOMME(B' + a + ':B' + b + ')';
    const inserer = () => {
      if (L.length >= MAX) { dit = 'Cet exemple s’arrête à ' + MAX + ' lignes de données. Supprimez une ligne ou rétablissez l’exemple.'; return dessiner(); }
      const s = sel, avant = f(); L.splice(s - 2, 0, ['', '']);
      if (s <= a) { a++; b++; dit = 'Nouvelle ligne ' + s + ', au-dessus de la plage. La plage a glissé vers le bas : ' + avant + ' est devenue ' + f() + '. La nouvelle ligne reste hors du total.'; }
      else if (s <= b) { b++; dit = 'Nouvelle ligne ' + s + ', à l’intérieur de la plage. La formule s’est agrandie : ' + avant + ' est devenue ' + f() + '.'; }
      else dit = 'Nouvelle ligne ' + s + ', entre la dernière donnée et le total. La formule reste ' + f() + '. Contrôlez la plage du total après chaque ajout à cet endroit.';
      dessiner(s);
    };
    const supprimer = () => {
      const s = sel, avant = f();
      if (s === total()) { dit = 'Gardez la ligne du total pour cet exemple.'; return dessiner(); }
      if (s >= a && s <= b && a === b) { dit = 'Cette ligne est la seule de la plage. Dans Excel, la supprimer donnerait l’erreur #REF! dans la formule du total.'; return dessiner(); }
      L.splice(s - 2, 1);
      if (s < a) { a--; b--; } else if (s <= b) b--;
      dit = 'Ligne ' + s + ' supprimée. ' + (avant === f() ? 'La formule reste ' + f() + '.' : avant + ' est devenue ' + f() + '.'); sel = Math.min(s, total()); dessiner();
    };
    function dessiner(focus) {
      tb.textContent = '';
      const ligne = (r, c1, c2, cl) => { const l = el('tr', cl + (r === sel ? ' choisie' : '')), h = el('th'), n = bouton(String(r), '', () => { sel = r; dit = 'La ligne ' + r + ' est sélectionnée.'; dessiner(); }); n.setAttribute('aria-label', 'Sélectionner la ligne ' + r); n.setAttribute('aria-pressed', r === sel); h.scope = 'row'; h.append(n); l.append(h, c1, c2); tb.append(l); };
      const t1 = el('tr', 'titres'); t1.append(el('th', '', '1'), el('td', 'gras', 'Article'), el('td', 'gras', 'Quantité')); t1.firstChild.scope = 'row'; tb.append(t1);
      let somme = 0, oubli = false;
      L.forEach((x, i) => {
        const r = i + 2, d1 = el('td', 'ed'), d2 = el('td', 'ed nb'), i1 = texte(x[0], 14, 9), i2 = texte(x[1], 6, 5), compte = r >= a && r <= b, v = Calcul.lire(x[1]).v;
        i1.setAttribute('aria-label', 'Cellule A' + r); i2.setAttribute('aria-label', 'Cellule B' + r); i2.inputMode = 'decimal';
        i1.addEventListener('input', () => { x[0] = i1.value; }); i2.addEventListener('change', () => { x[1] = i2.value; dit = ''; dessiner(); });
        if (compte && typeof v === 'number') somme += v; if (!compte && x[1] !== '') oubli = true;
        d1.append(i1); d2.append(i2); ligne(r, d1, d2, compte ? 'dans' : 'hors'); if (focus === r) setTimeout(() => i1.focus());
      });
      const tt = el('td', 'nb gras', fr(somme)); ligne(total(), el('td', 'gras', 'Total'), tt, 'somme');
      barre.textContent = ''; barre.append(el('span', 'petit', 'Formule de B' + total()), el('code', '', f()));
      res.textContent = dit + (oubli ? ' Attention : une quantité est écrite hors de la plage. Le total l’ignore.' : '');
    }
    bts.append(bouton('Insérer une ligne', '', inserer), bouton('Supprimer la ligne', '', supprimer), bouton('Rétablir l’exemple', 'discret', debut));
    Z.append(bts, tab, barre, res); debut();
  };

  // ---- Verrouiller des cellules, puis protéger la feuille ----
  A.proteger = Z => {
    const DEP = ['12', '5', '=B1*B2'], NOM = ['Prix', 'Quantité', 'Total']; let d, V, prot, dit;
    const tab = el('table', 'grille mini'), tb = el('tbody'), res = el('p', 'resultat'), bp = bouton('', '', () => { prot = !prot; dit = ''; dessiner(); }), bts = el('div', 'boutons'); res.setAttribute('role', 'status');
    tab.innerHTML = '<thead><tr><th></th><th scope="col">A</th><th scope="col">B</th><th scope="col" class="hors">Format de cellule</th></tr></thead>'; tab.append(tb);
    const debut = () => { d = DEP.slice(); V = [true, true, true]; prot = false; dit = ''; dessiner(); };
    function dessiner(focus) {
      const R = Calcul.feuille({ B1: d[0], B2: d[1], B3: d[2] }, 3, 2); tb.textContent = '';
      d.forEach((x, i) => {
        const l = el('tr'), h = el('th', '', i + 1), c = el('td', 'ed nb' + (i === 2 ? ' gras' : '')), inp = texte(Calcul.affiche(R['B' + (i + 1)]), 12, 8), v = el('td', 'hors'), lab = el('label'), cb = el('input'), bloque = prot && V[i];
        h.scope = 'row'; inp.setAttribute('aria-label', 'Cellule B' + (i + 1) + (V[i] ? ', verrouillée' : ', déverrouillée')); inp.readOnly = bloque; c.classList.toggle('bloque', bloque);
        inp.addEventListener('focus', () => { inp.value = d[i]; });
        inp.addEventListener('blur', () => { if (inp.value !== d[i]) { d[i] = inp.value; dit = i === 2 && d[2][0] !== '=' ? 'Vous venez de remplacer la formule du total par une valeur. C’est ce que la protection évite.' : ''; } dessiner(); });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); else if (bloque && e.key.length === 1) { res.className = 'resultat non'; res.textContent = 'Excel refuse : la cellule B' + (i + 1) + ' est verrouillée et la feuille est protégée.'; } });
        cb.type = 'checkbox'; cb.checked = V[i]; cb.disabled = prot; cb.addEventListener('change', () => { V[i] = cb.checked; dit = ''; dessiner('c' + i); }); cb.dataset.k = 'c' + i;
        lab.append(cb, ' Verrouillée'); v.append(lab); c.append(inp); l.append(h, el('td', i === 2 ? 'gras' : '', NOM[i]), c, v); tb.append(l);
      });
      bp.textContent = prot ? 'Ôter la protection de la feuille' : 'Protéger la feuille'; bp.setAttribute('aria-pressed', prot);
      const formule = d[2][0] === '=', bon = prot && !V[0] && !V[1] && V[2] && formule;
      res.className = 'resultat' + (bon ? ' ok' : ''); res.textContent = dit || (bon ? 'Réglage réussi : le prix et la quantité se modifient, la formule du total est à l’abri.' : !prot ? 'La feuille est sans protection : le verrou reste sans effet, toutes les cellules se modifient.' : V[0] && V[1] ? 'La feuille est protégée et le prix comme la quantité sont verrouillés : leur saisie est bloquée.' : !V[2] ? 'La feuille est protégée, mais la cellule du total est déverrouillée : sa formule peut encore être effacée.' : 'La feuille est protégée. Les cellules verrouillées refusent la saisie.');
      if (prot) res.textContent += dit ? '' : ' Pour changer un verrou, ôtez d’abord la protection.';
      if (focus) { const x = tb.querySelector('[data-k="' + focus + '"]'); if (x) x.focus(); }
    }
    bts.append(bp, bouton('Rétablir l’exemple', 'discret', debut)); Z.append(tab, bts, res); debut();
  };

  // ---- Choisir les colonnes d’un graphique ----
  A.graphique = Z => {
    const MOIS = ['Janvier', 'Février', 'Mars', 'Avril'], S = [['Ventes', ['120', '135', '150', '140'], '#17693F'], ['Coûts', ['80', '90', '85', '100'], '#1D5FB8'], ['Bénéfice', ['40', '45', '65', '40'], '#9A5B00']]; let pris = [true, false, false], type = 'b';
    const tab = el('table', 'grille mini'), zone = el('div', 'dessin-graphique'), leg = el('p', 'legende'), res = el('p', 'resultat'); res.setAttribute('role', 'status');
    const choix = bascule('Type de graphique', [['b', 'Histogramme'], ['c', 'Courbe']], () => type, v => { type = v; dessiner(); });
    const th = el('thead'), l0 = el('tr'), l1 = el('tr'); l0.append(el('th')); l1.append(el('th', '', '1'), el('td', 'gras', 'Mois'));
    ['A', 'B', 'C', 'D'].forEach(x => { const h = el('th', '', x); h.scope = 'col'; l0.append(h); });
    S.forEach((s, i) => { const td = el('td', 'gras'), lab = el('label'), cb = el('input'); cb.type = 'checkbox'; cb.checked = pris[i]; cb.addEventListener('change', () => { pris[i] = cb.checked; dessiner(); }); lab.append(cb, ' ' + s[0]); td.append(lab); l1.append(td); });
    th.append(l0); const tb = el('tbody'); tb.append(l1); tab.append(th, tb);
    MOIS.forEach((m, r) => { const l = el('tr'); l.append(el('th', '', r + 2), el('td', '', m)); S.forEach((s, i) => { const td = el('td', 'ed nb'), inp = texte(s[1][r], 7, 5); inp.inputMode = 'decimal'; inp.setAttribute('aria-label', s[0] + ' en ' + m.toLowerCase()); inp.addEventListener('input', () => { s[1][r] = inp.value; dessiner(); }); td.append(inp); l.append(td); }); tb.append(l); });
    function dessiner() {
      choix.maj(); const P = S.map((s, i) => i).filter(i => pris[i]), V = P.map(i => S[i][1].map(x => Calcul.lire(x).v)); zone.textContent = ''; leg.textContent = '';
      qq('tbody td', tab).forEach(td => { const k = td.cellIndex - 2; td.classList.toggle('sel', td.cellIndex === 1 || pris[k]); });
      if (!P.length) { res.textContent = 'Cochez au moins une colonne de nombres : sans elle, le graphique est vide.'; return; }
      if (V.some(L => L.some(v => typeof v !== 'number' || v < 0))) { res.textContent = 'Écrivez des nombres positifs dans les colonnes cochées.'; return; }
      const ma = Math.max(1, ...[].concat(...V)), brut = ma / 4, p10 = Math.pow(10, Math.floor(Math.log10(brut))), pas = [1, 2, 2.5, 5, 10].map(m => m * p10).find(x => x >= brut), haut = Math.ceil(ma / pas) * pas;
      const W = 640, H = 300, G = 50, D = 12, T = 14, B = 34, y = v => T + (H - T - B) * (1 - v / haut), lg = (W - G - D) / MOIS.length, g = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img' });
      g.setAttribute('aria-label', (type === 'b' ? 'Histogramme' : 'Courbe') + ' : ' + P.map(i => S[i][0]).join(', ') + ', de janvier à avril.');
      for (let v = 0; v <= haut + 1e-9; v += pas) { g.append(svg('line', { x1: G, x2: W - D, y1: y(v), y2: y(v), class: v ? 'grille-g' : 'axe-g' })); const t = svg('text', { x: G - 8, y: y(v) + 5, 'text-anchor': 'end' }); t.textContent = fr(v); g.append(t); }
      MOIS.forEach((m, r) => { const t = svg('text', { x: G + lg * (r + .5), y: H - 10, 'text-anchor': 'middle' }); t.textContent = m; g.append(t); });
      P.forEach((i, n) => {
        if (type === 'b') { const l = Math.min(46, lg * .8 / P.length); V[n].forEach((v, r) => { const x = G + lg * (r + .5) - l * P.length / 2 + l * n, b = svg('rect', { x: x + 1, y: y(v), width: l - 2, height: Math.max(0, y(0) - y(v)), fill: S[i][2] }), tt = svg('title'); tt.textContent = S[i][0] + ', ' + MOIS[r].toLowerCase() + ' : ' + fr(v); b.append(tt); g.append(b); }); }
        else { g.append(svg('polyline', { points: V[n].map((v, r) => (G + lg * (r + .5)) + ',' + y(v)).join(' '), fill: 'none', stroke: S[i][2], 'stroke-width': 3 })); V[n].forEach((v, r) => { const c = svg('circle', { cx: G + lg * (r + .5), cy: y(v), r: 5, fill: S[i][2] }), tt = svg('title'); tt.textContent = S[i][0] + ', ' + MOIS[r].toLowerCase() + ' : ' + fr(v); c.append(tt); g.append(c); }); }
        const e = el('span'), k = el('i'); k.style.background = S[i][2]; e.append(k, S[i][0]); leg.append(e);
      });
      zone.append(g);
      const col = i => Calcul.num2col(i + 2), suite = P.every((i, n) => i === n), blocs = []; let dep = P[0], prec = P[0];
      P.slice(1).concat([-9]).forEach(i => { if (i !== prec + 1) { blocs.push(col(dep) + '1:' + col(prec) + '5'); dep = i; } prec = i; });
      if (P[0] === 0) blocs[0] = 'A1:' + blocs[0].split(':')[1]; else blocs.unshift('A1:A5');
      res.textContent = suite ? 'Sélection : A1:' + col(P[P.length - 1]) + '5. Les colonnes se touchent : c’est une plage continue.' : 'Sélection : ' + blocs.join(' et ') + '. Les colonnes sont séparées : dans Excel, sélectionnez la première, puis les autres en maintenant Ctrl.';
    }
    Z.append(choix, tab, zone, leg, res); dessiner();
  };

  // ---- RECHERCHEV : la recherche, ligne par ligne ----
  A.cherche = (Z, c) => {
    const T = c.t || [['Cahier', 2.5], ['Classeur', 4.2], ['Stylo', 1.2], ['Gomme', 0.8], ['Règle', 1.5], ['Trousse', 6.9]], ABS = c.absent || 'Compas', N = T.length, prix = v => Calcul.affiche(v, 'e'); let fil = null;
    const tab = el('table', 'grille mini'), tb = el('tbody'), so = el('select'), jour = el('ol', 'journal'), C = {}, form = el('p', 'f-ligne'); jour.setAttribute('aria-live', 'polite');
    tab.innerHTML = '<thead><tr><th></th><th scope="col">A</th><th scope="col">B</th><th scope="col" class="etroit">C</th><th scope="col">D</th><th scope="col">E</th></tr></thead>'; tab.append(tb);
    T.concat([[ABS]]).forEach(x => { const o = el('option', '', x[0]); o.value = x[0]; so.append(o); }); so.value = T[2][0]; so.setAttribute('aria-label', 'Cellule D2 : produit cherché');
    for (let r = 1; r <= N + 1; r++) {
      const l = el('tr'), h = el('th', '', r); h.scope = 'row'; l.append(h);
      ['A', 'B', 'C', 'D', 'E'].forEach((k, j) => { const td = el('td', j === 2 ? 'etroit' : r === 1 ? 'gras' : j === 1 || j === 4 ? 'nb' : ''); if (j < 2) td.textContent = r === 1 ? ['Produit', 'Prix'][j] : j ? prix(T[r - 2][1]) : T[r - 2][0]; else if (r === 1 && j > 2) td.textContent = ['Produit', 'Prix'][j - 3]; else if (r === 2 && j === 3) { td.className = 'ed'; td.append(so); } C[k + r] = td; l.append(td); });
      tb.append(l);
    }
    form.append(el('span', 'petit', 'Formule de E2'), el('code', 'long', '=RECHERCHEV(D2;A2:B' + (N + 1) + ';2;FAUX)'));
    const vider = () => { clearInterval(fil); for (const a in C) C[a].classList.remove('vu', 'non', 'oui', 'lu'); C.E2.textContent = ''; C.E2.classList.remove('erreur'); jour.textContent = ''; lancer.disabled = false; };
    const lancer = bouton('Lancer la recherche', '', () => {
      vider(); lancer.disabled = true; const q = so.value, i = T.findIndex(x => x[0] === q), P = [];
      P.push(() => { C.D2.classList.add('lu'); return 'Excel lit la valeur cherchée en D2 : ' + q + '.'; });
      for (let r = 0; r < N && (i < 0 || r <= i); r++) P.push(() => { if (r) C['A' + (r + 1)].classList.replace('vu', 'non'); C['A' + (r + 2)].classList.add(r === i ? 'oui' : 'vu'); return r === i ? 'A' + (r + 2) + ' contient ' + q + ' : trouvé.' : 'A' + (r + 2) + ' contient ' + T[r][0] + ' : Excel passe à la ligne suivante.'; });
      if (i < 0) P.push(() => { C['A' + (N + 1)].classList.replace('vu', 'non'); C.E2.textContent = '#N/A'; C.E2.classList.add('erreur'); return 'Aucune cellule de A2:A' + (N + 1) + ' ne contient ' + q + ' : E2 affiche #N/A.'; });
      else { P.push(() => { C['B' + (i + 2)].classList.add('oui'); return 'Excel lit la colonne 2 de la même ligne, B' + (i + 2) + ' : ' + prix(T[i][1]) + '.'; }); P.push(() => { C.E2.textContent = prix(T[i][1]); C.E2.classList.add('oui'); return 'E2 affiche ' + prix(T[i][1]) + '.'; }); }
      const pas = () => { jour.append(el('li', '', P.shift()())); if (!P.length) { clearInterval(fil); lancer.disabled = false; lancer.textContent = 'Relancer la recherche'; } };
      if (calme) while (P.length) pas(); else { pas(); fil = setInterval(pas, 620); }
    });
    so.addEventListener('change', vider);
    const bts = el('div', 'boutons'); bts.append(lancer); Z.append(tab, form, bts, jour);
  };

  // ---- Un tableau croisé dynamique en miniature, avec un champ calculé ----
  A.tcd = Z => {
    const D = [['Nord', 'Cahier', 100, 10], ['Nord', 'Stylo', 60, 2], ['Sud', 'Cahier', 150, 20], ['Sud', 'Stylo', 90, 3], ['Est', 'Cahier', 80, 8], ['Est', 'Stylo', 45, 1]], CH = ['Région', 'Produit']; let champ = 0, calc = true, comp = false;
    const src = el('table', 'tableau'), tcd = el('table', 'tableau tcd'), res = el('p', 'resultat'), duo = el('div', 'duo'), g1 = el('div'), g2 = el('div'), regl = el('div', 'reglages'); res.setAttribute('role', 'status');
    const eur = v => Calcul.affiche(Math.round(v * 100) / 100, '2') + '\u00a0€', lignes = (t, L, tete) => { const b = el(tete ? 'thead' : 'tbody'); L.forEach(R => { const l = el('tr', R.cl || ''); R.forEach((x, i) => { const c = el(tete || !i ? 'th' : 'td', i && !(t === src && i === 1) ? 'nb' : '', x); if (tete) c.scope = 'col'; else if (!i) c.scope = 'row'; l.append(c); }); b.append(l); }); t.append(b); };
    lignes(src, [['Région', 'Produit', 'Ventes', 'Quantité', 'Prix']], true); lignes(src, D.map(x => [x[0], x[1], fr(x[2]) + '\u00a0€', fr(x[3]), eur(x[2] / x[3])]));
    const choix = bascule('Champ placé dans les lignes', CH.map((c, i) => [i, 'Lignes : ' + c]), () => champ, v => { champ = v; dessiner(); });
    const coche = (t, lit, ecrit) => { const l = el('label', 'coche'), cb = el('input'); cb.type = 'checkbox'; cb.checked = lit(); cb.addEventListener('change', () => { ecrit(cb.checked); dessiner(); }); l.append(cb, ' ' + t); return l; };
    regl.append(choix, coche('Champ calculé : Prix = Ventes / Quantité', () => calc, v => { calc = v; }), coche('Comparer avec la moyenne des prix de chaque commande', () => comp, v => { comp = v; }));
    function dessiner() {
      choix.maj(); tcd.textContent = '';
      const cles = [...new Set(D.map(x => x[champ]))], T = ['Étiquettes de lignes', 'Somme de Ventes', 'Somme de Quantité'].concat(calc ? ['Somme de Prix'] : [], comp ? ['Moyenne des prix'] : []);
      const ligne = (nom, L) => { const v = L.reduce((s, x) => s + x[2], 0), q = L.reduce((s, x) => s + x[3], 0), m = L.reduce((s, x) => s + x[2] / x[3], 0) / L.length; return [nom, fr(v) + '\u00a0€', fr(q)].concat(calc ? [eur(v / q)] : [], comp ? [eur(m)] : []); };
      const tot = ligne('Total général', D); tot.cl = 'total'; lignes(tcd, [T], true); lignes(tcd, cles.map(k => ligne(k, D.filter(x => x[champ] === k))).concat([tot]));
      const L = D.filter(x => x[champ] === cles[0]), v = L.reduce((s, x) => s + x[2], 0), q = L.reduce((s, x) => s + x[3], 0);
      res.textContent = (calc ? 'Pour ' + cles[0] + ', le champ calculé divise les totaux : ' + fr(v) + ' / ' + fr(q) + ' = ' + eur(v / q) + '.' : 'Cochez le champ calculé pour ajouter une colonne Prix.') + (comp ? ' La moyenne des prix de chaque commande donne ' + eur(L.reduce((s, x) => s + x[2] / x[3], 0) / L.length) + ' : le calcul est différent.' : '');
    }
    const t1 = el('h3', '', 'Les données'), t2 = el('h3', '', 'Le tableau croisé dynamique'), d1 = el('div', 'defile'), d2 = el('div', 'defile'); d1.append(src); d2.append(tcd); g1.append(t1, d1); g2.append(t2, d2); duo.append(g1, g2); Z.append(regl, duo, res); dessiner();
  };

  // Espaces insécables devant : ; ? ! dans tous les textes affichés, y compris ceux qui changent
  const soigner = Z => { const tw = document.createTreeWalker(Z, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { const t = n.nodeValue, u = t.replace(/ ([:;?!%€»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); if (u !== t) n.nodeValue = u; } };
  qq('.atelier').forEach(Z => {
    const f = A[Z.dataset.a]; if (!f) return; Z.textContent = ''; f(Z, JSON.parse(Z.dataset.c || '{}')); soigner(Z);
    new MutationObserver(() => soigner(Z)).observe(Z, { childList: true, subtree: true, characterData: true }); Z.classList.add('pret');
  });
})();
