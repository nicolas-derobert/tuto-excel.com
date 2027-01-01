// Petit moteur de calcul : lit les formules en français et les évalue.
// Il sert à la fabrication des pages (node) et dans le navigateur.
(function (G) {
  'use strict';
  const Er = c => ({ err: c }), jette = c => { throw Er(c); };
  const num2col = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };
  const col2num = s => { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n; };
  const adr = a => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(a); return m ? [+m[2], col2num(m[1])] : null; };
  const JOUR0 = Date.UTC(1899, 11, 30), DJ = 86400000;
  const serie = (a, m, j) => { const n = Math.round((Date.UTC(a, m - 1, j) - JOUR0) / DJ); return n < 61 ? n - 1 : n; };
  const dateDe = n => new Date(JOUR0 + (Math.floor(n) < 60 ? Math.floor(n) + 1 : Math.floor(n)) * DJ);
  const pad = n => String(n).padStart(2, '0');

  // Ce que l'on tape dans une cellule devient un nombre, une date, un texte
  function lire(s) {
    if (s === null || s === undefined || s === '') return { v: null };
    if (typeof s === 'number') return { v: s };
    const t = String(s).trim().replace(/[\u00a0\u202f]/g, ' ');
    let m;
    if (/^-?\d+( \d{3})*([.,]\d+)?$/.test(t)) return { v: parseFloat(t.replace(/ /g, '').replace(',', '.')) };
    if ((m = /^(-?\d+(?:[.,]\d+)?) ?%$/.exec(t))) return { v: parseFloat(m[1].replace(',', '.')) / 100, f: 'p' };
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= new Date(Date.UTC(+m[3], +m[2], 0)).getUTCDate() && +m[3] >= 1900) return { v: serie(+m[3], +m[2], +m[1]), f: 'j' };
    if ((m = /^(\d{1,2}):(\d{2})$/.exec(t)) && +m[1] < 24 && +m[2] < 60) return { v: (+m[1] * 60 + +m[2]) / 1440, f: 'h' };
    if (/^vrai$/i.test(t)) return { v: true };
    if (/^faux$/i.test(t)) return { v: false };
    return { v: String(s).replace(/^'/, '') };
  }
  const general = v => {
    if (v === 0) return '0';
    let s = Math.abs(v) >= 1e15 || Math.abs(v) < 1e-9 ? v.toExponential(5).toUpperCase().replace(/E([+-])(\d)$/, 'E$10$2') : String(+v.toPrecision(10));
    return s.replace('.', ',');
  };
  function affiche(v, f) {
    if (v === null || v === undefined) return '';
    if (v.err) return v.err;
    if (v === true) return 'VRAI'; if (v === false) return 'FAUX';
    if (typeof v !== 'number') return String(v);
    const mil = (x, d) => { const [e, r] = Math.abs(x).toFixed(d).split('.'); return (x < 0 ? '-' : '') + e.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (r ? ',' + r : ''); };
    if (f === 'n') return mil(v, 0);
    if (f === '2') return mil(v, 2);
    if (f === '4') return mil(v, 4);
    if (f === 'e') return mil(v, 2) + '\u00a0€';
    if (f === 'p') return general(v * 100) + '\u00a0%';
    if (f === 'j' || f === 'J') {
      if (v < 1) return general(v);
      if (Math.floor(v) === 60) return '29/02/1900';
      const d = dateDe(v);
      if (f === 'j') return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear();
      const J = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][v < 60 ? (d.getUTCDay() + 6) % 7 : d.getUTCDay()];
      const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][d.getUTCMonth()];
      return J + ' ' + d.getUTCDate() + ' ' + M + ' ' + d.getUTCFullYear();
    }
    if (f === 'h') { const t = Math.round((v - Math.floor(v)) * 1440); return pad(Math.floor(t / 60) % 24) + ':' + pad(t % 60); }
    return general(v);
  }

  // ---- Lecture d'une formule ----
  const RE = /\s*(?:("(?:[^"]|"")*")|(\d+(?:,\d+)?)|(\$?[A-Z]{1,2}\$?\d+(?![\w(]))|(\$?[A-Z]{1,2}:\$?[A-Z]{1,2}(?![\w(]))|([A-Za-zÀ-ÿ_][\wÀ-ÿ.]*)|(<>|<=|>=|[-+*/^&=<>():;%]))/y;
  // Hors des guillemets, Excel ne distingue pas b2 et B2, somme et SOMME
  const maj = s => s.replace(/"(?:[^"]|"")*"?|[^"]+/g, m => m[0] === '"' ? m : m.toUpperCase());
  function jetons(s) {
    const L = []; RE.lastIndex = 0; let p = 0;
    s = maj(s.replace(/[\u00a0\u202f]/g, ' ').trimEnd());
    while (p < s.length) {
      RE.lastIndex = p; const m = RE.exec(s);
      if (!m) jette('#NOM?');
      const T = ['s', 'n', 'r', 'c', 'i', 'o'], k = T[m.slice(1).findIndex(x => x !== undefined)];
      L.push({ k, t: m.slice(1).find(x => x !== undefined), e: /^\s/.test(m[0]) }); p = RE.lastIndex;
    }
    return L;
  }
  function analyse(s) {
    const L = jetons(s); let i = 0;
    const vu = (...o) => L[i] && L[i].k === 'o' && o.includes(L[i].t);
    const veut = o => { if (!vu(o)) jette('#NOM?'); i++; };
    const gauche = (sup, ops) => () => { let a = sup(); while (vu(...ops)) { const o = L[i++].t, b = sup(), x = a; a = c => ope(o, x(c), b(c), c); } return a; };
    const atome = () => {
      const j = L[i++]; if (!j) jette('#NOM?');
      if (j.k === 's') { const v = j.t.slice(1, -1).replace(/""/g, '"'); return () => v; }
      if (j.k === 'n') { const v = parseFloat(j.t.replace(',', '.')); return () => v; }
      if (j.k === 'r') {
        const a = adr(j.t); let b = a;
        if (vu(':')) { i++; const z = L[i++]; b = z && z.k === 'r' ? adr(z.t) : jette('#NOM?'); }
        const R = { ref: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
        return () => R;
      }
      if (j.k === 'c') { const [a, b] = j.t.replace(/\$/g, '').split(':').map(col2num); return c => ({ ref: [1, Math.min(a, b), c.nl, Math.max(a, b)] }); }
      if (j.k === 'i') {
        const N = j.t.toUpperCase();
        if (vu('(')) {
          i++; const A = [];
          if (!vu(')')) for (;;) { if (vu(';', ')')) A.push(() => null); else A.push(expr()); if (vu(';')) { i++; if (vu(')')) { A.push(() => null); break; } } else break; }
          veut(')');
          return c => { const f = FN[N]; if (!f) jette('#NOM?'); return f(A.map(a => () => a(c)), c); };
        }
        if (N === 'VRAI') return () => true; if (N === 'FAUX') return () => false;
        return c => { const n = (c.noms || {})[N]; if (!n) jette('#NOM?'); return analyse(n.replace(/^=/, ''))(c); };
      }
      if (j.t === '(') { const e = expr(); veut(')'); return e; }
      jette('#NOM?');
    };
    const inter = () => {
      let a = atome();
      while (L[i] && L[i].e && (L[i].k === 'r' || L[i].k === 'i')) {
        const x = a, b = atome();
        a = c => { const p = x(c), q = b(c); if (!p || !p.ref || !q || !q.ref) jette('#NOM?'); const r = [Math.max(p.ref[0], q.ref[0]), Math.max(p.ref[1], q.ref[1]), Math.min(p.ref[2], q.ref[2]), Math.min(p.ref[3], q.ref[3])]; if (r[0] > r[2] || r[1] > r[3]) jette('#NUL!'); return { ref: r }; };
      }
      return a;
    };
    const signe = () => { if (vu('-')) { i++; const a = signe(); return c => carte1(a(c), c, x => -nb(x)); } if (vu('+')) { i++; return signe(); } let a = inter(); while (vu('%')) { i++; const x = a; a = c => carte1(x(c), c, y => nb(y) / 100); } return a; };
    const expr = gauche(gauche(gauche(gauche(gauche(signe, ['^']), ['*', '/']), ['+', '-']), ['&']), ['=', '<>', '<', '>', '<=', '>=']);
    const r = expr(); if (i < L.length) jette('#NOM?'); return r;
  }

  // ---- Valeurs ----
  const nb = v => {
    if (v === null || v === undefined) return 0; if (v.err) throw v;
    if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0;
    const l = lire(v).v; return typeof l === 'number' ? l : jette('#VALEUR!');
  };
  const tx = v => { if (v && v.err) throw v; return affiche(v); };
  const valeur = (v, c) => { if (v && v.ref) { const [a, b, d, e] = v.ref; if (a === d && b === e) return c.lit(a, b); const T = []; for (let r = a; r <= d; r++) { const L = []; for (let k = b; k <= e; k++) L.push(c.lit(r, k)); T.push(L); } return { arr: T }; } return v; };
  const seul = (v, c) => { v = valeur(v, c); if (v && v.arr) v = v.arr[0][0]; if (v && v.err) throw v; return v; };
  const doux = f => { try { return f(); } catch (e) { if (e && e.err) return e; throw e; } };
  const carte = (V, f) => {
    if (!V.some(v => v && v.arr)) { const e = V.find(v => v && v.err); if (e) throw e; return f(...V); }
    const H = Math.max(...V.map(v => v && v.arr ? v.arr.length : 1)), W = Math.max(...V.map(v => v && v.arr ? v.arr[0].length : 1)), T = [];
    for (let r = 0; r < H; r++) { const L = []; for (let k = 0; k < W; k++) L.push(doux(() => { const X = V.map(v => { if (!(v && v.arr)) return v; const l = v.arr[v.arr.length === 1 ? 0 : r], x = l && l[l.length === 1 ? 0 : k]; return x === undefined ? Er('#N/A') : x; }); const e = X.find(x => x && x.err); if (e) throw e; return f(...X); })); T.push(L); }
    return { arr: T };
  };
  const carte1 = (v, c, f) => carte([valeur(v, c)], f);
  const rang = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2;
  const comp = (a, b) => {
    if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0; if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    if (rang(a) !== rang(b)) return rang(a) - rang(b);
    if (typeof a === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); return a === b ? 0 : a.localeCompare(b, 'fr') || (a < b ? -1 : 1); }
    return a - b;
  };
  const ope = (o, a, b, c) => carte([valeur(a, c), valeur(b, c)], (x, y) => {
    switch (o) {
      case '&': return tx(x) + tx(y);
      case '+': return nb(x) + nb(y); case '-': return nb(x) - nb(y); case '*': return nb(x) * nb(y);
      case '/': return nb(y) === 0 ? jette('#DIV/0!') : nb(x) / nb(y);
      case '^': { const r = Math.pow(nb(x), nb(y)); return isFinite(r) ? r : jette('#NOMBRE!'); }
      case '=': return comp(x, y) === 0; case '<>': return comp(x, y) !== 0;
      case '<': return comp(x, y) < 0; case '>': return comp(x, y) > 0; case '<=': return comp(x, y) <= 0; default: return comp(x, y) >= 0;
    }
  });
  const plat = v => v && v.arr ? [].concat(...v.arr) : [v];
  const nombres = (A, c) => { const N = []; for (const a of A) { const b = a(), v = valeur(b, c); if ((b && b.ref) || (v && v.arr)) for (const x of plat(v)) { if (x && x.err) throw x; if (typeof x === 'number') N.push(x); } else if (v !== null) N.push(nb(v)); } return N; };
  const joker = m => new RegExp('^' + String(m).replace(/~([*?])|([.+^${}()|[\]\\])|(\*)|(\?)/g, (z, t, s, e, q) => t ? '\\' + t : s ? '\\' + s : e ? '[\\s\\S]*' : '[\\s\\S]') + '$', 'i');
  const critere = k => {
    if (typeof k !== 'string') return x => x !== null && comp(x, k === null ? 0 : k) === 0;
    const m = /^(<>|<=|>=|<|>|=)?([\s\S]*)$/.exec(k), o = m[1] || '=', v = lire(m[2]).v;
    if (o === '=' || o === '<>') { const eg = v === null ? (x => x === null || x === '') : typeof v === 'string' ? (r => x => typeof x === 'string' && r.test(x))(joker(v)) : x => x !== null && !(x && x.err) && rang(x) === rang(v) && comp(x, v) === 0; return o === '=' ? eg : x => !eg(x); }
    return x => { if (x === null || (x && x.err) || v === null || rang(x) !== rang(v)) return false; const d = comp(x, v); return o === '<' ? d < 0 : o === '>' ? d > 0 : o === '<=' ? d <= 0 : d >= 0; };
  };
  const ensemble = (C, c) => { const P = []; for (let i = 0; i < C.length; i += 2) { const L = plat(valeur(C[i](), c)), t = critere(seul(C[i + 1](), c)); P.push(L.map(t)); } return P[0].map((_, i) => P.every(p => p[i])); };
  const somme = L => L.reduce((a, b) => a + b, 0);
  const cherche = (casse) => (A, c) => carte([valeur(A[0](), c), valeur(A[1](), c), A[2] ? valeur(A[2](), c) : 1], (q, t, d) => {
    q = tx(q); t = tx(t); d = nb(d); if (d < 1 || d > t.length + 1) jette('#VALEUR!');
    let p; if (casse) p = t.indexOf(q, d - 1); else { const m = new RegExp(joker(q).source.slice(1, -1).replace(/\[\\s\\S\]\*/g, '[\\s\\S]*?'), 'i').exec(t.slice(d - 1)); p = m ? m.index + d - 1 : -1; }
    return p < 0 ? jette('#VALEUR!') : p + 1;
  });
  const texte = f => (A, c) => carte(A.map(a => valeur(a(), c)), f);
  const phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI), p = 1 - d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z >= 0 ? p : 1 - p; };
  const colle = (A, c) => A.map(a => plat(valeur(a(), c)).map(tx).join('')).join('');
  const FN = {
    SOMME: (A, c) => somme(nombres(A, c)),
    PRODUIT: (A, c) => nombres(A, c).reduce((a, b) => a * b, 1),
    MOYENNE: (A, c) => { const n = nombres(A, c); return n.length ? somme(n) / n.length : jette('#DIV/0!'); },
    MIN: (A, c) => { const n = nombres(A, c); return n.length ? Math.min(...n) : 0; },
    MAX: (A, c) => { const n = nombres(A, c); return n.length ? Math.max(...n) : 0; },
    MEDIANE: (A, c) => { const n = nombres(A, c).sort((a, b) => a - b), m = n.length >> 1; return !n.length ? jette('#NOMBRE!') : n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    NB: (A, c) => somme(A.map(a => plat(valeur(a(), c)).filter(x => typeof x === 'number').length)),
    NBVAL: (A, c) => somme(A.map(a => plat(valeur(a(), c)).filter(x => x !== null).length)),
    'NB.VIDE': (A, c) => plat(valeur(A[0](), c)).filter(x => x === null || x === '').length,
    'NB.SI': (A, c) => plat(valeur(A[0](), c)).filter(critere(seul(A[1](), c))).length,
    'NB.SI.ENS': (A, c) => ensemble(A, c).filter(Boolean).length,
    'SOMME.SI': (A, c) => { const L = plat(valeur(A[0](), c)), S = A[2] ? plat(valeur(A[2](), c)) : L, t = critere(seul(A[1](), c)); return somme(L.map((x, i) => t(x) && typeof S[i] === 'number' ? S[i] : 0)); },
    'SOMME.SI.ENS': (A, c) => { const S = plat(valeur(A[0](), c)); return somme(ensemble(A.slice(1), c).map((o, i) => o && typeof S[i] === 'number' ? S[i] : 0)); },
    RANG: (A, c) => { const x = nb(seul(A[0](), c)), L = plat(valeur(A[1](), c)).filter(v => typeof v === 'number'), o = A[2] ? nb(seul(A[2](), c)) : 0; return L.includes(x) ? 1 + L.filter(v => o ? v < x : v > x).length : jette('#N/A'); },
    PREVISION: (A, c) => { const x = nb(seul(A[0](), c)), Y = plat(valeur(A[1](), c)).map(nb), X = plat(valeur(A[2](), c)).map(nb), mx = somme(X) / X.length, my = somme(Y) / Y.length, d = somme(X.map(v => (v - mx) ** 2)); if (!d) jette('#DIV/0!'); const b = somme(X.map((v, i) => (v - mx) * (Y[i] - my))) / d; return my + b * (x - mx); },
    'LOI.NORMALE.STANDARD.N': (A, c) => { const z = nb(seul(A[0](), c)); return seul(A[1](), c) ? phi(z) : Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI); },
    SI: (A, c) => { const t = seul(A[0](), c); if (typeof t === 'string') jette('#VALEUR!'); return t ? (A[1] ? valeur(A[1](), c) : true) : (A[2] ? valeur(A[2](), c) : false); },
    OU: (A, c) => A.some(a => plat(valeur(a(), c)).some(x => { if (x && x.err) throw x; return !!x; })),
    ET: (A, c) => A.every(a => plat(valeur(a(), c)).every(x => { if (x && x.err) throw x; return !!x; })),
    SIERREUR: (A, c) => { const v = doux(() => valeur(A[0](), c)); return v && v.err ? valeur(A[1](), c) : v; },
    RECHERCHEV: (A, c) => {
      const q = seul(A[0](), c), t = valeur(A[1](), c), n = Math.floor(nb(seul(A[2](), c))), ap = A[3] ? !!nb(seul(A[3](), c)) : true, T = t && t.arr ? t.arr : [[t]];
      if (n < 1) jette('#VALEUR!'); if (n > T[0].length) jette('#REF!');
      if (ap) { let r = -1; for (let i = 0; i < T.length; i++) if (T[i][0] !== null && rang(T[i][0]) === rang(q) && comp(T[i][0], q) <= 0) r = i; else if (T[i][0] !== null) break; return r < 0 ? jette('#N/A') : T[r][n - 1]; }
      const e = typeof q === 'string' ? (r => x => typeof x === 'string' && r.test(x))(joker(q)) : x => x !== null && comp(x, q === null ? 0 : q) === 0, l = T.find(x => e(x[0])); return l ? l[n - 1] : jette('#N/A');
    },
    MAJUSCULE: texte(t => tx(t).toUpperCase()), MINUSCULE: texte(t => tx(t).toLowerCase()),
    CAR: texte(n => String.fromCharCode(nb(n))),
    NBCAR: texte(t => tx(t).length),
    GAUCHE: texte((t, n) => { n = n === undefined ? 1 : nb(n); return n < 0 ? jette('#VALEUR!') : tx(t).slice(0, n); }),
    DROITE: texte((t, n) => { n = n === undefined ? 1 : nb(n); t = tx(t); return n < 0 ? jette('#VALEUR!') : n === 0 ? '' : t.slice(-n); }),
    STXT: texte((t, d, n) => { d = nb(d); n = nb(n); return d < 1 || n < 0 ? jette('#VALEUR!') : tx(t).slice(d - 1, d - 1 + n); }),
    CHERCHE: cherche(false), TROUVE: cherche(true),
    CONCATENER: (A, c) => A.map(a => tx(seul(a(), c))).join(''), CONCAT: colle,
    'JOINDRE.TEXTE': (A, c) => { const s = tx(seul(A[0](), c)), v = !!seul(A[1](), c); return [].concat(...A.slice(2).map(a => plat(valeur(a(), c)))).map(tx).filter(x => !v || x !== '').join(s); },
    REMPLACER: texte((t, d, n, r) => { t = tx(t); d = nb(d); n = nb(n); return d < 1 || n < 0 ? jette('#VALEUR!') : t.slice(0, d - 1) + tx(r) + t.slice(d - 1 + n); }),
    SUBSTITUE: texte((t, a, r, k) => { t = tx(t); a = tx(a); r = tx(r); if (!a) return t; if (k === undefined || k === null) return t.split(a).join(r); k = nb(k); if (k < 1) jette('#VALEUR!'); let p = -1; for (let i = 0; i < k; i++) { p = t.indexOf(a, p + 1); if (p < 0) return t; } return t.slice(0, p) + r + t.slice(p + a.length); }),
    REPT: texte((t, n) => { n = Math.floor(nb(n)); return n < 0 || n > 200 ? jette('#VALEUR!') : tx(t).repeat(n); }),
    SUPPRESPACE: texte(t => tx(t).replace(/ +/g, ' ').replace(/^ | $/g, '')),
    'TEXTE.AVANT': texte((t, s) => { const p = tx(t).indexOf(tx(s)); return p < 0 ? jette('#N/A') : tx(t).slice(0, p); }),
    'TEXTE.APRES': texte((t, s) => { const p = tx(t).indexOf(tx(s)); return p < 0 ? jette('#N/A') : tx(t).slice(p + tx(s).length); }),
    DATE: (A, c) => { const [a, m, j] = A.map(x => nb(seul(x(), c))); return serie(a, m, j); },
    ANNEE: (A, c) => dateDe(nb(seul(A[0](), c))).getUTCFullYear(), MOIS: (A, c) => dateDe(nb(seul(A[0](), c))).getUTCMonth() + 1, JOUR: (A, c) => dateDe(nb(seul(A[0](), c))).getUTCDate(),
    ARRONDI: (A, c) => { const p = 10 ** nb(seul(A[1](), c)); return Math.round(nb(seul(A[0](), c)) * p) / p; },
    PUISSANCE: (A, c) => Math.pow(nb(seul(A[0](), c)), nb(seul(A[1](), c))),
    RACINE: (A, c) => { const x = nb(seul(A[0](), c)); return x < 0 ? jette('#NOMBRE!') : Math.sqrt(x); },
    FORMULETEXTE: (A, c) => { const r = A[0](); if (!r || !r.ref) jette('#N/A'); const s = c.d[num2col(r.ref[1]) + r.ref[0]]; return typeof s === 'string' && s[0] === '=' ? s : jette('#N/A'); }
  };

  // Prépare le calcul d'une feuille. d : { A1: 'texte', B1: '=A1' }
  function prepare(d, nl, nc, noms) {
    const memo = {}, deb = {}, N = {}; for (const k in noms || {}) N[k.toUpperCase()] = noms[k];
    const c = { d, nl, nc, noms: N, lit: (r, k) => { const a = num2col(k) + r; const v = calc(a); return v && v.arr ? v.arr[0][0] : v; } };
    const calc = a => {
      if (a in memo) { if (memo[a] === calc) return Er('#REF!'); return memo[a]; }
      const s = d[a]; if (typeof s !== 'string' || s[0] !== '=') { const l = lire(s); return (memo[a] = l.v === null && a in deb ? deb[a] : l.v); }
      memo[a] = calc; let v; try { v = valeur(analyse(s.slice(1))(c), c); if (v === null) v = 0; } catch (e) { if (!e || !e.err) throw e; v = e; }
      return (memo[a] = v);
    };
    for (const a in d) if (typeof d[a] === 'string' && d[a][0] === '=') { const v = calc(a); if (v && v.arr) { const [r, k] = adr(a); v.arr.forEach((L, i) => L.forEach((x, j) => { if (i || j) deb[num2col(k + j) + (r + i)] = x; })); } }
    for (const a in deb) if (!(a in d) || d[a] === '') memo[a] = deb[a];
    return { c, calc };
  }
  // Calcule toute la feuille
  function feuille(d, nl, nc, noms) {
    const { calc } = prepare(d, nl, nc, noms);
    const o = {}; for (let r = 1; r <= nl; r++) for (let k = 1; k <= nc; k++) { const a = num2col(k) + r; const v = calc(a); o[a] = v && v.arr ? v.arr[0][0] : v; } return o;
  }
  // Valeur d'un morceau de formule placé dans la feuille, tableau compris : pour le calcul pas à pas
  function evalue(s, d, nl, nc, noms) {
    const { c } = prepare(d, nl, nc, noms);
    try { const v = valeur(analyse(s)(c), c); return v === undefined ? null : v; } catch (e) { if (!e || !e.err) throw e; return e; }
  }
  // Plages citées par une formule, dans l'ordre, pour les couleurs
  function plages(s, noms) {
    if (typeof s !== 'string' || s[0] !== '=') return []; s = maj(s); const L = []; let m; const re = /"(?:[^"]|"")*"|\$?([A-Z]{1,2})\$?(\d+)(?::\$?([A-Z]{1,2})\$?(\d+))?(?![\w(])|[A-Za-zÀ-ÿ_][\wÀ-ÿ.]*/g;
    const N = {}; for (const k in noms || {}) N[k.toUpperCase()] = noms[k];
    while ((m = re.exec(s))) { if (m[1]) { const k = [+m[2], col2num(m[1]), +(m[4] || m[2]), col2num(m[3] || m[1])]; if (!L.some(x => x.join() === k.join())) L.push(k); } else if (N[m[0].toUpperCase()]) for (const k of plages('=' + N[m[0].toUpperCase()].replace(/^=/, ''), {})) if (!L.some(x => x.join() === k.join())) L.push(k); }
    return L;
  }
  G.Calcul = { feuille, affiche, lire, plages, num2col, col2num, adr, serie, dateDe, jetons, evalue, fonctions: Object.keys(FN) };
  if (typeof module !== 'undefined') module.exports = G.Calcul;
})(typeof window !== 'undefined' ? window : globalThis);
