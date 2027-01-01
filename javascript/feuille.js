// Dessine une feuille de calcul. Même code à la fabrication (node) et dans le navigateur.
(function (G) {
  'use strict';
  const C = G.Calcul || require('./calcul.js');
  const h = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const NP = 4;
  // Etat de départ : la variante 0 s'il y en a
  const donnees = (g, v) => Object.assign({}, g.d, g.v ? g.v[v || 0].d : {});
  const aFor = (g, v) => g.v && g.v[v || 0].f ? g.v[v || 0].f : g.f;
  const editable = (g, a) => g.libre ? !(g.fixe || []).includes(a) : (g.ed || []).includes(a);
  // Couleur de chaque cellule : numéro de la partie de formule qui la désigne
  function teintes(g, d, sel, arg) {
    const T = {}, met = (p, i) => { const [a, b, e, f] = p; for (let r = a; r <= Math.min(e, g.nl); r++) for (let k = b; k <= Math.min(f, g.nc); k++) { const x = C.num2col(k) + r; if (T[x] === undefined || arg >= 0) T[x] = i; } };
    if (g.a) { g.a.forEach((x, i) => { if (x.r && (arg < 0 || arg === i)) met(C.plages('=' + x.r)[0], i % NP); }); }
    else C.plages(d[sel], g.noms).forEach((p, i) => met(p, i % NP));
    return T;
  }
  const format = (g, a, d) => { const k = a.replace(/\d/g, ''); const f = (g.fmt || {})[a] || (g.fmt || {})[k]; if (f) return f; const l = C.lire(d[a]); return l.f; };
  // x : les données d'un exercice corrigé, s'il y en a un
  function html(g, id, x) {
    const d = donnees(g), val = C.feuille(d, g.nl, g.nc, g.noms), sel = aFor(g), T = teintes(g, d, sel, -1);
    // Largeur de colonne : assez pour le plus long texte de toutes les variantes
    const long = k => { let m = 0; for (let v = 0; v < (g.v ? g.v.length : 1); v++) { const D = donnees(g, v), V = C.feuille(D, g.nl, g.nc, g.noms); for (let r = 1; r <= g.nl; r++) { const a = C.num2col(k) + r; const t = C.affiche(V[a], format(g, a, D)); m = Math.max(m, t.length * (t[0] === '=' ? 1.12 : 1)); } } const w = (g.w || [])[k - 1] || 0, liste = Object.keys(g.sel || {}).some(a => a.replace(/\d/g, '') === C.num2col(k)); return !m ? Math.min(w, 60) : liste ? w : Math.max(56, Math.round(m * 8.6 + 28)); };
    let o = `<div class="feuille${g.a ? ' avec-arguments' : ''}${x ? ' exo' : ''}" id="${id}" data-g="${h(JSON.stringify(g))}"${x ? ` data-x="${h(JSON.stringify(x))}"` : ''}>`;
    if (g.v) o += `<div class="bascule" role="group" aria-label="${h(g.vt || 'Choisir un exemple')}">${g.v.map((v, i) => `<button type="button" data-v="${i}" aria-pressed="${!i}">${h(v.n)}</button>`).join('')}</div>`;
    o += `<div class="cadre"><div class="barre"><span class="adr" aria-hidden="true">${sel}</span><span class="fx" aria-hidden="true">fx</span>`;
    if (g.a) o += `<span class="parts">=${g.fn}(${g.a.map((x, i) => `<button type="button" class="t${i % NP}" data-a="${i}" aria-pressed="false" title="${h(x.n)}">${h(x.t)}</button>`).join('<i>;</i>')})</span>`;
    else o += `<textarea class="saisie" rows="1" aria-label="Contenu de la cellule ${sel}" spellcheck="false" autocomplete="off" autocapitalize="off">${h(d[sel] === undefined ? '' : d[sel])}</textarea>`;
    o += `</div><div class="defile"><table class="grille"><thead><tr><th scope="col"><span class="cache">Ligne</span></th>`;
    for (let k = 1; k <= g.nc; k++) o += `<th scope="col"${long(k) ? ` style="min-width:${long(k)}px"` : ''}>${C.num2col(k)}</th>`;
    o += '</tr></thead><tbody>';
    for (let r = 1; r <= g.nl; r++) {
      o += `<tr><th scope="row">${r}</th>`;
      for (let k = 1; k <= g.nc; k++) {
        const a = C.num2col(k) + r, v = val[a], t = C.affiche(v, format(g, a, d)), ed = editable(g, a), S = (g.sel || {})[a];
        const cl = [(g.gras || []).includes(a) || (g.titres || []).includes(r) ? 'gras' : '', typeof v === 'number' ? 'nb' : '', T[a] !== undefined ? 't' + T[a] : '', a === sel ? 'active' : '', ed || S ? 'ed' : '', v && v.err ? 'erreur' : ''].filter(Boolean).join(' ');
        o += `<td data-c="${a}"${cl ? ` class="${cl}"` : ''}>`;
        if (S) o += `<select aria-label="Cellule ${a}">${S.map(x => `<option${x === d[a] ? ' selected' : ''}>${h(x)}</option>`).join('')}</select>`;
        else if (ed) o += `<input type="text" value="${h(t)}" aria-label="Cellule ${a}" size="${Math.max(4, Math.min(24, t.length + 1))}" spellcheck="false" autocomplete="off" autocapitalize="off">`;
        else o += h(t);
        o += '</td>';
      }
      o += '</tr>';
    }
    o += '</tbody></table></div></div>';
    if (g.a) o += `<ol class="arguments">${g.a.map((x, i) => `<li><button type="button" class="t${i % NP}" data-a="${i}" aria-pressed="false"><strong>${i + 1}. ${h(x.n)}</strong> <span>${h(x.x)}</span></button></li>`).join('')}</ol>`;
    if (x) o += `<div class="corrige"><div class="boutons"><button type="button" class="verifier">Vérifier ma formule</button><button type="button" class="indice">Un indice</button><button type="button" class="solution">Voir la solution</button></div><p class="retour" role="status"></p></div>`;
    o += `<div class="sous"><p class="dire">${h((g.v && g.v[0].x) || g.x || '')}</p><button type="button" class="voir-pas" aria-expanded="false" hidden>Voir le calcul pas à pas</button><button type="button" class="retablir" hidden>${x ? 'Recommencer' : 'Rétablir l’exemple'}</button></div>`;
    o += `<div class="pas" hidden><p class="pas-titre"></p><ol aria-live="polite"></ol><div class="boutons"><button type="button" class="suivant">Étape suivante</button><button type="button" class="tout">Tout afficher</button><button type="button" class="fermer">Fermer</button></div></div></div>`;
    return o;
  }
  G.Feuille = { html, donnees, aFor, teintes, format, editable };
  if (typeof module !== 'undefined') module.exports = G.Feuille;
})(typeof window !== 'undefined' ? window : globalThis);
