// ============ Machine à exos de maths ============
// Les exos sont fabriqués par le code : nombres tirés au hasard, correction calculée (jamais fausse),
// vérification étape par étape et diagnostic de l'erreur. Rien n'est envoyé nulle part, tout marche hors connexion.

let H; // fonctions de l'appli : store, esc, addErreur, actif, today, title
export function mxInit(h) { H = h; }

// ---------- hasard reproductible (un exo = un type + une graine) ----------
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mkR = (seed) => { const r = rng(seed); return { f: r, int: (a, b) => a + Math.floor(r() * (b - a + 1)), pick: (a) => a[Math.floor(r() * a.length)], chance: (p) => r() < p }; };

// ---------- écriture des nombres ----------
const dec = (x, n = 4) => String(+x.toFixed(n));
const T = (x) => (Number.isInteger(x) ? String(x) : dec(x).replace(".", "{,}"));       // dans une formule
const P = (x, n = 4) => (Number.isInteger(x) ? String(x) : dec(x, n).replace(".", ",")); // dans le texte
const pct = (x) => P(x * 100, 2) + " %";
const sg = (x) => (x < 0 ? ` - ${T(-x)}` : ` + ${T(x)}`);
const par = (x) => (x < 0 ? `(${T(x)})` : T(x));
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const frac = (n, d) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); n /= g; d /= g; return d === 1 ? T(n) : `${n < 0 ? "-" : ""}\\dfrac{${Math.abs(n)}}{${d}}`; };
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const comb = (n, k) => Math.round(fact(n) / (fact(k) * fact(n - k)));
const arr = (n, k) => Math.round(fact(n) / fact(n - k));
function poly(cs, v = "x") {
  const deg = cs.length - 1; let s = "";
  cs.forEach((c, i) => {
    if (!c) return; const p = deg - i, mon = p === 0 ? "" : p === 1 ? v : `${v}^{${p}}`, ac = Math.abs(c);
    s += (s === "" ? (c < 0 ? "-" : "") : c < 0 ? " - " : " + ") + (ac === 1 && p > 0 ? "" : T(ac)) + mon;
  });
  return s || "0";
}
const lin = (m) => (m === 0 ? "x" : `x ${sg(-m)}`); // x − m

// ---------- lecture des réponses ----------
export function parseNum(s) {
  s = String(s ?? "").trim().replace(/\s/g, "").replace(/,/g, ".").replace(/[−–]/g, "-");
  if (!s) return NaN;
  if (s.endsWith("%")) return parseNum(s.slice(0, -1)) / 100;
  const m = s.match(/^([-+]?\d*\.?\d+)\/([-+]?\d*\.?\d+)$/);
  if (m) return +m[1] / +m[2];
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : NaN;
}
const eq = (v, x) => Math.abs(v - x) < 1e-9;
const near = (v, x) => Math.abs(v - x) <= 6e-4;
const same = (a, b, x, y) => (eq(a, x) && eq(b, y)) || (eq(a, y) && eq(b, x));

// ---------- types d'erreurs (ce qui part dans le carnet) ----------
const TAGS = {
  delta_signe: ["Discriminant : signe de −4ac", "Δ = b² − 4ac. Quand a ou c est négatif, mets-les entre parenthèses : −4ac change de signe."],
  delta_calc: ["Discriminant : calcul", "Δ = b² − 4ac, en gardant les signes de a, b et c."],
  rac_moinsb: ["Racines : oubli du −b", "x = (−b ± √Δ)/(2a) : on part de −b, pas de b."],
  rac_2a: ["Racines : division par 2a", "x = (−b ± √Δ)/(2a) : on divise par 2a en entier, pas seulement par 2."],
  rac_calc: ["Racines : calcul", "x₁ = (−b − √Δ)/(2a) et x₂ = (−b + √Δ)/(2a)."],
  lect_racine: ["Forme factorisée : lecture des racines", "a(x − x₁)(x − x₂) s'annule en x₁ et x₂. Le facteur (x + 3) donne la racine −3."],
  signe_regle: ["Signe du trinôme : règle", "Un trinôme est du signe de a à l'extérieur des racines, et du signe contraire entre les racines."],
  rac_evid: ["Racine évidente", "On teste P(1), P(−1), P(2), P(−2) : la racine évidente est la valeur qui annule P."],
  factor: ["Factorisation : identification", "On développe (x − r)(x² + bx + c) et on identifie avec les coefficients de P, terme par terme."],
  abs_neg: ["Valeur absolue : second membre négatif", "Une valeur absolue est toujours positive : |X| = c avec c < 0 n'a aucune solution."],
  abs_lect: ["Valeur absolue : lecture", "|x − m| = d ⇔ x = m − d ou x = m + d. Attention : |x + 3| = |x − (−3)|, donc m = −3."],
  abs_calc: ["Valeur absolue : résolution", "Pour d > 0 : |X| = d ⇔ X = d ou X = −d."],
  conj_prod: ["Quantité conjuguée : produit", "(√a − b)(√a + b) = a − b² : c'est une identité remarquable, le signe est moins."],
  conj_carre: ["Quantité conjuguée : carré oublié", "(√a − b)(√a + b) = (√a)² − b² = a − b² : b est élevé au carré."],
  conj_signe: ["Quantité conjuguée : signe", "On multiplie par la quantité conjuguée : √a − b devient √a + b, et inversement."],
  conj_calc: ["Quantité conjuguée : calcul", "k/(√a − b) = k(√a + b)/(a − b²), puis on divise chaque terme par a − b²."],
  pf_signe: ["Point fixe : erreur de signe", "ℓ = aℓ + b ⇔ ℓ(1 − a) = b ⇔ ℓ = b/(1 − a)."],
  pf_eq: ["Point fixe : équation pas résolue", "Le point fixe vérifie ℓ = aℓ + b : il faut résoudre cette équation."],
  pf_calc: ["Point fixe : calcul", "ℓ = b/(1 − a)."],
  raison_cst: ["Raison : confondue avec la constante", "vₙ₊₁ = a·vₙ : la raison est le coefficient devant uₙ, pas la constante."],
  raison_calc: ["Raison : calcul", "vₙ₊₁ = uₙ₊₁ − ℓ = (a·uₙ + b) − (a·ℓ + b) = a·vₙ."],
  v0_oubli: ["v₀ : oubli de retrancher ℓ", "v₀ = u₀ − ℓ."],
  v0_calc: ["v₀ : calcul", "v₀ = u₀ − ℓ, attention aux signes."],
  ag_signe: ["Conclusion : signe de ℓ", "vₙ = uₙ − ℓ, donc uₙ = vₙ + ℓ = v₀·qⁿ + ℓ."],
  ag_u0: ["Conclusion : u₀ au lieu de v₀", "uₙ = v₀·qⁿ + ℓ : le coefficient devant qⁿ est v₀, pas u₀."],
  ag_calc: ["Conclusion : assemblage", "uₙ = v₀·qⁿ + ℓ."],
  geo_terme: ["Suite géométrique : terme général", "uₙ = u₀·qⁿ quand on part de u₀ (on multiplie n fois par q)."],
  sgeo_termes: ["Somme géométrique : nombre de termes", "Σ (k = 0 à n) qᵏ = (1 − qⁿ⁺¹)/(1 − q) : de 0 à n il y a n + 1 termes, d'où l'exposant n + 1."],
  sgeo_u0: ["Somme géométrique : oubli du premier terme", "Σ u₀qᵏ = u₀ × (1 − qⁿ⁺¹)/(1 − q) : on factorise par le premier terme u₀."],
  sgeo_calc: ["Somme géométrique : calcul", "Σ (k = 0 à n) u₀qᵏ = u₀(1 − qⁿ⁺¹)/(1 − q), pour q ≠ 1."],
  ari_terme: ["Suite arithmétique : terme général", "uₙ = u₀ + n·r quand on part de u₀."],
  sari_termes: ["Somme arithmétique : nombre de termes", "Somme = nombre de termes × (premier + dernier)/2. De u₀ à u_N, il y a N + 1 termes."],
  sari_calc: ["Somme arithmétique : calcul", "S = (N + 1)(u₀ + u_N)/2."],
  sk: ["Sommes usuelles : formule", "Σ (k = 1 à n) k = n(n + 1)/2 et Σ (k = 1 à n) k² = n(n + 1)(2n + 1)/6."],
  scst: ["Somme : constante oubliée", "Σ (k = 1 à n) b = n·b : la constante est ajoutée n fois."],
  slin: ["Somme : linéarité", "Σ (a·xₖ + b) = a·Σ xₖ + n·b."],
  den_ordre: ["Dénombrement : l'ordre compte-t-il ?", "L'ordre compte (podium, postes différents) : arrangements. Il ne compte pas (groupe, main de cartes) : combinaisons."],
  den_rep: ["Dénombrement : répétitions possibles ?", "Répétitions possibles (code, lancers) : k-listes, nᵏ. Sans répétition : arrangements ou combinaisons."],
  den_perm: ["Dénombrement : permutations", "Ranger les n objets en entier : n! (arrangement de n parmi n)."],
  den_calc: ["Dénombrement : calcul", "nᵏ ; n!/(n − k)! ; C(n, k) = n!/(k!(n − k)!) ; n!."],
  uni_inter: ["Union : oubli de retirer l'intersection", "Card(A ∪ B) = Card(A) + Card(B) − Card(A ∩ B) : sinon A ∩ B est compté deux fois."],
  compl: ["Complémentaire", "« Ni A ni B » est le contraire de A ∪ B : N − Card(A ∪ B)."],
  lecture: ["Lecture de l'énoncé : probabilité conditionnelle", "« Parmi les pièces de A, x % … » se traduit par une probabilité sachant A : P_A(…)."],
  ptot_branche: ["Probas totales : une branche oubliée", "P(D) = P(A)P_A(D) + P(B)P_B(D) : une branche par événement du système complet."],
  ptot_pond: ["Probas totales : pas de pondération", "Chaque probabilité conditionnelle est multipliée par la probabilité de sa branche."],
  ptot_calc: ["Probas totales : calcul", "P(D) = P(A)P_A(D) + P(B)P_B(D)."],
  bayes_inv: ["Bayes : conditionnement inversé", "P_D(A) ≠ P_A(D). Formule de Bayes : P_D(A) = P(A)P_A(D)/P(D)."],
  bayes_div: ["Bayes : oubli de diviser par P(D)", "P_D(A) = P(A ∩ D)/P(D)."],
  bayes_prior: ["Bayes : P(A) au lieu de P_D(A)", "Savoir que D est réalisé change la probabilité : P_D(A) = P(A ∩ D)/P(D)."],
  bayes_calc: ["Bayes : calcul", "P_D(A) = P(A)P_A(D)/P(D)."],
  sans_remise: ["Tirage sans remise : dénominateur", "Sans remise, il reste une boule de moins au 2e tirage : r/n × (r − 1)/(n − 1)."],
  avec_remise: ["Tirage avec remise", "Avec remise, l'urne est la même au 2e tirage : (r/n)²."],
  urne_ordres: ["Couleurs différentes : deux chemins", "« Une rouge et une bleue » : RB ou BR, deux chemins de l'arbre à additionner."],
  urne_calc: ["Urne : calcul", "On multiplie le long de chaque chemin de l'arbre, puis on additionne les chemins."],
  indep_def: ["Indépendance : définition", "A et B sont indépendants ⇔ P(A ∩ B) = P(A) × P(B)."],
  uni_proba: ["Union : oubli de P(A ∩ B)", "P(A ∪ B) = P(A) + P(B) − P(A ∩ B)."],
  cond_inv: ["Probabilité conditionnelle : inversée", "P_B(A) = P(A ∩ B)/P(B) : on divise par la probabilité de ce que l'on sait."],
  cond_calc: ["Probabilité conditionnelle : calcul", "P_B(A) = P(A ∩ B)/P(B)."],
  droite_pente: ["Droite : coefficient directeur", "m = (y_B − y_A)/(x_B − x_A) : la différence des ordonnées sur la différence des abscisses, dans le même ordre."],
  droite_p: ["Droite : ordonnée à l'origine", "y = mx + p passe par A, donc p = y_A − m·x_A."],
  lin_racine: ["Droite : intersection avec l'axe des abscisses", "mx + p = 0 ⇔ x = −p/m."],
  som_alpha: ["Trinôme : abscisse du sommet", "Le sommet est en α = −b/(2a)."],
  som_beta: ["Trinôme : valeur au sommet", "β = P(α) : on remplace x par α dans P."],
  som_type: ["Trinôme : minimum ou maximum", "a > 0 : parabole tournée vers le haut, β est un minimum. a < 0 : β est un maximum."],
  abs_ineq: ["Inéquation avec valeur absolue", "|x − m| ≤ d ⇔ m − d ≤ x ≤ m + d (un intervalle). |x − m| ≥ d : à l'extérieur, réunion de deux intervalles."],
  rac_simpl: ["Racine carrée : simplification", "√(k²·b) = k√b : on sort le plus grand carré possible, il doit rester un nombre sans facteur carré sous la racine."],
  rac_somme: ["Racine carrée : somme", "√a + √b ≠ √(a + b). On simplifie chaque racine, puis on additionne les coefficients devant la même racine."],
  seuil: ["Seuil d'une suite", "Le seuil est le premier rang n tel que uₙ dépasse la valeur : on vérifie uₙ₋₁ ≤ S < uₙ."],
  card_int: ["Cardinal d'un intervalle d'entiers", "Card ⟦a ; b⟧ = b − a + 1 : on compte les deux bornes."],
  parties: ["Ensemble des parties", "Un ensemble à n éléments a 2ⁿ parties (chaque élément est pris ou non)."],
  prod_cart: ["Produit cartésien", "Card(E × F) = Card(E) × Card(F) : chaque élément de E est associé à chaque élément de F."],
  morgan: ["Lois de Morgan", "Le contraire de A ∪ B est Ā ∩ B̄ ; le contraire de A ∩ B est Ā ∪ B̄."],
  equip_univers: ["Équiprobabilité : univers", "Avec deux dés, les issues équiprobables sont les couples (d₁, d₂) : 6 × 6 = 36, pas les 11 sommes possibles."],
  equip_cas: ["Équiprobabilité : cas favorables", "On liste les couples qui donnent le résultat voulu, sans en oublier ni en compter deux fois."],
  aumoins_contr: ["« Au moins un » : passer par le contraire", "Le contraire de « au moins un » est « aucun » : P = 1 − P(aucun) = 1 − (1 − p)ⁿ."],
  aumoins_np: ["« Au moins un » : n·p est faux", "n × p n'est pas une probabilité (ça peut dépasser 1). On passe par le contraire : 1 − (1 − p)ⁿ."],
};
const E = (msg, tag) => [msg, tag];

// =====================================================================
//  GÉNÉRATEURS : chacun rend { enonce, steps, sim? }
//  step = { q, f: [{k, l, after?, opts?}], ans: {k: valeur}, hint, sol, check(v) → null | [message, tag] }
// =====================================================================
const CH = { 2: "Polynômes", 3: "Valeur absolue, racines", 4: "Suites et sommes", 5: "Dénombrement", 6: "Probabilités" };

function deg2(R) {
  const a = R.pick([1, 1, 2, -1, -2, 3]); let r1 = R.int(-6, 6), r2; do r2 = R.int(-6, 6); while (r2 === r1);
  if (r1 > r2) [r1, r2] = [r2, r1];
  const b = -a * (r1 + r2), c = a * r1 * r2, D = b * b - 4 * a * c, sD = Math.abs(a) * (r2 - r1);
  return { enonce: `Résoudre dans $\\mathbb R$ l'équation $${poly([a, b, c])} = 0$.`, steps: [
    { q: "Calcule le discriminant $\\Delta$.", f: [{ k: "d", l: "$\\Delta =$" }], ans: { d: D },
      hint: `$\\Delta = b^2 - 4ac$ avec $a = ${T(a)}$, $b = ${T(b)}$ et $c = ${T(c)}$.`,
      sol: `$\\Delta = ${par(b)}^2 - 4\\times ${par(a)}\\times ${par(c)} = ${D}$.`,
      check: (v) => eq(v.d, D) ? null : eq(v.d, b * b + 4 * a * c) ? E("Le signe de −4ac est faux. Mets a et c entre parenthèses quand ils sont négatifs.", "delta_signe") : E("Faux. Δ = b² − 4ac.", "delta_calc") },
    { q: `$\\Delta = ${D} > 0$ : l'équation a deux solutions. Donne-les.`, f: [{ k: "x", l: "$x_1 =$" }, { k: "y", l: "$x_2 =$" }], ans: { x: r1, y: r2 },
      hint: `$x = \\dfrac{-b \\pm \\sqrt{\\Delta}}{2a}$, et $\\sqrt{${D}} = ${sD}$.`,
      sol: `$x = \\dfrac{${T(-b)} \\pm ${sD}}{${T(2 * a)}}$ : les solutions sont $${r1}$ et $${r2}$. $\\mathcal S = \\{${r1}\\,;\\,${r2}\\}$.`,
      check: (v) => same(v.x, v.y, r1, r2) ? null : same(v.x, v.y, -r1, -r2) ? E("Tes solutions ont le mauvais signe : on part de −b, pas de b.", "rac_moinsb")
        : Math.abs(a) !== 1 && same(v.x, v.y, a * r1, a * r2) ? E("Tu as divisé par 2 au lieu de 2a.", "rac_2a") : E("Faux. x = (−b ± √Δ)/(2a).", "rac_calc") },
  ] };
}

function signe2(R) {
  const a = R.pick([1, 2, -1, -2, 3, -3]); const pool = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6];
  let r1 = R.pick(pool), r2; do r2 = R.pick(pool); while (r2 === r1); if (r1 > r2) [r1, r2] = [r2, r1];
  const [ineq, neg, strict] = R.pick([["\\le 0", true, false], ["< 0", true, true], ["\\ge 0", false, false], ["> 0", false, true]]);
  const zone = neg === a > 0 ? "in" : "out", o = strict ? "]" : "[", c = strict ? "[" : "]";
  const S = zone === "in" ? `${o}${r1}\\,;\\,${r2}${c}` : `]-\\infty\\,;\\,${r1}${c} \\cup ${o}${r2}\\,;\\,+\\infty[`;
  const A = a === 1 ? "" : a === -1 ? "-" : T(a);
  return { enonce: `On pose $P(x) = ${A}(${lin(r1)})(${lin(r2)})$. Résoudre $P(x) ${ineq}$.`, steps: [
    { q: "Lis les racines de $P$ sur la forme factorisée.", f: [{ k: "x", l: "$x_1 =$" }, { k: "y", l: "$x_2 =$" }], ans: { x: r1, y: r2 },
      hint: "Un produit est nul si l'un de ses facteurs est nul : résous chaque facteur $= 0$.",
      sol: `$${lin(r1)} = 0 \\iff x = ${r1}$ et $${lin(r2)} = 0 \\iff x = ${r2}$.`,
      check: (v) => same(v.x, v.y, r1, r2) ? null : same(v.x, v.y, -r1, -r2) ? E("Mauvais signe : le facteur (x − m) s'annule en m, donc (x + 3) s'annule en −3.", "lect_racine") : E("Faux. Résous chaque facteur égal à 0.", "lect_racine") },
    { q: `Le coefficient dominant vaut $a = ${T(a)}$. Où a-t-on $P(x) ${ineq}$ ?`, f: [{ k: "z", l: "", opts: [["in", "Entre les racines"], ["out", "À l'extérieur des racines"]] }], ans: { z: zone },
      hint: "Un trinôme est du signe de $a$ à l'extérieur des racines, et du signe contraire entre les deux.",
      sol: `$a ${a > 0 ? "> 0" : "< 0"}$ : $P$ est ${a > 0 ? "positif" : "négatif"} à l'extérieur des racines, ${a > 0 ? "négatif" : "positif"} entre. Donc $\\mathcal S = ${S}$${strict ? " (crochets ouverts : inégalité stricte)" : " (racines incluses : inégalité large)"}.`,
      check: (v) => v.z === zone ? null : E(`Raté : avec a ${a > 0 ? "> 0" : "< 0"}, P est du signe de a à l'extérieur des racines.`, "signe_regle") },
  ] };
}

function deg3(R) {
  const r = R.pick([1, -1, 2, -2]), pool = [-5, -4, -3, 3, 4, 5];
  let s1 = R.pick(pool), s2; do s2 = R.pick(pool); while (s2 === s1); if (s1 > s2) [s1, s2] = [s2, s1];
  const p = -(s1 + s2), q = s1 * s2, cs = [1, p - r, q - r * p, -r * q];
  const Pv = (x) => x ** 3 + cs[1] * x * x + cs[2] * x + cs[3];
  return { enonce: `Soit $P(x) = ${poly(cs)}$. Résoudre $P(x) = 0$.`, steps: [
    { q: "Trouve une racine évidente parmi $-2$, $-1$, $1$ et $2$.", f: [{ k: "r", l: "$r =$" }], ans: { r },
      hint: "Calcule $P(1)$, $P(-1)$, $P(2)$, $P(-2)$ : une seule de ces valeurs donne $0$.",
      sol: `$P(${r}) = 0$ : $${r}$ est racine.`,
      check: (v) => eq(v.r, r) ? null : [1, -1, 2, -2].some((x) => eq(v.r, x)) ? E(`P(${P(v.r)}) = ${Pv(v.r)} ≠ 0 : ce n'est pas une racine.`, "rac_evid") : E("Teste seulement −2, −1, 1 et 2.", "rac_evid") },
    { q: `Factorise : $P(x) = (${lin(r)})(x^2 + bx + c)$.`, f: [{ k: "b", l: "$b =$" }, { k: "c", l: "$c =$" }], ans: { b: p, c: q },
      hint: `Développe $(${lin(r)})(x^2 + bx + c)$ et identifie : le terme constant donne $${T(-r)}\\,c = ${T(cs[3])}$.`,
      sol: `$P(x) = (${lin(r)})(${poly([1, p, q])})$ : $b = ${p}$, $c = ${q}$.`,
      check: (v) => eq(v.b, p) && eq(v.c, q) ? null : eq(v.b, -p) || eq(v.c, -q) ? E("Erreur de signe dans l'identification.", "factor") : E("Faux. Développe et compare les coefficients un par un.", "factor") },
    { q: `Résous $${poly([1, p, q])} = 0$ pour trouver les deux autres racines.`, f: [{ k: "x", l: "$x_1 =$" }, { k: "y", l: "$x_2 =$" }], ans: { x: s1, y: s2 },
      hint: `$\\Delta = ${p * p - 4 * q}$, puis $x = \\dfrac{-b \\pm \\sqrt{\\Delta}}{2}$.`,
      sol: `$\\Delta = ${p * p - 4 * q} = ${s2 - s1}^2$, racines $${s1}$ et $${s2}$. Donc $\\mathcal S = \\{${[r, s1, s2].sort((x, y) => x - y).join("\\,;\\,")}\\}$.`,
      check: (v) => same(v.x, v.y, s1, s2) ? null : same(v.x, v.y, -s1, -s2) ? E("Mauvais signe : on part de −b.", "rac_moinsb") : E("Faux. Calcule Δ puis (−b ± √Δ)/2.", "rac_calc") },
  ] };
}

function absval(R) {
  const m = R.int(-5, 5), d = R.chance(0.22) ? -R.int(1, 4) : R.int(1, 6), n = d < 0 ? "0" : "2";
  const steps = [
    { q: "Combien cette équation a-t-elle de solutions ?", f: [{ k: "n", l: "", opts: [["0", "Aucune"], ["1", "Une"], ["2", "Deux"]] }], ans: { n },
      hint: "Une valeur absolue est toujours positive ou nulle. Regarde le signe du second membre.",
      sol: d < 0 ? `$${d} < 0$ et une valeur absolue est toujours $\\ge 0$ : aucune solution, $\\mathcal S = \\varnothing$.` : `$${d} > 0$ : deux solutions.`,
      check: (v) => v.n === n ? null : d < 0 ? E(`Une valeur absolue ne vaut jamais ${d} : aucune solution.`, "abs_neg") : E(`${d} > 0 : |X| = ${d} a deux solutions, X = ${d} ou X = −${d}.`, "abs_calc") },
  ];
  if (d > 0) steps.push({ q: "Donne les solutions.", f: [{ k: "x", l: "$x_1 =$" }, { k: "y", l: "$x_2 =$" }], ans: { x: m - d, y: m + d },
    hint: `$|X| = ${d} \\iff X = ${d}$ ou $X = -${d}$, avec $X = ${lin(m)}$.`,
    sol: `$${lin(m)} = ${d}$ ou $${lin(m)} = -${d}$, donc $\\mathcal S = \\{${m - d}\\,;\\,${m + d}\\}$.`,
    check: (v) => same(v.x, v.y, m - d, m + d) ? null : same(v.x, v.y, -m - d, -m + d) ? E("Tu as lu le décalage à l'envers : |x + 3| est la distance à −3.", "abs_lect") : E("Faux. Pose X = d ou X = −d et résous les deux.", "abs_calc") });
  return { enonce: `Résoudre dans $\\mathbb R$ l'équation $|${lin(m)}| = ${d}$.`, steps };
}

function conj(R) {
  const [a, b] = R.pick([[2, 1], [5, 2], [10, 3], [17, 4], [3, 2], [8, 3], [15, 4], [24, 5]]);
  const s = R.pick([1, -1]), k = R.pick([1, 2, 3]), dd = a - b * b, pp = (-s * k * b) / dd, qq = k / dd;
  const den = `\\sqrt{${a}} ${s > 0 ? "+" : "-"} ${b}`, cj = `\\sqrt{${a}} ${s > 0 ? "-" : "+"} ${b}`;
  return { enonce: `Écrire $\\dfrac{${k}}{${den}}$ sans racine au dénominateur, sous la forme $p + q\\sqrt{${a}}$.`, steps: [
    { q: `On multiplie en haut et en bas par la quantité conjuguée $${cj}$. Que devient le dénominateur ?`, f: [{ k: "d", l: "dénominateur $=$" }], ans: { d: dd },
      hint: "$(\\sqrt a - b)(\\sqrt a + b) = (\\sqrt a)^2 - b^2$.",
      sol: `$(${den})(${cj}) = ${a} - ${b * b} = ${dd}$.`,
      check: (v) => eq(v.d, dd) ? null : eq(v.d, a + b * b) ? E("C'est une identité remarquable (A − B)(A + B) = A² − B² : le signe est moins.", "conj_prod") : eq(v.d, a - b) ? E("Tu as oublié d'élever b au carré.", "conj_carre") : E("Faux. (√a)² − b².", "conj_calc") },
    { q: "Simplifie le résultat.", f: [{ k: "p", l: "$=$" }, { k: "q", l: "$+$", after: `$\\sqrt{${a}}$` }], ans: { p: pp, q: qq },
      hint: `$\\dfrac{${k}(${cj})}{${dd}}$, puis divise chaque terme par $${dd}$.`,
      sol: `$\\dfrac{${k}(${cj})}{${dd}} = ${T(pp)} ${qq < 0 ? "-" : "+"} ${Math.abs(qq) === 1 ? "" : T(Math.abs(qq))}\\sqrt{${a}}$.`,
      check: (v) => eq(v.p, pp) && eq(v.q, qq) ? null : eq(v.q, qq) && eq(v.p, -pp) ? E("Le signe de la partie entière est faux : la quantité conjuguée change le signe devant b.", "conj_signe")
        : dd === -1 && eq(v.p, -pp) && eq(v.q, -qq) ? E(`N'oublie pas de diviser par le dénominateur, qui vaut ${dd}.`, "conj_calc") : E("Faux. Développe le numérateur, puis divise par le dénominateur.", "conj_calc") },
  ] };
}

function ag(R) {
  const a = R.pick([2, 3, -2, 4, -3]), l = R.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]), b = l * (1 - a);
  let c; do c = R.pick([-4, -2, -1, 0, 1, 2, 3, 5, 6, 7, 8]); while (c === l);
  const v0 = c - l;
  return { enonce: `Soit $(u_n)$ définie par $u_0 = ${c}$ et, pour tout $n \\in \\mathbb N$, $u_{n+1} = ${a}\\,u_n${sg(b)}$. Exprimer $u_n$ en fonction de $n$.`,
    tableau: { a, b, c, l, v0 }, steps: [
    { q: `Cherche le point fixe : le réel $\\ell$ tel que $\\ell = ${a}\\ell${sg(b)}$.`, f: [{ k: "l", l: "$\\ell =$" }], ans: { l },
      hint: `Passe les $\\ell$ du même côté : $\\ell - ${par(a)}\\ell = ${b}$, puis factorise.`,
      sol: `$\\ell(1 - ${par(a)}) = ${b}$, donc $\\ell = \\dfrac{${b}}{${1 - a}} = ${l}$.`,
      check: (v) => eq(v.l, l) ? null : eq(v.l, -l) ? E("Erreur de signe : ℓ − aℓ = b donne ℓ(1 − a) = b.", "pf_signe") : eq(v.l, b) ? E("Tu as recopié la constante : il faut résoudre ℓ = aℓ + b.", "pf_eq") : E("Faux. Isole ℓ dans ℓ = aℓ + b.", "pf_calc") },
    { q: "On pose $v_n = u_n - \\ell$. La suite $(v_n)$ est géométrique : quelle est sa raison $q$ ?", f: [{ k: "q", l: "$q =$" }], ans: { q: a },
      hint: `Calcule $v_{n+1} = u_{n+1} - \\ell$ en remplaçant $u_{n+1}$ par $${a}u_n${sg(b)}$ et $\\ell$ par $${a}\\ell${sg(b)}$.`,
      sol: `$v_{n+1} = (${a}u_n${sg(b)}) - (${a}\\ell${sg(b)}) = ${a}(u_n - \\ell) = ${a}\\,v_n$, donc $q = ${a}$.`,
      check: (v) => eq(v.q, a) ? null : eq(v.q, b) ? E("La raison est le coefficient devant uₙ, pas la constante.", "raison_cst") : E("Faux. Écris vₙ₊₁ en fonction de vₙ : le facteur qui sort est la raison.", "raison_calc") },
    { q: "Calcule $v_0$.", f: [{ k: "v", l: "$v_0 =$" }], ans: { v: v0 },
      hint: "$v_0 = u_0 - \\ell$.", sol: `$v_0 = ${c} - ${par(l)} = ${v0}$.`,
      check: (v) => eq(v.v, v0) ? null : eq(v.v, c) ? E("Tu as oublié de retrancher ℓ.", "v0_oubli") : E("Faux. v₀ = u₀ − ℓ.", "v0_calc") },
    { q: "Conclus : donne $u_n$ pour tout $n$.", f: [{ k: "A", l: "$u_n =$" }, { k: "Q", l: "$\\times\\ ($", after: "$)^n$" }, { k: "B", l: "$+$" }], ans: { A: v0, Q: a, B: l },
      hint: "$v_n = v_0\\, q^n$ et $u_n = v_n + \\ell$.",
      sol: `$v_n = ${v0}\\times(${a})^n$, donc $u_n = ${v0}\\times(${a})^n${sg(l)}$.`,
      check: (v) => eq(v.A, v0) && eq(v.Q, a) && eq(v.B, l) ? null : eq(v.A, v0) && eq(v.Q, a) && eq(v.B, -l) ? E("uₙ = vₙ + ℓ : on ajoute ℓ, on ne le retire pas.", "ag_signe")
        : eq(v.A, c) ? E("Le coefficient devant qⁿ est v₀, pas u₀.", "ag_u0") : E("Faux. uₙ = v₀·qⁿ + ℓ.", "ag_calc") },
  ] };
}

function geoSomme(R) {
  const u0 = R.pick([1, 2, 3, 5, -2, -1]), q = R.pick([2, 3, -2]), N = R.pick([4, 5, 6]);
  const uN = u0 * q ** N, S = (u0 * (1 - q ** (N + 1))) / (1 - q);
  return { enonce: `$(u_n)$ est la suite géométrique de premier terme $u_0 = ${u0}$ et de raison $q = ${q}$. Calculer $u_{${N}}$, puis $S = \\displaystyle\\sum_{k=0}^{${N}} u_k$.`, steps: [
    { q: `Calcule $u_{${N}}$.`, f: [{ k: "u", l: `$u_{${N}} =$` }], ans: { u: uN },
      hint: "$u_n = u_0 \\times q^n$.", sol: `$u_{${N}} = ${u0}\\times(${q})^{${N}} = ${uN}$.`,
      check: (v) => eq(v.u, uN) ? null : eq(v.u, u0 * q ** (N - 1)) ? E(`Décalage d'indice : en partant de u₀, l'exposant est ${N}, pas ${N - 1}.`, "geo_terme") : eq(v.u, u0 + N * q) ? E("C'est une suite géométrique : on multiplie par q, on n'ajoute pas.", "geo_terme") : E("Faux. uₙ = u₀·qⁿ.", "geo_terme") },
    { q: `Calcule $S = u_0 + u_1 + \\dots + u_{${N}}$.`, f: [{ k: "s", l: "$S =$" }], ans: { s: S },
      hint: `$\\displaystyle\\sum_{k=0}^{n} q^k = \\dfrac{1 - q^{n+1}}{1 - q}$ pour $q \\neq 1$. Ici il y a $${N + 1}$ termes.`,
      sol: `$S = ${u0}\\times\\dfrac{1 - (${q})^{${N + 1}}}{1 - ${par(q)}} = ${S}$.`,
      check: (v) => eq(v.s, S) ? null : eq(v.s, (u0 * (1 - q ** N)) / (1 - q)) ? E(`De 0 à ${N}, il y a ${N + 1} termes : l'exposant est ${N + 1}.`, "sgeo_termes")
        : u0 !== 1 && eq(v.s, (1 - q ** (N + 1)) / (1 - q)) ? E("Tu as oublié de multiplier par le premier terme u₀.", "sgeo_u0") : eq(v.s, -S) ? E("Erreur de signe : c'est (1 − qⁿ⁺¹)/(1 − q), les deux dans le même sens.", "sgeo_calc") : E("Faux. S = u₀(1 − qⁿ⁺¹)/(1 − q).", "sgeo_calc") },
  ] };
}

function ariSomme(R) {
  const u0 = R.int(-3, 8), r = R.pick([2, 3, 4, 5, -2, -3]), N = R.pick([9, 10, 14, 19, 20]);
  const uN = u0 + N * r, S = ((N + 1) * (u0 + uN)) / 2;
  return { enonce: `$(u_n)$ est la suite arithmétique de premier terme $u_0 = ${u0}$ et de raison $r = ${r}$. Calculer $u_{${N}}$, puis $S = \\displaystyle\\sum_{k=0}^{${N}} u_k$.`, steps: [
    { q: `Calcule $u_{${N}}$.`, f: [{ k: "u", l: `$u_{${N}} =$` }], ans: { u: uN },
      hint: "$u_n = u_0 + n\\,r$.", sol: `$u_{${N}} = ${u0} + ${N}\\times${par(r)} = ${uN}$.`,
      check: (v) => eq(v.u, uN) ? null : eq(v.u, u0 + (N - 1) * r) || eq(v.u, u0 + (N + 1) * r) ? E(`Décalage d'indice : en partant de u₀, on ajoute ${N} fois la raison.`, "ari_terme") : E("Faux. uₙ = u₀ + n·r.", "ari_terme") },
    { q: `Calcule $S = u_0 + u_1 + \\dots + u_{${N}}$.`, f: [{ k: "s", l: "$S =$" }], ans: { s: S },
      hint: "Somme de termes consécutifs : $\\text{nombre de termes} \\times \\dfrac{\\text{premier} + \\text{dernier}}{2}$.",
      sol: `Il y a $${N + 1}$ termes : $S = ${N + 1}\\times\\dfrac{${u0} + ${par(uN)}}{2} = ${T(S)}$.`,
      check: (v) => eq(v.s, S) ? null : eq(v.s, (N * (u0 + uN)) / 2) ? E(`De u₀ à u${N}, il y a ${N + 1} termes, pas ${N}.`, "sari_termes") : eq(v.s, (N + 1) * (u0 + uN)) ? E("Tu as oublié de diviser par 2.", "sari_calc") : E("Faux. (nombre de termes) × (premier + dernier)/2.", "sari_calc") },
  ] };
}

function sommes(R) {
  const N = R.pick([10, 12, 15, 20, 25, 30]), sq = R.chance(0.35), a = R.pick([2, 3, 4, 5]), b = R.pick([-3, -1, 1, 2, 4, 5]);
  const Sk = sq ? (N * (N + 1) * (2 * N + 1)) / 6 : (N * (N + 1)) / 2, wrongK = sq ? (N * (N - 1) * (2 * N - 1)) / 6 : (N * (N - 1)) / 2;
  const tot = a * Sk + b * N, K = sq ? "k^2" : "k";
  return { enonce: `Calculer $S = \\displaystyle\\sum_{k=1}^{${N}} \\left(${a}${K}${sg(b)}\\right)$.`, steps: [
    { q: `Calcule d'abord $\\displaystyle\\sum_{k=1}^{${N}} ${K}$.`, f: [{ k: "k", l: "$=$" }], ans: { k: Sk },
      hint: sq ? "$\\displaystyle\\sum_{k=1}^{n} k^2 = \\dfrac{n(n+1)(2n+1)}{6}$." : "$\\displaystyle\\sum_{k=1}^{n} k = \\dfrac{n(n+1)}{2}$.",
      sol: sq ? `$\\dfrac{${N}\\times${N + 1}\\times${2 * N + 1}}{6} = ${Sk}$.` : `$\\dfrac{${N}\\times${N + 1}}{2} = ${Sk}$.`,
      check: (v) => eq(v.k, Sk) ? null : eq(v.k, wrongK) ? E("C'est n + 1 dans la formule, pas n − 1.", "sk") : E("Faux. Reprends la formule de la somme usuelle.", "sk") },
    { q: "Conclus par linéarité.", f: [{ k: "s", l: "$S =$" }], ans: { s: tot },
      hint: `$\\displaystyle\\sum (${a}${K}${sg(b)}) = ${a}\\sum ${K} + \\sum ${par(b)}$, et $\\displaystyle\\sum_{k=1}^{${N}} ${par(b)} = ${N}\\times${par(b)}$.`,
      sol: `$S = ${a}\\times${Sk} + ${N}\\times${par(b)} = ${tot}$.`,
      check: (v) => eq(v.s, tot) ? null : eq(v.s, a * Sk + b) ? E(`La constante ${b} est ajoutée ${N} fois : c'est ${N} × ${b}.`, "scst") : eq(v.s, a * Sk) ? E(`Tu as oublié la somme de la constante : + ${N} × ${b}.`, "scst") : eq(v.s, (a + b) * Sk) ? E("La constante ne se multiplie pas par k : sépare les deux sommes.", "slin") : E("Faux. a × Σ + n × b.", "slin") },
  ] };
}

const DEN = [
  (R) => { const k = R.pick([3, 4, 5]); return { t: `Un cadenas a ${k} molettes, chacune réglable de 0 à 9. Combien de codes différents ?`, ty: "liste", n: 10, k }; },
  (R) => { const k = R.pick([3, 4, 5]); return { t: `On lance ${k} fois un dé à 6 faces et on note la suite des résultats. Combien de suites possibles ?`, ty: "liste", n: 6, k }; },
  (R) => { const n = R.pick([8, 10, 12, 15]); return { t: `${n} coureurs disputent une course. Combien de podiums (or, argent, bronze) possibles ?`, ty: "arr", n, k: 3 }; },
  (R) => { const n = R.pick([20, 25, 30]); return { t: `Une association de ${n} membres élit un président, un trésorier et un secrétaire, trois personnes différentes. Combien de bureaux possibles ?`, ty: "arr", n, k: 3 }; },
  (R) => { const n = R.pick([25, 30, 35]), k = R.pick([2, 3]); return { t: `Une classe de ${n} élèves choisit ${k} délégués, sans distinction de rôle. Combien de choix possibles ?`, ty: "comb", n, k }; },
  (R) => { const k = R.pick([3, 4, 5]); return { t: `On tire simultanément ${k} cartes dans un jeu de 32. Combien de mains différentes ?`, ty: "comb", n: 32, k }; },
  (R) => { const n = R.pick([5, 6, 7, 8]); return { t: `De combien de façons peut-on ranger ${n} livres différents sur une étagère ?`, ty: "perm", n, k: n }; },
  (R) => { const n = R.pick([5, 6, 7]); return { t: `Combien d'anagrammes, même sans signification, peut-on former avec un mot de ${n} lettres toutes différentes ?`, ty: "perm", n, k: n }; },
];
const DEN_NOM = { liste: "k-listes : nᵏ (ordre, répétitions)", arr: "Arrangements (ordre, sans répétition)", comb: "Combinaisons (sans ordre)", perm: "Permutations : n!" };
const denVal = (ty, n, k) => (ty === "liste" ? n ** k : ty === "arr" ? arr(n, k) : ty === "comb" ? comb(n, k) : fact(n));
const denTag = (a, b) => { const s = [a, b].sort().join(); return s === "arr,comb" ? "den_ordre" : s.includes("liste") ? "den_rep" : s.includes("perm") ? "den_perm" : "den_ordre"; };
function denombr(R) {
  const d = R.pick(DEN)(R), V = denVal(d.ty, d.n, d.k);
  const solF = { liste: `$${d.n}^{${d.k}} = ${V}$`, arr: `$\\dfrac{${d.n}!}{${d.n - d.k}!} = ${Array.from({ length: d.k }, (_, i) => d.n - i).join("\\times")} = ${V}$`,
    comb: `$\\dbinom{${d.n}}{${d.k}} = \\dfrac{${d.n}!}{${d.k}!\\,${d.n - d.k}!} = ${V}$`, perm: `$${d.n}! = ${V}$` }[d.ty];
  return { enonce: d.t, steps: [
    { q: "Quel modèle utiliser ?", f: [{ k: "t", l: "", opts: Object.entries(DEN_NOM) }], ans: { t: d.ty },
      hint: "Pose-toi trois questions : l'ordre compte-t-il ? Un même élément peut-il revenir ? Range-t-on tous les éléments ?",
      sol: `${DEN_NOM[d.ty]}.`,
      check: (v) => v.t === d.ty ? null : E({ den_ordre: "Demande-toi si l'ordre compte : échanger deux éléments donne-t-il un résultat différent ?", den_rep: "Demande-toi si un même élément peut revenir plusieurs fois.", den_perm: "Range-t-on tous les éléments, ou seulement une partie ?" }[denTag(v.t, d.ty)], denTag(v.t, d.ty)) },
    { q: "Calcule le nombre de possibilités.", f: [{ k: "v", l: "$=$" }], ans: { v: V }, hint: "$n^k$ ; $\\dfrac{n!}{(n-k)!}$ ; $\\dbinom{n}{k} = \\dfrac{n!}{k!\\,(n-k)!}$ ; $n!$.",
      sol: solF,
      check: (v) => { if (eq(v.v, V)) return null; const o = ["liste", "arr", "comb", "perm"].find((t) => t !== d.ty && eq(v.v, denVal(t, d.n, d.k)));
        return o ? E(`Ce nombre correspond à des ${DEN_NOM[o].split(" ")[0].toLowerCase()}, pas au bon modèle.`, denTag(o, d.ty)) : E("Faux. Reprends la formule du modèle.", "den_calc"); } },
  ] };
}

function union(R) {
  const N = R.pick([30, 32, 35, 36]); let nA, nB, nAB;
  do { nA = R.int(12, 20); nB = R.int(8, 16); nAB = R.int(3, Math.min(nA, nB) - 2); } while (nA + nB - nAB > N - 2);
  const [x, y] = R.pick([["font du sport", "font de la musique"], ["parlent anglais couramment", "parlent espagnol"], ["ont un abonnement à Netflix", "ont un abonnement à Spotify"]]);
  const U = nA + nB - nAB;
  return { enonce: `Dans une classe de ${N} élèves, ${nA} ${x}, ${nB} ${y}, et ${nAB} font les deux. On note $A$ et $B$ les deux groupes.`, steps: [
    { q: "Combien d'élèves sont dans $A \\cup B$ (au moins l'un des deux) ?", f: [{ k: "u", l: "$\\text{Card}(A \\cup B) =$" }], ans: { u: U },
      hint: "$\\text{Card}(A \\cup B) = \\text{Card}(A) + \\text{Card}(B) - \\text{Card}(A \\cap B)$.",
      sol: `$${nA} + ${nB} - ${nAB} = ${U}$.`,
      check: (v) => eq(v.u, U) ? null : eq(v.u, nA + nB) ? E("Ceux qui font les deux sont comptés deux fois : retire Card(A ∩ B).", "uni_inter") : E("Faux. Card(A) + Card(B) − Card(A ∩ B).", "uni_inter") },
    { q: "Combien d'élèves ne sont ni dans $A$ ni dans $B$ ?", f: [{ k: "n", l: "$=$" }], ans: { n: N - U },
      hint: "« Ni l'un ni l'autre » est le contraire de « au moins l'un des deux ».",
      sol: `$${N} - ${U} = ${N - U}$.`,
      check: (v) => eq(v.n, N - U) ? null : eq(v.n, N - nA - nB) ? E("Tu as retiré deux fois ceux qui font les deux.", "uni_inter") : E("Faux. N − Card(A ∪ B).", "compl") },
  ] };
}

function bayes(R) {
  const pA = R.pick([0.3, 0.4, 0.6, 0.7, 0.75]), pB = +(1 - pA).toFixed(2); const dA = R.pick([0.02, 0.03, 0.05, 0.08]); let dB; do dB = R.pick([0.01, 0.02, 0.04, 0.06]); while (dB === dA);
  const pD = pA * dA + pB * dB, pAD = (pA * dA) / pD;
  return { enonce: `Une usine fabrique des pièces avec deux machines. La machine A produit ${pct(pA)} des pièces, la machine B le reste. ${pct(dA)} des pièces de A sont défectueuses, contre ${pct(dB)} de celles de B. On choisit une pièce au hasard. On note $A$ : « elle vient de A », $B$ : « elle vient de B », $D$ : « elle est défectueuse ».`,
    sim: { kind: "bayes", pA, dA, dB, pD, pAD }, steps: [
    { q: "Traduis l'énoncé : donne $P(B)$ et $P_A(D)$.", f: [{ k: "b", l: "$P(B) =$" }, { k: "d", l: "$P_A(D) =$" }], ans: { b: pB, d: dA },
      hint: "« Le reste » : $P(B) = 1 - P(A)$. « Parmi les pièces de A » : c'est une probabilité sachant $A$.",
      sol: `$P(B) = 1 - ${T(pA)} = ${T(pB)}$ et $P_A(D) = ${T(dA)}$.`,
      check: (v) => near(v.b, pB) && near(v.d, dA) ? null : near(v.d, pA * dA) ? E("P_A(D) est le taux de défaut de A seul, pas P(A ∩ D).", "lecture") : E("Relis : un pourcentage « parmi les pièces de A » est une probabilité conditionnelle.", "lecture") },
    { q: "Calcule $P(D)$.", f: [{ k: "p", l: "$P(D) =$" }], ans: { p: pD },
      hint: "$(A, B)$ est un système complet. Formule des probabilités totales : $P(D) = P(A)P_A(D) + P(B)P_B(D)$.",
      sol: `$P(D) = ${T(pA)}\\times${T(dA)} + ${T(pB)}\\times${T(dB)} = ${T(+pD.toFixed(5))}$.`,
      check: (v) => near(v.p, pD) ? null : near(v.p, pA * dA) || near(v.p, pB * dB) ? E("Il manque une branche : on additionne celle de A et celle de B.", "ptot_branche") : near(v.p, dA + dB) || near(v.p, (dA + dB) / 2) ? E("Tu as mélangé les taux sans les pondérer par P(A) et P(B).", "ptot_pond") : E("Faux. P(A)P_A(D) + P(B)P_B(D).", "ptot_calc") },
    { q: "On tire une pièce défectueuse. Quelle est la probabilité qu'elle vienne de A ? Un arrondi à $10^{-3}$ est accepté.", f: [{ k: "x", l: "$P_D(A) =$" }], ans: { x: +pAD.toFixed(3) },
      hint: "Formule de Bayes : $P_D(A) = \\dfrac{P(A \\cap D)}{P(D)} = \\dfrac{P(A)\\,P_A(D)}{P(D)}$.",
      sol: `$P_D(A) = \\dfrac{${T(pA)}\\times${T(dA)}}{${T(+pD.toFixed(5))}} \\approx ${T(+pAD.toFixed(3))}$.`,
      check: (v) => near(v.x, pAD) ? null : near(v.x, dA) ? E("Ça, c'est P_A(D). On demande P_D(A) : le conditionnement est à l'envers.", "bayes_inv") : near(v.x, pA * dA) ? E("Ça, c'est P(A ∩ D). Il faut encore diviser par P(D).", "bayes_div") : near(v.x, pA) ? E("Ça, c'est P(A) avant de savoir que la pièce est défectueuse.", "bayes_prior") : E("Faux. P(A)P_A(D)/P(D).", "bayes_calc") },
  ] };
}

function urne(R) {
  const r = R.int(3, 7), b = R.int(2, 6), n = r + b, avec = R.chance(0.3);
  const p2r = avec ? (r / n) ** 2 : (r * (r - 1)) / (n * (n - 1)), pdif = avec ? (2 * r * b) / n ** 2 : (2 * r * b) / (n * (n - 1));
  const f2r = avec ? frac(r * r, n * n) : frac(r * (r - 1), n * (n - 1)), fdif = avec ? frac(2 * r * b, n * n) : frac(2 * r * b, n * (n - 1));
  return { enonce: `Une urne contient ${r} boules rouges et ${b} boules bleues. On tire successivement deux boules, ${avec ? "<b>avec</b>" : "<b>sans</b>"} remise.`,
    sim: { kind: "urne", r, b, avec, p2r, pdif }, steps: [
    { q: "Probabilité de tirer deux boules rouges ? Fraction ou décimal.", f: [{ k: "p", l: "$P(R_1 \\cap R_2) =$" }], ans: { p: p2r },
      hint: avec ? "Avec remise, l'urne est la même au 2e tirage : $P(R_1)\\times P_{R_1}(R_2)$." : "Sans remise, il reste une boule rouge et une boule de moins au 2e tirage.",
      sol: `$\\dfrac{${r}}{${n}}\\times\\dfrac{${avec ? r : r - 1}}{${avec ? n : n - 1}} = ${f2r} \\approx ${T(+p2r.toFixed(3))}$.`,
      check: (v) => near(v.p, p2r) ? null : !avec && near(v.p, (r / n) ** 2) ? E("Sans remise, au 2e tirage il reste une rouge et une boule de moins.", "sans_remise") : avec && near(v.p, (r * (r - 1)) / (n * (n - 1))) ? E("Avec remise, on remet la boule : rien ne change au 2e tirage.", "avec_remise") : near(v.p, r / n) ? E("Ça, c'est un seul tirage. Il en faut deux : on multiplie.", "urne_calc") : E("Faux. Multiplie les probabilités le long du chemin R puis R.", "urne_calc") },
    { q: "Probabilité d'obtenir deux boules de couleurs différentes ?", f: [{ k: "d", l: "$P =$" }], ans: { d: pdif },
      hint: "Deux chemins : rouge puis bleue, ou bleue puis rouge.",
      sol: `$\\dfrac{${r}}{${n}}\\times\\dfrac{${b}}{${avec ? n : n - 1}} + \\dfrac{${b}}{${n}}\\times\\dfrac{${r}}{${avec ? n : n - 1}} = ${fdif} \\approx ${T(+pdif.toFixed(3))}$.`,
      check: (v) => near(v.d, pdif) ? null : near(v.d, pdif / 2) ? E("Il y a deux chemins : RB et BR. Tu n'en as compté qu'un.", "urne_ordres") : near(v.d, 1 - p2r) ? E("1 − P(2 rouges) contient aussi le cas « 2 bleues ».", "urne_calc") : E("Faux. Additionne les chemins RB et BR.", "urne_calc") },
  ] };
}

function indep(R) {
  const a = R.pick([0.2, 0.3, 0.4, 0.5, 0.6]), b = R.pick([0.2, 0.4, 0.5, 0.6, 0.7]);
  let ind = R.chance(0.5), pab = +(a * b).toFixed(4);
  if (!ind) { const c = [0.06, 0.1, 0.12, 0.15, 0.18, 0.2, 0.24, 0.3].filter((x) => !near(x, a * b) && x <= Math.min(a, b) && a + b - x <= 1); if (c.length) pab = R.pick(c); else ind = true; }
  const U = +(a + b - pab).toFixed(4), C = pab / b;
  return { enonce: `$A$ et $B$ sont deux événements tels que $P(A) = ${T(a)}$, $P(B) = ${T(b)}$ et $P(A \\cap B) = ${T(pab)}$.`, steps: [
    { q: "$A$ et $B$ sont-ils indépendants ?", f: [{ k: "i", l: "", opts: [["oui", "Oui, indépendants"], ["non", "Non"]] }], ans: { i: ind ? "oui" : "non" },
      hint: "Compare $P(A \\cap B)$ et $P(A)\\times P(B)$.",
      sol: `$P(A)\\times P(B) = ${T(a)}\\times${T(b)} = ${T(+(a * b).toFixed(4))}$ ${ind ? "$=$" : "$\\neq$"} $P(A \\cap B)$ : ${ind ? "indépendants" : "pas indépendants"}.`,
      check: (v) => v.i === (ind ? "oui" : "non") ? null : E(`P(A) × P(B) = ${P(a * b)}, à comparer avec P(A ∩ B) = ${P(pab)}.`, "indep_def") },
    { q: "Calcule $P(A \\cup B)$.", f: [{ k: "u", l: "$P(A \\cup B) =$" }], ans: { u: U },
      hint: "$P(A \\cup B) = P(A) + P(B) - P(A \\cap B)$.", sol: `$${T(a)} + ${T(b)} - ${T(pab)} = ${T(U)}$.`,
      check: (v) => near(v.u, U) ? null : near(v.u, a + b) ? E("Tu as compté A ∩ B deux fois : retire P(A ∩ B).", "uni_proba") : !ind && near(v.u, a + b - a * b) ? E("P(A ∩ B) est donnée : utilise-la, A et B ne sont pas indépendants.", "uni_proba") : E("Faux. P(A) + P(B) − P(A ∩ B).", "uni_proba") },
    { q: "Calcule $P_B(A)$.", f: [{ k: "c", l: "$P_B(A) =$" }], ans: { c: +C.toFixed(4) },
      hint: "$P_B(A) = \\dfrac{P(A \\cap B)}{P(B)}$.", sol: `$\\dfrac{${T(pab)}}{${T(b)}} = ${T(+C.toFixed(4))}$.`,
      check: (v) => near(v.c, C) ? null : near(v.c, pab / a) ? E("Ça, c'est P_A(B). Pour P_B(A), on divise par P(B).", "cond_inv") : near(v.c, pab) ? E("Il faut diviser P(A ∩ B) par P(B).", "cond_calc") : E("Faux. P(A ∩ B)/P(B).", "cond_calc") },
  ] };
}

function droite(R) {
  const m = R.pick([-3, -2, -1, 1, 2, 3]), p = R.int(-5, 5); let xa = R.int(-4, 4), xb; do xb = R.int(-4, 5); while (xb === xa);
  const ya = m * xa + p, yb = m * xb + p, x0 = -p / m;
  return { enonce: `Soit $\\mathcal D$ la droite passant par $A(${xa}\\,;\\,${ya})$ et $B(${xb}\\,;\\,${yb})$. Déterminer son équation $y = mx + p$, puis le point où elle coupe l'axe des abscisses.`, steps: [
    { q: "Calcule le coefficient directeur $m$.", f: [{ k: "m", l: "$m =$" }], ans: { m },
      hint: "$m = \\dfrac{y_B - y_A}{x_B - x_A}$.", sol: `$m = \\dfrac{${yb} - ${par(ya)}}{${xb} - ${par(xa)}} = \\dfrac{${yb - ya}}{${xb - xa}} = ${m}$.`,
      check: (v) => eq(v.m, m) ? null : eq(v.m, 1 / m) ? E("Tu as inversé : c'est la différence des y sur la différence des x.", "droite_pente") : eq(v.m, -m) ? E("Erreur de signe : garde le même ordre (B moins A) en haut et en bas.", "droite_pente") : E("Faux. (y_B − y_A)/(x_B − x_A).", "droite_pente") },
    { q: "Calcule l'ordonnée à l'origine $p$.", f: [{ k: "p", l: "$p =$" }], ans: { p },
      hint: "$A$ est sur la droite : $y_A = m\\,x_A + p$, donc $p = y_A - m\\,x_A$.", sol: `$p = ${ya} - ${par(m)}\\times${par(xa)} = ${p}$, donc $\\mathcal D : y = ${poly([m, p])}$.`,
      check: (v) => eq(v.p, p) ? null : eq(v.p, ya + m * xa) ? E("Erreur de signe : p = y_A − m·x_A.", "droite_p") : E("Faux. Remplace les coordonnées de A dans y = mx + p.", "droite_p") },
    { q: "En quelle abscisse la droite coupe-t-elle l'axe des abscisses ? Fraction acceptée.", f: [{ k: "x", l: "$x_0 =$" }], ans: { x: x0 },
      hint: "Sur l'axe des abscisses, $y = 0$ : résous $mx + p = 0$.", sol: `$${poly([m, p])} = 0 \\iff x = ${frac(-p, m)}$.`,
      check: (v) => near(v.x, x0) ? null : near(v.x, -x0) ? E("Erreur de signe : mx + p = 0 donne x = −p/m.", "lin_racine") : E("Faux. Résous mx + p = 0.", "lin_racine") },
  ] };
}

function sommet(R) {
  const a = R.pick([1, 2, -1, -2, 3, -3]), al = R.int(-4, 4), be = R.int(-6, 6), b = -2 * a * al, c = a * al * al + be, typ = a > 0 ? "min" : "max";
  return { enonce: `Soit $P(x) = ${poly([a, b, c])}$. Étudier son extremum.`, steps: [
    { q: "Abscisse du sommet de la parabole ?", f: [{ k: "a", l: "$\\alpha =$" }], ans: { a: al },
      hint: "$\\alpha = -\\dfrac{b}{2a}$.", sol: `$\\alpha = -\\dfrac{${b}}{${2 * a}} = ${al}$.`,
      check: (v) => eq(v.a, al) ? null : eq(v.a, -al) ? E("Erreur de signe : α = −b/(2a).", "som_alpha") : eq(v.a, 2 * al) ? E("On divise par 2a, pas seulement par a.", "som_alpha") : E("Faux. α = −b/(2a).", "som_alpha") },
    { q: "Valeur de $P$ au sommet ?", f: [{ k: "b", l: "$\\beta = P(\\alpha) =$" }], ans: { b: be },
      hint: "Remplace $x$ par $\\alpha$ dans $P(x)$.", sol: `$P(${al}) = ${T(a)}\\times${par(al)}^2 ${sg(b)}\\times${par(al)} ${sg(c)} = ${be}$.`,
      check: (v) => eq(v.b, be) ? null : E(`Faux. Calcule P(${al}) en mettant ${al} entre parenthèses.`, "som_beta") },
    { q: "Cette valeur est-elle un minimum ou un maximum de $P$ ?", f: [{ k: "t", l: "", opts: [["min", "Un minimum"], ["max", "Un maximum"]] }], ans: { t: typ },
      hint: "Regarde le signe de $a$ : la parabole est-elle tournée vers le haut ou vers le bas ?",
      sol: `$a = ${T(a)} ${a > 0 ? "> 0" : "< 0"}$ : $P$ admet un ${typ === "min" ? "minimum" : "maximum"} égal à $${be}$, atteint en $x = ${al}$.`,
      check: (v) => v.t === typ ? null : E(`a ${a > 0 ? "> 0" : "< 0"} : la parabole est tournée vers ${a > 0 ? "le haut, le sommet est un minimum" : "le bas, le sommet est un maximum"}.`, "som_type") },
  ] };
}

function absIneq(R) {
  const m = R.int(-5, 5), d = R.int(1, 6), [sym, inside, strict] = R.pick([["\\le", true, false], ["<", true, true], ["\\ge", false, false], [">", false, true]]);
  const o = strict ? "]" : "[", c = strict ? "[" : "]";
  const S = inside ? `${o}${m - d}\\,;\\,${m + d}${c}` : `]-\\infty\\,;\\,${m - d}${c} \\cup ${o}${m + d}\\,;\\,+\\infty[`;
  return { enonce: `Résoudre dans $\\mathbb R$ l'inéquation $|${lin(m)}| ${sym} ${d}$.`, steps: [
    { q: "L'ensemble des solutions est :", f: [{ k: "z", l: "", opts: [["in", "Un intervalle autour du centre"], ["out", "À l'extérieur, deux intervalles"]] }], ans: { z: inside ? "in" : "out" },
      hint: `$|${lin(m)}|$ est la distance entre $x$ et $${m}$. Les points à distance ${inside ? "au plus" : "au moins"} $${d}$ de $${m}$, c'est où ?`,
      sol: inside ? `Distance à $${m}$ inférieure à $${d}$ : un intervalle centré en $${m}$.` : `Distance à $${m}$ supérieure à $${d}$ : on est loin du centre, des deux côtés.`,
      check: (v) => v.z === (inside ? "in" : "out") ? null : E(inside ? "|X| ≤ d : X reste près de 0, entre −d et d. C'est un seul intervalle." : "|X| ≥ d : X est loin de 0, au-delà de d ou en deçà de −d.", "abs_ineq") },
    { q: "Donne les deux bornes.", f: [{ k: "x", l: "$x_1 =$" }, { k: "y", l: "$x_2 =$" }], ans: { x: m - d, y: m + d },
      hint: `Les bornes sont $${m} - ${d}$ et $${m} + ${d}$.`, sol: `$\\mathcal S = ${S}$${strict ? " (inégalité stricte : bornes exclues)" : " (bornes incluses)"}.`,
      check: (v) => same(v.x, v.y, m - d, m + d) ? null : same(v.x, v.y, -m - d, -m + d) ? E("Tu as lu le centre à l'envers : |x + 3| est la distance à −3.", "abs_lect") : E("Faux. Les bornes sont centre − d et centre + d.", "abs_calc") },
  ] };
}

function racine(R) {
  const b = R.pick([2, 3, 5, 6, 7]); let k1 = R.int(2, 6), k2; do k2 = R.int(2, 6); while (k2 === k1);
  const N = k1 * k1 * b, M = k2 * k2 * b;
  return { enonce: `Simplifier $\\sqrt{${N}}$, puis calculer $\\sqrt{${N}} + \\sqrt{${M}}$ sous la forme $c\\sqrt{${b}}$.`, steps: [
    { q: `Écris $\\sqrt{${N}}$ sous la forme $a\\sqrt{b}$, avec $b$ le plus petit possible.`, f: [{ k: "a", l: "$a =$" }, { k: "b", l: "$b =$" }], ans: { a: k1, b },
      hint: `Cherche le plus grand carré qui divise $${N}$ : $${N} = ${k1 * k1}\\times${b}$.`, sol: `$\\sqrt{${N}} = \\sqrt{${k1 * k1}\\times${b}} = ${k1}\\sqrt{${b}}$.`,
      check: (v) => eq(v.a, k1) && eq(v.b, b) ? null : eq(v.a * v.a * v.b, N) ? E(`C'est juste mais pas fini : ${P(v.b)} contient encore un carré.`, "rac_simpl") : E(`Faux. Décompose ${N} en (carré) × (reste).`, "rac_simpl") },
    { q: `Calcule $\\sqrt{${N}} + \\sqrt{${M}}$.`, f: [{ k: "c", l: "$=$", after: `$\\sqrt{${b}}$` }], ans: { c: k1 + k2 },
      hint: `Simplifie aussi $\\sqrt{${M}}$, puis additionne les coefficients devant $\\sqrt{${b}}$.`, sol: `$${k1}\\sqrt{${b}} + ${k2}\\sqrt{${b}} = ${k1 + k2}\\sqrt{${b}}$.`,
      check: (v) => eq(v.c, k1 + k2) ? null : near(v.c * Math.sqrt(b), Math.sqrt(N + M)) ? E("√a + √b n'est pas √(a + b).", "rac_somme") : E(`Faux. Simplifie √${M}, puis additionne.`, "rac_somme") },
  ] };
}

function seuil(R) {
  const u0 = R.pick([1, 2, 3, 5]), q = R.pick([2, 3]), S = R.pick([100, 500, 1000, 5000, 10000]);
  let n0 = 0; while (u0 * q ** n0 <= S) n0++;
  return { enonce: `Soit $(u_n)$ définie par $u_0 = ${u0}$ et $u_{n+1} = ${q}\\,u_n$. À partir de quel rang a-t-on $u_n > ${S}$ ?`, steps: [
    { q: "On a $u_n = u_0 \\times q^n$. Calcule $u_5$.", f: [{ k: "u", l: "$u_5 =$" }], ans: { u: u0 * q ** 5 },
      hint: `$u_5 = ${u0}\\times ${q}^5$.`, sol: `$u_n = ${u0}\\times${q}^n$, donc $u_5 = ${u0 * q ** 5}$.`,
      check: (v) => eq(v.u, u0 * q ** 5) ? null : eq(v.u, u0 * q ** 4) || eq(v.u, u0 * q ** 6) ? E("Décalage d'indice : depuis u₀, l'exposant de u₅ est 5.", "geo_terme") : E("Faux. uₙ = u₀·qⁿ.", "geo_terme") },
    { q: `Premier rang $n_0$ tel que $u_{n} > ${S}$ ?`, f: [{ k: "n", l: "$n_0 =$" }], ans: { n: n0 },
      hint: "La suite est croissante : calcule les termes un par un jusqu'à dépasser.", sol: `$u_{${n0 - 1}} = ${u0 * q ** (n0 - 1)} \\le ${S}$ et $u_{${n0}} = ${u0 * q ** n0} > ${S}$, donc $n_0 = ${n0}$.`,
      check: (v) => eq(v.n, n0) ? null : eq(v.n, n0 - 1) ? E(`u${n0 - 1} = ${u0 * q ** (n0 - 1)} ne dépasse pas encore ${S}.`, "seuil") : eq(v.n, n0 + 1) ? E(`u${n0} = ${u0 * q ** n0} dépasse déjà ${S} : c'est le rang d'avant.`, "seuil") : E("Faux. Cherche le premier n où uₙ dépasse.", "seuil") },
  ] };
}

function ensembles(R) {
  const a = R.int(-3, 4), b = a + R.int(4, 9), n = b - a + 1, letters = ["a", "b", "c", "d", "e"].slice(0, R.int(2, 4)), k = R.int(3, 6);
  return { enonce: `Soit $E = \\llbracket ${a}\\,;\\,${b} \\rrbracket$, $F = \\{${letters.join(",\\,")}\\}$ et $G$ un ensemble à $${k}$ éléments.`, steps: [
    { q: "Cardinal de $E$ ?", f: [{ k: "e", l: "$\\text{Card}(E) =$" }], ans: { e: n },
      hint: "$\\text{Card}\\,\\llbracket a\\,;\\,b \\rrbracket = b - a + 1$.", sol: `$${b} - ${par(a)} + 1 = ${n}$.`,
      check: (v) => eq(v.e, n) ? null : eq(v.e, n - 1) ? E("Tu as oublié une borne : on compte a ET b, donc b − a + 1.", "card_int") : E("Faux. b − a + 1.", "card_int") },
    { q: "Cardinal de $E \\times F$ ?", f: [{ k: "p", l: "$\\text{Card}(E \\times F) =$" }], ans: { p: n * letters.length },
      hint: "$\\text{Card}(E \\times F) = \\text{Card}(E)\\times\\text{Card}(F)$.", sol: `$${n}\\times${letters.length} = ${n * letters.length}$.`,
      check: (v) => eq(v.p, n * letters.length) ? null : eq(v.p, n + letters.length) ? E("Un couple associe un élément de E ET un de F : on multiplie, on n'additionne pas.", "prod_cart") : E("Faux. Card(E) × Card(F).", "prod_cart") },
    { q: "Combien $G$ a-t-il de parties (sous-ensembles), en comptant $\\varnothing$ et $G$ ?", f: [{ k: "g", l: "$\\text{Card}(\\mathcal P(G)) =$" }], ans: { g: 2 ** k },
      hint: "Chaque élément est dans la partie ou non : 2 choix par élément.", sol: `$2^{${k}} = ${2 ** k}$.`,
      check: (v) => eq(v.g, 2 ** k) ? null : eq(v.g, k * k) || eq(v.g, 2 * k) ? E(`C'est 2 puissance ${k} : 2 choix pour chacun des ${k} éléments.`, "parties") : eq(v.g, 2 ** k - 1) || eq(v.g, 2 ** k - 2) ? E("Tu as oublié l'ensemble vide ou G lui-même.", "parties") : E(`Faux. 2^${k}.`, "parties") },
  ] };
}

const MORG = [
  ["Ni A ni B ne se réalise.", "nn"], ["A et B ne se réalisent pas tous les deux.", "nu"], ["Au moins un des deux se réalise.", "u"], ["A et B se réalisent tous les deux.", "i"], ["Le contraire de « A ou B ».", "nn"], ["Le contraire de « A et B ».", "nu"],
];
const MORG_OPTS = [["u", "A ∪ B"], ["i", "A ∩ B"], ["nn", "Ā ∩ B̄"], ["nu", "Ā ∪ B̄"]];
function morgan(R) {
  const [x, y] = R.pick([["le client achète un téléphone", "le client achète une coque"], ["il pleut samedi", "il pleut dimanche"], ["Léa a la moyenne en maths", "Léa a la moyenne en éco"]]);
  let i = R.int(0, MORG.length - 1), j; do j = R.int(0, MORG.length - 1); while (MORG[j][1] === MORG[i][1]);
  const mk = ([t, rep]) => ({ q: `Traduis : « ${t} »`, f: [{ k: "r", l: "", opts: MORG_OPTS }], ans: { r: rep },
    hint: "« Ou » se traduit par $\\cup$, « et » par $\\cap$, « ne … pas » par la barre du contraire. Lois de Morgan : $\\overline{A \\cup B} = \\overline A \\cap \\overline B$.",
    sol: `$${{ u: "A \\cup B", i: "A \\cap B", nn: "\\overline{A \\cup B} = \\overline A \\cap \\overline B", nu: "\\overline{A \\cap B} = \\overline A \\cup \\overline B" }[rep]}$.`,
    check: (v) => v.r === rep ? null : E(rep === "nn" || rep === "nu" ? "Lois de Morgan : le contraire d'une union est l'intersection des contraires, et inversement." : "« Ou » c'est l'union, « et » c'est l'intersection.", "morgan") });
  return { enonce: `On note $A$ : « ${x} » et $B$ : « ${y} ».`, steps: [mk(MORG[i]), mk(MORG[j])] };
}

function des(R) {
  const s = R.int(3, 11), w = 6 - Math.abs(s - 7);
  const list = []; for (let a = 1; a <= 6; a++) { const b = s - a; if (b >= 1 && b <= 6) list.push(`(${a},${b})`); }
  return { enonce: `On lance deux dés équilibrés à 6 faces, un rouge et un bleu. On s'intéresse à l'événement $S$ : « la somme vaut $${s}$ ».`, sim: { kind: "des", s, p: w / 36 }, steps: [
    { q: "Combien d'issues équiprobables compte l'univers ?", f: [{ k: "o", l: "$\\text{Card}(\\Omega) =$" }], ans: { o: 36 },
      hint: "Une issue, c'est un couple (dé rouge, dé bleu).", sol: "$\\Omega = \\llbracket 1\\,;\\,6\\rrbracket^2$, donc $\\text{Card}(\\Omega) = 6\\times 6 = 36$.",
      check: (v) => eq(v.o, 36) ? null : eq(v.o, 11) || eq(v.o, 12) ? E("Les sommes ne sont pas équiprobables : les issues sont les 36 couples.", "equip_univers") : E("Faux. 6 résultats pour chaque dé.", "equip_univers") },
    { q: "Combien d'issues réalisent $S$ ?", f: [{ k: "f", l: "$\\text{Card}(S) =$" }], ans: { f: w },
      hint: "Liste les couples $(a, b)$ avec $a + b = " + s + "$.", sol: `$S = \\{${list.join(",\\,")}\\}$ : $${w}$ issues.`,
      check: (v) => eq(v.f, w) ? null : eq(v.f, Math.ceil(w / 2)) ? E("(1,2) et (2,1) sont deux issues différentes : les dés sont distincts.", "equip_cas") : E("Faux. Liste tous les couples.", "equip_cas") },
    { q: "Calcule $P(S)$. Fraction ou décimal.", f: [{ k: "p", l: "$P(S) =$" }], ans: { p: w / 36 },
      hint: "Équiprobabilité : $P(S) = \\dfrac{\\text{Card}(S)}{\\text{Card}(\\Omega)}$.", sol: `$P(S) = \\dfrac{${w}}{36} = ${frac(w, 36)}$.`,
      check: (v) => near(v.p, w / 36) ? null : near(v.p, 1 / 11) ? E("Les 11 sommes n'ont pas la même probabilité.", "equip_univers") : E("Faux. Card(S)/Card(Ω).", "equip_cas") },
  ] };
}

function aumoins(R) {
  const [ctx, p, ev] = R.pick([["On lance un dé équilibré", 1 / 6, "obtenir au moins un 6"], ["Chaque ampoule d'un lot est défectueuse avec probabilité 0,05, indépendamment des autres. On en teste", 0.05, "trouver au moins une ampoule défectueuse"], ["Un joueur réussit chaque tir avec probabilité 0,3, indépendamment. Il tire", 0.3, "réussir au moins un tir"]]);
  const n = R.pick([3, 4, 5, 8, 10]), q = 1 - p, P0 = q ** n, P1 = 1 - P0;
  const pT = p === 1 / 6 ? "\\frac16" : T(p), qT = p === 1 / 6 ? "\\frac56" : T(+q.toFixed(2));
  return { enonce: `${ctx} ${n} fois. Probabilité de ${ev} ?`, sim: { kind: "aumoins", p, n, P1 }, steps: [
    { q: "Probabilité qu'aucune épreuve ne réussisse ? Arrondi à $10^{-3}$ accepté.", f: [{ k: "a", l: "$P(\\text{aucun}) =$" }], ans: { a: +P0.toFixed(4) },
      hint: `Les épreuves sont indépendantes : on multiplie $${n}$ fois la probabilité d'échec $${qT}$.`, sol: `$P(\\text{aucun}) = \\left(${qT}\\right)^{${n}} \\approx ${T(+P0.toFixed(4))}$.`,
      check: (v) => near(v.a, P0) ? null : near(v.a, q * n) || near(v.a, 1 - p * n) ? E("Indépendance : on multiplie les probabilités, on ne les additionne pas.", "aumoins_contr") : near(v.a, 1 - p ** n) ? E(`« Aucun succès » : chaque épreuve échoue, probabilité ${P(q, 3)} à chaque fois.`, "aumoins_contr") : E(`Faux. (1 − p)^${n}.`, "aumoins_contr") },
    { q: `Probabilité de ${ev} ?`, f: [{ k: "b", l: "$P =$" }], ans: { b: +P1.toFixed(4) },
      hint: "« Au moins un » est le contraire de « aucun ».", sol: `$P = 1 - \\left(${qT}\\right)^{${n}} \\approx ${T(+P1.toFixed(4))}$.`,
      check: (v) => near(v.b, P1) ? null : near(v.b, n * p) ? E("n × p n'est pas une probabilité : passe par le contraire.", "aumoins_np") : near(v.b, p ** n) ? E("pⁿ, c'est « tous réussis », pas « au moins un ».", "aumoins_contr") : E("Faux. 1 − P(aucun).", "aumoins_contr") },
  ] };
}

export const TYPES = [
  { id: "deg2", ch: 2, nom: "Équation du second degré", gen: deg2 },
  { id: "signe2", ch: 2, nom: "Signe d'un trinôme", gen: signe2 },
  { id: "deg3", ch: 2, nom: "Degré 3 : racine évidente", gen: deg3 },
  { id: "dro", ch: 2, nom: "Équation d'une droite", gen: droite },
  { id: "som2", ch: 2, nom: "Sommet d'une parabole", gen: sommet },
  { id: "abs", ch: 3, nom: "Équation avec valeur absolue", gen: absval },
  { id: "conj", ch: 3, nom: "Quantité conjuguée", gen: conj },
  { id: "absi", ch: 3, nom: "Inéquation avec valeur absolue", gen: absIneq },
  { id: "rac", ch: 3, nom: "Simplifier des racines", gen: racine },
  { id: "ag", ch: 4, nom: "Suite arithmético-géométrique", gen: ag },
  { id: "geo", ch: 4, nom: "Suite et somme géométriques", gen: geoSomme },
  { id: "ari", ch: 4, nom: "Suite et somme arithmétiques", gen: ariSomme },
  { id: "som", ch: 4, nom: "Sommes usuelles et linéarité", gen: sommes },
  { id: "seu", ch: 4, nom: "Seuil d'une suite géométrique", gen: seuil },
  { id: "den", ch: 5, nom: "Choisir le bon dénombrement", gen: denombr },
  { id: "uni", ch: 5, nom: "Cardinal d'une union", gen: union },
  { id: "ens", ch: 5, nom: "Intervalles d'entiers, produit, parties", gen: ensembles },
  { id: "mor", ch: 5, nom: "Traduire avec des événements", gen: morgan },
  { id: "bay", ch: 6, nom: "Probabilités totales et Bayes", gen: bayes },
  { id: "urn", ch: 6, nom: "Tirages dans une urne", gen: urne },
  { id: "ind", ch: 6, nom: "Indépendance et conditionnement", gen: indep },
  { id: "des", ch: 6, nom: "Équiprobabilité : deux dés", gen: des },
  { id: "aum", ch: 6, nom: "« Au moins un » : passer par le contraire", gen: aumoins },
];
const TY = Object.fromEntries(TYPES.map((t) => [t.id, t]));

// =====================================================================
//  MOTEUR
// =====================================================================
let cur = null, cache = null;
const blank = (n) => ({ i: 0, tries: Array(n).fill(0), done: Array(n).fill(false), msg: Array(n).fill(""), hint: Array(n).fill(false), sol: Array(n).fill(false), vals: Array.from({ length: n }, () => ({})), errs: 0, counted: false });
function exo() {
  if (!cache || cache.key !== cur.tid + ":" + cur.seed) cache = { key: cur.tid + ":" + cur.seed, ex: TY[cur.tid].gen(mkR(cur.seed)) };
  return cache.ex;
}
const tStats = () => H.store.get("mx:t", {});
// Le mix : plus tu rates un type d'exo, plus il revient. Un type jamais fait passe devant.
function choisir(ch, force) {
  const cands = force ? [TY[force]] : TYPES.filter((t) => !ch || t.ch === +ch), S = tStats(), last = cur?.tid;
  const w = cands.map((t) => { const s = S[t.id]; let x = !s ? 3 : 1 + 2 * (s.s || 0); if (t.id === last && cands.length > 1) x *= 0.15; return x; });
  let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < w.length - 1) i++;
  return cands[i].id;
}
function nouveau(force) {
  const ch = H.store.get("mx:ch", "");
  const tid = choisir(ch, force); cur = { tid, seed: (Math.random() * 2 ** 31) | 0, st: null, sim: null };
  cur.st = blank(exo().steps.length); save();
}
const save = () => H.store.set("mx:cur", { tid: cur.tid, seed: cur.seed, st: cur.st });
function load() {
  if (cur) return; const c = H.store.get("mx:cur", null);
  if (c && TY[c.tid] && c.st) { cur = { ...c, sim: null }; if (cur.st.vals.length !== exo().steps.length) nouveau(); } else nouveau();
}
function finExo() {
  const st = cur.st; if (st.counted) return; st.counted = true;
  const S = tStats(), s = (S[cur.tid] ||= { n: 0, sf: 0, s: 0 });
  s.n++; if (!st.errs) { s.sf++; s.s = Math.max(0, (s.s || 0) - 1); } else s.s = Math.min(6, (s.s || 0) + Math.min(2, st.errs));
  H.store.set("mx:t", S);
  const j = H.store.get("mx:jour", {}); const d = H.today(); j[d] = (j[d] || 0) + 1; Object.keys(j).sort().slice(0, -60).forEach((k) => delete j[k]); H.store.set("mx:jour", j);
  H.actif();
}
function erreur(tag, msg) {
  const tg = H.store.get("mx:tags", {}); tg[tag] = { n: (tg[tag]?.n || 0) + 1, tid: cur.tid }; H.store.set("mx:tags", tg);
  const ty = TY[cur.tid];
  H.addErreur({ m: "maths", chap: `Ch. ${ty.ch} · ${CH[ty.ch]}`, erreur: `${TAGS[tag][0]}. ${msg}`, correction: TAGS[tag][1], src: `mx:${tag}` });
}
// garde ce qui est tapé dans une case, même si la page se redessine avant « Vérifier »
export function mxDraft(el) {
  const f = el.closest("[data-mx-step]"); if (!f || !el.name) return;
  load(); const k = +f.dataset.mxStep; if (cur.st.done[k]) return;
  cur.st.vals[k][el.name] = el.value; save();
}
export const mxJour = () => H.store.get("mx:jour", {})[H.today()] || 0;

export function mxSubmit(form) {
  load(); const k = +form.dataset.mxStep, ex = exo(), s = ex.steps[k], st = cur.st;
  if (st.done[k] || k !== st.i) return;
  const raw = {}, v = {}; let vide = false;
  for (const f of s.f) { const x = form.elements[f.k]?.value ?? ""; raw[f.k] = x; if (f.opts) { v[f.k] = x; if (!x) vide = true; } else { v[f.k] = parseNum(x); if (isNaN(v[f.k])) vide = true; } }
  st.vals[k] = raw;
  if (vide) { st.msg[k] = "Remplis chaque case : un entier, un décimal (0,25), une fraction (3/40) ou un pourcentage."; st.ko = false; save(); return; }
  const r = s.check(v);
  if (!r) { st.done[k] = true; st.msg[k] = ""; st.i = k + 1; if (st.i === ex.steps.length) finExo(); }
  else { st.tries[k]++; st.errs++; st.msg[k] = r[0]; erreur(r[1], r[0]); }
  save();
}
export function mxClick(el) {
  load(); const a = el.dataset.mx, st = cur.st, k = +el.dataset.k, ex = exo();
  if (a === "hint") st.hint[k] = true;
  else if (a === "sol") { st.sol[k] = true; st.done[k] = true; st.msg[k] = ""; st.vals[k] = Object.fromEntries(Object.entries(ex.steps[k].ans).map(([x, y]) => [x, typeof y === "number" ? P(y) : y])); st.i = k + 1; if (st.i === ex.steps.length) finExo(); }
  else if (a === "next") { nouveau(); return "top"; }
  else if (a === "ch") { H.store.set("mx:ch", el.dataset.v); nouveau(); return "top"; }
  else if (a === "type") { nouveau(el.dataset.v); return "top"; }
  else if (a === "sim") cur.sim = simuler(ex.sim);
  else if (a === "rz") { if (!confirm("Remettre à zéro les statistiques de la machine ?")) return; ["mx:t", "mx:tags"].forEach((x) => H.store.set(x, {})); }
  save();
}

// ---------- simulation (probas) ----------
function simuler(s) {
  const N = 10000;
  if (s.kind === "bayes") { let d = 0, da = 0; const list = []; for (let i = 0; i < N; i++) { const a = Math.random() < s.pA; if (Math.random() < (a ? s.dA : s.dB)) { d++; if (a) da++; list.push(a ? 0 : 1); } } return { N, d, da, list }; }
  if (s.kind === "des") { let k = 0; for (let i = 0; i < N; i++) if (1 + Math.floor(Math.random() * 6) + 1 + Math.floor(Math.random() * 6) === s.s) k++; return { N, rows: [[`Somme égale à ${s.s}`, k, 2, "p"]] }; }
  if (s.kind === "aumoins") { let k = 0; for (let i = 0; i < N; i++) { let ok = false; for (let j = 0; j < s.n; j++) if (Math.random() < s.p) ok = true; if (ok) k++; } return { N, rows: [["Au moins un succès", k, 1, "b"]] }; }
  let rr = 0, dif = 0;
  for (let i = 0; i < N; i++) { const n = s.r + s.b, c1 = Math.random() < s.r / n; const r2 = s.avec ? s.r : s.r - (c1 ? 1 : 0), n2 = s.avec ? n : n - 1, c2 = Math.random() < r2 / n2; if (c1 && c2) rr++; if (c1 !== c2) dif++; }
  return { N, rows: [["Deux rouges", rr, 0, "p"], ["Couleurs différentes", dif, 1, "d"]] };
}
function simHTML(ex) {
  if (!ex.sim) return ""; const s = cur.sim, st = cur.st;
  const mine = (k, f) => { const v = parseNum(st.vals[k]?.[f]); return isNaN(v) ? "pas encore répondu" : "ta réponse : " + pct(v); };
  let body = "";
  if (s && ex.sim.kind === "bayes") body = `<div class="mx-stats"><div><span>Pièces défectueuses</span><b>${s.d} / 10 000</b><em>${pct(s.d / s.N)} · ${mine(1, "p")}</em></div>
    <div><span>Parmi elles, venant de A</span><b>${pct(s.da / s.d)}</b><em>${mine(2, "x")}</em></div></div>
    <div class="mx-fig"><canvas id="mx-cv"></canvas></div><div class="mx-leg"><span><i style="background:var(--accent)"></i>défectueuse venant de A (${s.da})</span><span><i style="background:var(--eco)"></i>venant de B (${s.d - s.da})</span></div>`;
  else if (s && s.rows) body = `<div class="mx-stats">${s.rows.map(([l, k, st, f]) => `<div><span>${l}</span><b>${pct(k / s.N)}</b><em>${k} fois sur 10 000 · ${mine(st, f)}</em></div>`).join("")}</div>`;
  return `<div class="mx-sim"><button class="mx-btn alt" data-mx="sim">${s ? "Relancer la simulation" : "Simuler 10 000 fois"}</button><span>Compare ta réponse à ce qui se passe vraiment.</span>${body}</div>`;
}
export function mxAfter() {
  const cv = document.getElementById("mx-cv");
  if (cv && cur?.sim?.list) {
    const W = cv.clientWidth, Hh = cv.clientHeight, dpr = devicePixelRatio || 1; cv.width = W * dpr; cv.height = Hh * dpr;
    const c = cv.getContext("2d"); c.scale(dpr, dpr);
    const cs = getComputedStyle(document.documentElement), ca = cs.getPropertyValue("--accent").trim(), cb = cs.getPropertyValue("--eco").trim();
    const L = [...cur.sim.list].sort((a, b) => a - b), n = L.length, cell = Math.max(5, Math.floor(Math.sqrt((W * Hh) / Math.max(1, n)) * 0.92));
    const cols = Math.max(1, Math.floor((W - 12) / cell)), rows = Math.ceil(n / cols), ox = (W - cols * cell) / 2, oy = Math.max(6, (Hh - rows * cell) / 2);
    let i = 0; const paint = (u) => { for (; i < u; i++) { c.fillStyle = L[i] ? cb : ca; c.beginPath(); c.arc(ox + (i % cols) * cell + cell / 2, oy + Math.floor(i / cols) * cell + cell / 2, cell * 0.36, 0, 7); c.fill(); } };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || cur.sim.drawn) paint(n);
    else { cur.sim.drawn = true; const t0 = performance.now(); const f = (t) => { paint(Math.min(n, Math.floor(((t - t0) / 700) * n))); if (i < n) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  }
  const inp = document.querySelector(".mx-step.now input, .mx-step.now select");
  if (inp && matchMedia("(hover: hover)").matches) inp.focus({ preventScroll: true });
}

// ---------- affichage ----------
function stepHTML(s, k) {
  const st = cur.st, esc = H.esc, lock = k > st.i, ok = st.done[k], m = st.msg[k], bad = !!m && st.tries[k] > 0;
  const field = (f) => {
    const val = st.vals[k][f.k] ?? "", cls = ok ? "good" : bad ? "bad" : "", dis = ok || lock ? "disabled" : "";
    const inp = f.opts ? `<select name="${f.k}" class="${cls}" ${dis} aria-label="Réponse"><option value="">Choisir…</option>${f.opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`
      : `<input name="${f.k}" value="${esc(val)}" class="${cls}" ${dis} autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Réponse">`;
    return `<label class="mx-fl">${f.l ? `<span class="tex">${f.l}</span>` : ""}${inp}${f.after ? `<span class="tex">${f.after}</span>` : ""}</label>`;
  };
  return `<div class="mx-step ${lock ? "lock" : ""} ${ok ? "ok" : ""} ${k === st.i ? "now" : ""}">
    <div class="mx-q"><span class="mx-n">${ok ? "✓" : k + 1}</span><span class="tex">${s.q}</span></div>
    <form class="mx-f" data-mx-step="${k}" novalidate>${s.f.map(field).join("")}${ok || lock ? "" : `<button class="mx-btn">Vérifier</button>`}</form>
    ${m ? `<p class="mx-msg ko">${esc(m)}</p>` : ""}
    ${ok ? `<p class="mx-msg ok">${st.sol[k] ? "Correction affichée : ce type d'exo reviendra." : "Juste."}</p><div class="mx-sol tex">${s.sol}</div>` : ""}
    ${!ok && !lock ? `<div class="mx-links">${st.hint[k] ? "" : `<button class="mx-link" data-mx="hint" data-k="${k}">Un indice</button>`}${st.tries[k] >= 2 ? `<button class="mx-link" data-mx="sol" data-k="${k}">Voir la correction</button>` : ""}</div>` : ""}
    ${st.hint[k] && !ok ? `<div class="mx-hint tex">${s.hint}</div>` : ""}</div>`;
}
function verif(ex) {
  if (!ex.tableau) return ""; const { a, b, c, l, v0 } = ex.tableau; let u = c, rows = "";
  for (let n = 0; n <= 5; n++) { rows += `<tr><td>${n}</td><td>${u}</td><td>${v0 * a ** n + l}</td></tr>`; u = a * u + b; }
  return `<p class="mx-small">Vérification : les premiers termes par la récurrence et par la formule.</p><table class="mx-tab"><tr><th>n</th><th>récurrence</th><th>formule</th></tr>${rows}</table>`;
}
export function mxView() {
  load(); const ex = exo(), ty = TY[cur.tid], st = cur.st, esc = H.esc, ch = H.store.get("mx:ch", ""), S = tStats(), fini = st.i >= ex.steps.length;
  const tot = Object.values(S).reduce((a, s) => a + s.n, 0), sf = Object.values(S).reduce((a, s) => a + s.sf, 0);
  const chips = `<div class="chips wrap mx-chips">${[["", "Mix : tout"], ...Object.entries(CH).map(([k, v]) => [k, `Ch. ${k} · ${v}`])].map(([k, v]) => `<button class="chip ${String(ch) === k ? "on" : ""}" data-mx="ch" data-v="${k}">${v}</button>`).join("")}</div>`;
  const tg = Object.entries(H.store.get("mx:tags", {})).sort((a, b) => b[1].n - a[1].n).slice(0, 6), mx = tg.length ? tg[0][1].n : 1;
  const faibles = tg.length ? H.title("Tes erreurs les plus fréquentes") + `<div class="card mx-weak">${tg.map(([t, o]) => `<div class="mx-w"><div><b>${esc(TAGS[t]?.[0] || t)}</b><small>${esc(TAGS[t]?.[1] || "")}</small><div class="mx-bar"><i style="width:${(o.n / mx) * 100}%"></i></div></div><span>${o.n}×</span>${TY[o.tid] ? `<button class="mx-btn alt" data-mx="type" data-v="${o.tid}">Refaire</button>` : ""}</div>`).join("")}
    <button class="mx-link" data-mx="rz">Remettre les statistiques à zéro</button></div>` : "";
  return `${chips}<p class="lead">Des exos sans fin : les nombres changent à chaque fois et la correction est calculée, donc juste. Chaque étape est vérifiée et chaque erreur va dans ton carnet. ${ch ? "" : "Le mix ressert en priorité ce que tu rates."}</p>
    <div class="mx-top"><span>Aujourd'hui : <b>${mxJour()}</b> exo${mxJour() > 1 ? "s" : ""}</span><span>${sf}/${tot} sans faute au total</span></div>
    <div class="q mx-card" style="--c:var(--maths)">
      <div class="meta"><span class="pill">Ch. ${ty.ch} · ${CH[ty.ch]}</span><span>${esc(ty.nom)}</span></div>
      <div class="mx-en tex">${ex.enonce}</div>
      ${ex.steps.map(stepHTML).join("")}
      ${simHTML(ex)}
      ${fini ? `<div class="mx-done"><b>${st.errs ? `Fini, avec ${st.errs} erreur${st.errs > 1 ? "s" : ""}.` : "Sans faute."}</b>${verif(ex)}<button class="mx-btn" data-mx="next">Exo suivant</button></div>`
        : `<div class="mx-skip"><button class="mx-link" data-mx="next">Passer cet exo</button></div>`}
    </div>${faibles}`;
}
