import { getUiLanguage, subscribeUiLanguage, translate } from './uiLanguage';

/** Translates rendered French UI text to English in place, remembering originals so switching back restores French. */
const ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const originals = new WeakMap<Text, string>();
const attrOriginals = new WeakMap<Element, Record<string, string>>();
const SKIP = 'script,style,textarea,input,[contenteditable="true"],[data-no-translate],.ProseMirror';

function swap(src: string, lang: 'fr' | 'en') {
  if (lang === 'fr') return src;
  const core = src.trim();
  if (!core) return src;
  const tr = translate(core, 'en');
  return tr === core ? src : src.replace(core, tr);
}

function handleText(node: Text, lang: 'fr' | 'en') {
  if (node.parentElement?.closest(SKIP)) return;
  const current = node.data;
  let orig = originals.get(node);
  const expected = orig === undefined ? undefined : swap(orig, 'en');
  if (orig === undefined || (current !== orig && current !== expected)) { orig = current; originals.set(node, orig); }
  const next = swap(orig, lang);
  if (next !== current) node.data = next;
}

function handleEl(el: Element, lang: 'fr' | 'en') {
  if (el.closest('[data-no-translate]')) return;
  let store = attrOriginals.get(el);
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    if (!store) { store = {}; attrOriginals.set(el, store); }
    if (store[a] === undefined || (v !== store[a] && v !== swap(store[a], 'en'))) store[a] = v;
    const next = swap(store[a], lang);
    if (next !== v) el.setAttribute(a, next);
  }
}

function walk(root: Node, lang: 'fr' | 'en') {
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
