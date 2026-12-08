import { EN_PATTERNS } from './enPatterns';
import { SW_PATTERNS } from './swPatterns';
import { type UiLanguage, getUiLanguage, subscribeUiLanguage, translate } from './uiLanguage';

/** Translates rendered French UI text to English in place, remembering originals so switching back restores French. */
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const originals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Record<string, string>>();
const SKIP = 'script,style,textarea,input,[contenteditable="true"],[data-no-translate],.ProseMirror';

const SW_MONTHS: Record<string, string> = { January:'Januari', February:'Februari', March:'Machi', April:'Aprili', May:'Mei', June:'Juni', July:'Julai', August:'Agosti', September:'Septemba', October:'Oktoba', November:'Novemba', December:'Desemba', Jan:'Jan', Feb:'Feb', Apr:'Apr', Jul:'Jul', Sep:'Sep', Oct:'Okt', Nov:'Nov', Dec:'Des' };
const MONTHS: [RegExp, string][] = [
  ['janvier','January'],['février','February'],['mars','March'],['avril','April'],['mai','May'],['juin','June'],['juillet','July'],['août','August'],['septembre','September'],['octobre','October'],['novembre','November'],['décembre','December'],
  ['janv\\.','Jan'],['févr\\.','Feb'],['avr\\.','Apr'],['juil\\.','Jul'],['sept\\.','Sep'],['oct\\.','Oct'],['nov\\.','Nov'],['déc\\.','Dec'],
].map(([f, e]) => [new RegExp(`(^|[\\s\\d])${f}(?=$|[\\s,.\\d])`, 'giu'), e] as [RegExp, string]);
// Leading UI verbs/labels followed by user data, e.g. "Modifier <name>".
const PREFIXES: Record<'en' | 'sw', [RegExp, string][]> = {
  en: [[/^Modifier (.+)$/u, 'Edit $1'], [/^Supprimer (.+)$/u, 'Delete $1'], [/^Facture (\S+)$/u, 'Invoice $1'], [/^Créée le$/u, 'Created on']],
  sw: [[/^Modifier (.+)$/u, 'Hariri $1'], [/^Supprimer (.+)$/u, 'Futa $1'], [/^Facture (\S+)$/u, 'Ankara $1'], [/^Créée le$/u, 'Imeundwa tarehe']],
};

const esc = (t: string) => t.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
const compile = (src: Record<string, string>) => Object.entries(src)
  .filter(([fr]) => fr.replace(/\{\}/g, '').trim().length > 3)
  .map(([fr, en]) => [new RegExp(`^${fr.split('{}').map(esc).join('(.+?)')}$`, 'u'), en] as const);
const PATTERNS = { en: compile(EN_PATTERNS), sw: compile(SW_PATTERNS) };
function byPattern(core: string, lang: 'en' | 'sw') {
  for (const [re, en] of PATTERNS[lang]) {
    const m = core.match(re);
    if (m) { let i = 1; return en.replace(/\{\}/g, () => m[i++] ?? ''); }
  }
  return core;
}

function swap(src: string, lang: UiLanguage) {
  if (lang === 'fr') return src;
  const core = src.trim();
  if (!core) return src;
  let tr = translate(core, lang);
  if (tr === core) tr = byPattern(core, lang);
  if (tr === core) for (const [re, rep] of PREFIXES[lang]) if (re.test(core)) { tr = core.replace(re, rep); break; }
  if (tr === core) for (const [re, en] of MONTHS) tr = tr.replace(re, (_m, pre) => `${pre}${lang === 'sw' ? SW_MONTHS[en] ?? en : en}`);
  return tr === core ? src : src.replace(core, tr);
}

function handleText(node: Text, lang: UiLanguage) {
  if (node.parentElement?.closest(SKIP)) return;
  const current = node.data;
  let orig = originals.get(node);
  const expected = orig === undefined ? undefined : swap(orig, getUiLanguage());
  if (orig === undefined || (current !== orig && current !== expected)) { orig = current; originals.set(node, orig); }
  const next = swap(orig, lang);
  if (next !== current) node.data = next;
}

function handleEl(el: Element, lang: UiLanguage) {
  if (el.closest('[data-no-translate]')) return;
  let store = attrOriginals.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    if (!store) { store = {}; attrOriginals.set(el, store); }
    if (store[a] === undefined || (v !== store[a] && v !== swap(store[a], getUiLanguage()))) store[a] = v;
    const next = swap(store[a], lang);
    if (next !== v) el.setAttribute(a, next);
  }
}

function walk(root: Node, lang: UiLanguage) {
  if (root.nodeType === Node.TEXT_NODE) return handleText(root as Text, lang);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  handleEl(root as Element, lang);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n = w.nextNode();
  while (n) { n.nodeType === Node.TEXT_NODE ? handleText(n as Text, lang) : handleEl(n as Element, lang); n = w.nextNode(); }
}

export function startDomTranslator() {
  if (typeof document === 'undefined') return;
  let applying = false;
  const run = (nodes: Node[]) => {
    const lang = getUiLanguage();
    applying = true;
    try { nodes.forEach(n => walk(n, lang)); } finally { applying = false; }
  };
  const obs = new MutationObserver(muts => {
    if (applying) return;
    const nodes: Node[] = [];
    for (const m of muts) {
      if (m.type === 'childList') m.addedNodes.forEach(n => nodes.push(n));
      else if (m.target) nodes.push(m.target);
    }
    run(nodes);
    obs.takeRecords();
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  document.documentElement.lang = getUiLanguage();
  run([document.body]);
  subscribeUiLanguage(() => { run([document.body]); obs.takeRecords(); });
}
