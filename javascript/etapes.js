// Calcul pas à pas, recopie d'une formule et correction des exercices.
// Même code à la fabrication (node) et dans le navigateur.
(function (G) {
  'use strict';
  const C = G.Calcul || require('./calcul.js');
  const NOM = { '+': 'l’addition', '-': 'la soustraction', '*': 'la multiplication', '/': 'la division', '^': 'la puissance' };
  const DIT = { '+': 'Excel additionne.', '-': 'Excel soustrait.', '*': 'Excel multiplie.', '/': 'Excel divise.', '^': 'Excel calcule la puissance.', '&': 'Excel assemble les textes.' };
  const FORCE = { '^': 3, '*': 2, '/': 2, '+': 1, '-': 1 };
  const err = v => !!(v && v.err);

  // ---- Lecture de la formule sous forme d'arbre (mêmes priorités que le moteur de calcul) ----
  function arbre(L) {
    let i = 0;
    const non = () => { throw new Error('formule non gérée'); };
    const vu = (...o) => L[i] && L[i].k === 'o' && o.includes(L[i].t);
    const gauche = (sup, ops) => () => { let a = sup(); while (vu(...ops)) { const o = L[i++].t, b = sup(); a = { k: 'op', o, a, b }; } return a; };
    const atome = () => {
      const j = L[i++]; if (!j) non();
      if (j.k === 's' || j.k === 'n') return { k: 'v', s: j.t };
      if (j.k === 'r') { if (vu(':')) { i++; const z = L[i++]; if (!z || z.k !== 'r') non(); return { k: 'pl', s: j.t + ':' + z.t }; } return { k: 'ref', s: j.t }; }
      if (j.k === 'c') return { k: 'pl', s: j.t };
      if (j.k === 'i') {
        if (vu('(')) {
          i++; const A = [];
          if (!vu(')')) for (;;) { if (vu(';', ')')) A.push(null); else A.push(expr()); if (vu(';')) { i++; if (vu(')')) { A.push(null); break; } } else break; }
          if (!vu(')')) non(); i++;
          return { k: 'fn', n: j.t, A };
        }
        if (j.t === 'VRAI' || j.t === 'FAUX') return { k: 'v', s: j.t };
        return { k: 'nom', s: j.t };
      }
      if (j.k === 'o' && j.t === '(') { const x = expr(); if (!vu(')')) non(); i++; return { k: 'par', x }; }
      return non();
    };
    // Une espace entre deux plages demande leur croisement : ce cas reste sans pas à pas
    const inter = () => { const a = atome(); if (L[i] && L[i].e && (L[i].k === 'r' || L[i].k === 'i')) non(); return a; };
    const signe = () => { if (vu('-')) { i++; return { k: 'neg', x: signe() }; } if (vu('+')) { i++; return signe(); } let a = inter(); while (vu('%')) { i++; a = { k: 'pct', x: a }; } return a; };
    const expr = gauche(gauche(gauche(gauche(gauche(signe, ['^']), ['*', '/']), ['+', '-']), ['&']), ['=', '<>', '<', '>', '<=', '>=']);
    const r = expr(); if (i < L.length) non(); return r;
  }
  // Texte d'un morceau, tel qu'il est écrit dans la formule
  const src = n => {
    switch (n.k) {
      case 'par': return '(' + src(n.x) + ')';
      case 'neg': return '-' + src(n.x);
      case 'pct': return src(n.x) + '%';
      case 'op': return src(n.a) + n.o + src(n.b);
      case 'fn': return n.n + '(' + n.A.map(a => a ? src(a) : '').join(';') + ')';
      default: return n.s;
    }
  };
  // Écriture d'une valeur au milieu d'une formule
  const ecrit = v => {
    if (v === null || v === undefined) return 'vide';
    if (v.err) return v.err;
    if (v.arr) { const T = [].concat(...v.arr).map(ecrit); return '{' + (T.length > 12 ? T.slice(0, 10).concat('…') : T).join(' ; ') + '}'; }
    if (typeof v === 'string') return '"' + v.replace(/"/g, '""') + '"';
    return C.affiche(v);
  };
  // La formule en morceaux : [texte, 1 si le morceau est calculé à cette étape]
  function morceaux(r, S, casse) {
    const M = [], met = (t, v) => { if (M.length && M[M.length - 1][1] === v) M[M.length - 1][0] += t; else M.push([t, v]); };
    const va = (n, v) => {
      v = v || S.has(n) ? 1 : 0;
      if ('val' in n) return met(ecrit(n.val), v);
      switch (n.k) {
        case 'par': met('(', v); va(n.x, v); return met(')', v);
        case 'neg': met('-', v); return va(n.x, v);
        case 'pct': va(n.x, v); return met('%', v);
        case 'op': va(n.a, v); met(n.o, v); return va(n.b, v);
        case 'fn': met(n.n + '(', v); n.A.forEach((a, i) => { if (i) met(';', v); if (a) va(a, v); }); return met(')', v);
        default: return met(n.k === 'nom' && casse && casse[n.s] || n.s, v);
      }
    };
    met('=', 0); va(r, 0); return M;
  }
  const meme = (a, b) => {
    if (a && a.arr) a = a.arr[0][0]; if (b && b.arr) b = b.arr[0][0];
    if (err(a) || err(b)) return err(a) && err(b) && a.err === b.err;
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    return (a === null || a === undefined ? '' : a) === (b === null || b === undefined ? '' : b);
  };

  // ---- Le calcul d'une formule, étape par étape ----
  // Renvoie une liste d'étapes { m: morceaux, x: ce que fait Excel ensuite }, ou null si la formule est trop simple
  function pas(f, d, nl, nc, noms, fin) {
    if (typeof f !== 'string' || f[0] !== '=') return null;
    let r; try { r = arbre(C.jetons(f.slice(1))); } catch (e) { return null; }
    const N = {}, casse = {}; for (const k in noms || {}) { N[k.toUpperCase()] = String(noms[k]).replace(/^=/, ''); casse[k.toUpperCase()] = k; }
    const ev = n => C.evalue(src(n), d, nl, nc, noms), E = [];
    const photo = (cibles, x) => E.push({ m: morceaux(r, new Set(cibles), casse), x });
    // Parcourt l'arbre : père de chaque morceau, et morceaux « gelés » dans FORMULETEXTE, qui attend une adresse
    const marche = (n, p, gel, f) => {
      n.p = p; n.gel = gel; if (f) f(n);
      if (n.k === 'fn') n.A.forEach(a => a && marche(a, n, gel || n.n === 'FORMULETEXTE', f));
      else if (n.k === 'op') { marche(n.a, n, gel, f); marche(n.b, n, gel, f); }
      else if (n.x) marche(n.x, n, gel, f);
    };
    // 1. Les noms : un nom de cellule se lit comme une cellule, un nom de calcul est remplacé par son calcul
    for (let tour = 0; tour < 3; tour++) {
      const def = []; let stop = false;
      marche(r, null, false, n => {
        if (n.k !== 'nom' || n.gel || n.lit || n.plage || N[n.s] === undefined) return;
        let a; try { a = arbre(C.jetons(N[n.s])); } catch (e) { stop = true; return; }
        if (a.k === 'ref') n.lit = 1; else if (a.k === 'pl') n.plage = 1; else def.push([n, a]);
      });
      if (stop) return null;
      if (!def.length) break;
      photo(def.map(x => x[0]), def.length > 1 ? 'Excel remplace les noms par leur calcul.' : 'Excel remplace le nom par son calcul.');
      for (const [n, a] of def) {
        const p = n.p, nv = p && (p.k === 'op' || p.k === 'neg' || p.k === 'pct') && (a.k === 'op' || a.k === 'neg') ? { k: 'par', x: a } : a;
        for (const k of Object.keys(n)) delete n[k]; Object.assign(n, nv);
      }
    }
    // 2. Les cellules : Excel lit leur contenu
    const lus = []; marche(r, null, false, n => { if (!n.gel && (n.k === 'ref' || (n.k === 'nom' && n.lit))) lus.push(n); });
    if (lus.length) { photo(lus, lus.length > 1 ? 'Excel lit le contenu des cellules.' : 'Excel lit le contenu de la cellule.'); for (const n of lus) n.val = ev(n); }
    // 3. Les calculs, du plus prioritaire au moins prioritaire
    const estV = n => n.k === 'v' || 'val' in n;
    const dit = (n, v) => {
      if (n.k === 'pct') return 'Excel convertit le pourcentage.';
      if (n.k === 'op') {
        const p = n.p && n.p.k === 'op' ? n.p : null;
        if (p && p.b === n && FORCE[n.o] && FORCE[p.o] && FORCE[n.o] > FORCE[p.o]) return 'Excel calcule d’abord ' + NOM[n.o] + '\u00a0: elle passe avant ' + NOM[p.o] + '.';
        if (DIT[n.o]) return DIT[n.o];
        return v === true ? 'Excel compare les deux valeurs\u00a0: la réponse est VRAI.' : v === false ? 'Excel compare les deux valeurs\u00a0: la réponse est FAUX.' : 'Excel compare les valeurs.';
      }
      if (n.n === 'SI' && 'vrai' in n) return n.vrai ? 'La condition est vraie\u00a0: SI renvoie le deuxième argument.' : 'La condition est fausse\u00a0: SI renvoie le troisième argument.';
      if (n.n === 'SIERREUR') return n.secours ? 'Le premier argument donne une erreur\u00a0: SIERREUR renvoie le deuxième.' : 'Aucune erreur\u00a0: SIERREUR garde le premier argument.';
      return 'Excel calcule la fonction ' + n.n + '.';
    };
    const etape = (n, x) => { const v = ev(n); photo([n], x || dit(n, v)); n.val = v; return !err(v); };
    const avant = n => {
      if (n.k === 'op') return red(n.a) && red(n.b);
      if (n.k === 'pct' || n.k === 'neg' || n.k === 'par') return red(n.x);
      if (n.k !== 'fn' || n.n === 'FORMULETEXTE') return true;
      const A = n.A;
      if (n.n === 'SI' && A[0]) {
        if (!red(A[0])) return false;
        const t = ev(A[0]); if ((t && (t.arr || t.err)) || typeof t === 'string') return true;
        n.vrai = !!t; const b = A[t ? 1 : 2]; return b ? red(b) : true;
      }
      if (n.n === 'SIERREUR' && A[0]) { const ok = red(A[0]); n.secours = err(ev(A[0])); return n.secours ? (A[1] ? red(A[1]) : true) : ok; }
      for (const a of A) if (a && !red(a)) return false;
      return true;
    };
    const red = n => {
      if (estV(n) || n.k === 'pl' || n.k === 'nom' || n.k === 'ref') return true;
      if (n.k === 'par') {
        const x = n.x; if (estV(x)) { n.val = ev(n); return !err(n.val); }
        if (x.k === 'pl' || x.k === 'nom' || x.k === 'ref') return true;
        return avant(x) && etape(n, 'Excel calcule d’abord la parenthèse.');
      }
      if (n.k === 'neg') { if (!red(n.x)) return false; if (estV(n.x)) { n.val = ev(n); return !err(n.val); } return etape(n, 'Excel change le signe.'); }
      return avant(n) && etape(n);
    };
    const ok = red(r), v = C.evalue(f.slice(1), d, nl, nc, noms);
    if (ok) {
      if (!estV(r) || !meme('val' in r ? r.val : ev(r), v)) return null;
      const plusieurs = !!(v && v.arr && [].concat(...v.arr).length > 1);
      E.push({ m: [[plusieurs ? ecrit(v) : fin !== undefined ? fin : C.affiche(v && v.arr ? v.arr[0][0] : v), 2]], x: plusieurs ? 'La formule donne plusieurs résultats\u00a0: ils se placent dans les cellules voisines.' : '' });
    } else {
      if (!err(v)) return null;
      if (!('val' in r)) E.push({ m: morceaux(r, new Set(), casse), x: 'L’erreur se transmet à toute la formule.' });
      E.push({ m: [[v.err, 3]], x: '' });
    }
    return E.length >= 3 ? E : null;
  }

  // ---- Recopie : décale les références sans $, comme la poignée de recopie ----
  function decale(f, dl, dc) {
    if (typeof f !== 'string' || f[0] !== '=') return f;
    let L; try { L = C.jetons(f.slice(1)); } catch (e) { return f; }
    const ref = t => { const m = /^(\$?)([A-Z]{1,2})(\$?)(\d+)$/.exec(t), k = C.col2num(m[2]) + (m[1] ? 0 : dc), l = +m[4] + (m[3] ? 0 : dl); return k < 1 || l < 1 ? '#REF!' : m[1] + C.num2col(k) + m[3] + l; };
    const col = x => x[0] === '$' ? x : C.num2col(Math.max(1, C.col2num(x) + dc));
    return '=' + L.map(j => (j.e ? ' ' : '') + (j.k === 'r' ? ref(j.t) : j.k === 'c' ? j.t.split(':').map(col).join(':') : j.t)).join('');
  }
  // Deux formules écrites de la même façon, aux espaces, aux $ et aux majuscules près
  const normal = f => { try { return C.jetons(String(f).replace(/^=/, '')).map(j => j.k === 'r' || j.k === 'c' ? j.t.replace(/\$/g, '') : j.t).join(''); } catch (e) { return String(f); } };

  // Pour un exercice, le nombre 75 et le texte « 75 » sont la même réponse
  const pareil = (a, b) => { if (meme(a, b)) return true; if (a && a.arr) a = a.arr[0][0]; if (b && b.arr) b = b.arr[0][0]; const t = [typeof a, typeof b].sort().join(); return t === 'number,string' && String(a) === String(b); };
  // ---- Correction d'un exercice ----
  // x : { cibles, sol, aussi, essais, doit } ; g : la feuille ; d : son contenu avec les réponses
  function verifie(x, g, d) {
    const rep = {};
    for (const a of x.cibles) {
      const u = String(d[a] === undefined || d[a] === null ? '' : d[a]).trim();
      if (!u) return { code: 'vide', cible: a };
      if (u[0] !== '=') return { code: 'egal', cible: a };
      rep[a] = u;
    }
    // Les cellules remplies par la recopie de la réponse comptent aussi
    for (const a of x.aussi || []) if (d[a] !== undefined && d[a] !== '' && !(a in g.d)) rep[a] = d[a];
    const lues = x.cibles.concat(x.aussi || []), jeux = [{}].concat(x.essais || []);
    for (let k = 0; k < jeux.length; k++) {
      const base = Object.assign({}, g.d, jeux[k]);
      const U = C.feuille(Object.assign({}, base, rep), g.nl, g.nc, g.noms), S = C.feuille(Object.assign({}, base, x.sol), g.nl, g.nc, g.noms);
      for (const a of lues) {
        if (pareil(U[a], S[a])) continue;
        if (k) return { code: 'fige', cible: a };
        if (err(U[a])) {
          const f = String(rep[a] || d[a] || ''); let inconnue;
          try { const L = C.jetons(f.slice(1)); L.forEach((j, i) => { if (j.k === 'i' && L[i + 1] && L[i + 1].k === 'o' && L[i + 1].t === '(' && !C.fonctions.includes(j.t)) inconnue = inconnue || j.t; }); } catch (e) { /* formule illisible */ }
          return { code: 'erreur', cible: a, err: U[a].err, inconnue, virgule: /,/.test(f.replace(/"(?:[^"]|"")*"/g, '').replace(/\d,\d/g, '')) };
        }
        const o = C.affiche(U[a]), s = C.affiche(S[a]);
        return { code: 'faux', cible: a, obtenu: o, casse: o.toLowerCase() === s.toLowerCase() && o !== s };
      }
    }
    // Mots de la formule : fonctions (suivies d'une parenthèse) et noms
    const mots = a => { try { const L = C.jetons(rep[a].slice(1)); return L.map((j, i) => j.k === 'i' ? [j.t, !!(L[i + 1] && L[i + 1].k === 'o' && L[i + 1].t === '(')] : null).filter(Boolean); } catch (e) { return []; } };
    for (const fn of x.doit || []) {
      const choix = fn.split('|');
      if (!x.cibles.every(a => mots(a).some(([t, f]) => f && choix.includes(t)))) return { code: 'fonction', fn: choix[0] };
    }
    if (x.noms && !x.cibles.every(a => x.noms.every(n => mots(a).some(([t, f]) => !f && t === n.toUpperCase())))) return { code: 'nom', noms: x.noms };
    return { code: 'ok', autre: x.cibles.some(a => normal(rep[a]) !== normal(x.sol[a])) };
  }

  G.Etapes = { pas, decale, verifie, normal, arbre };
  if (typeof module !== 'undefined') module.exports = G.Etapes;
})(typeof window !== 'undefined' ? window : globalThis);
