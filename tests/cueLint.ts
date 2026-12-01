/**
 * Reading a component for the shared-cue lints of tests/themes.test.ts (UI
 * port U9b): its controls (the elements a keyboard reaches) and its style
 * rules, flattened out of `@media`, `@container` and `@supports`. Plain text
 * work on the `.svelte` source; nothing here renders.
 */

export interface Rule {
  /** The selector list, split on top-level commas. */
  selectors: string[];
  /** Declarations by property, whitespace collapsed. */
  decls: Record<string, string>;
  /** The at-rule the rule sits in, or ''. */
  media: string;
}

export interface Control {
  tag: string;
  /** Every class the element may carry: static, `class:` directives, string literals in a class expression. */
  classes: Set<string>;
  /** Class prefixes of a template class (`kind-{w.kind}` gives `kind-`). */
  prefixes: string[];
  /** The element has a `disabled` attribute. */
  disabled: boolean;
  /** The input type, if any. */
  type?: string;
  attrs: string;
}

const NATIVE = new Set(['button', 'select', 'input', 'textarea', 'summary', 'a']);

/** Every start tag of a template, with `{...}` expressions kept whole. */
export function startTags(template: string): { tag: string; attrs: string }[] {
  const out: { tag: string; attrs: string }[] = [];
  let i = 0;
  while ((i = template.indexOf('<', i)) >= 0) {
    const m = /^<([a-zA-Z][\w.:-]*)/.exec(template.slice(i, i + 64));
    if (!m) {
      i++;
      continue;
    }
    let j = i + m[0].length;
    let depth = 0;
    let quote = '';
    for (; j < template.length; j++) {
      const ch = template[j];
      if (quote) {
        if (ch === quote) quote = '';
        continue;
      }
      if (depth === 0 && (ch === '"' || ch === "'")) quote = ch;
      else if (ch === '{') depth++;
      else if (ch === '}') depth--;
      else if (ch === '>' && depth === 0) break;
    }
    out.push({ tag: m[1], attrs: template.slice(i + m[0].length, j) });
    i = j + 1;
  }
  return out;
}

function classesOf(attrs: string): { classes: Set<string>; prefixes: string[] } {
  const classes = new Set<string>();
  const prefixes: string[] = [];
  const attr = /\bclass=(?:"([^"]*)"|\{([^}]*)\})/.exec(attrs);
  if (attr) {
    const text = attr[1] ?? '';
    for (const token of text.replace(/\{[^}]*\}/g, ' {} ').split(/\s+/)) {
      if (/^[\w-]+$/.test(token)) classes.add(token);
    }
    for (const m of text.matchAll(/([\w-]+-)\{/g)) prefixes.push(m[1]);
    const expr = [...(attr[2] ?? '').matchAll(/['"`]([\w -]+)['"`]/g), ...[...text.matchAll(/\{([^}]*)\}/g)].flatMap((e) => [...e[1].matchAll(/['"`]([\w -]+)['"`]/g)])];
    for (const m of expr) for (const c of m[1].split(/\s+/)) if (c) classes.add(c);
  }
  for (const m of attrs.matchAll(/\bclass:([\w-]+)/g)) classes.add(m[1]);
  return { classes, prefixes };
}

/** The template with the script and style blocks blanked. */
export function templateOf(source: string): string {
  return source.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
}

/** The controls of a component's own template: native controls and any element with a tab stop. */
export function controlsOf(source: string): Control[] {
  const out: Control[] = [];
  for (const { tag, attrs } of startTags(templateOf(source))) {
    const native = NATIVE.has(tag);
    if (!native && !/\btabindex=/.test(attrs)) continue;
    if (tag === 'a' && !/\bhref\b/.test(attrs)) continue;
    if (!native && /\btabindex=["{]?\s*-1\s*["}]/.test(attrs)) continue;
    const type = /\btype="([^"]+)"/.exec(attrs)?.[1];
    if (tag === 'input' && type === 'hidden') continue;
    // The `hidden` attribute: not drawn, not in the tab order (a file input a button opens).
    if (/(^|\s)hidden(\s|$)/.test(attrs)) continue;
    out.push({ tag, ...classesOf(attrs), disabled: /(^|\s)disabled(\s|=|$)/.test(attrs), type, attrs });
  }
  return out;
}

/** The rules of the component's style block. */
export function rulesOf(source: string): Rule[] {
  const css = (source.match(/<style[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: Rule[] = [];
  const scan = (text: string, media: string) => {
    let pos = 0;
    while (pos < text.length) {
      const open = text.indexOf('{', pos);
      if (open < 0) break;
      const head = text.slice(pos, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      const inner = text.slice(open + 1, j - 1);
      if (head.startsWith('@')) {
        if (/^@(media|container|supports)/.test(head)) scan(inner, head);
      } else {
        const decls: Record<string, string> = {};
        for (const d of inner.split(';')) {
          const at = d.indexOf(':');
          if (at > 0) decls[d.slice(0, at).trim()] = d.slice(at + 1).trim().replace(/\s+/g, ' ');
        }
        rules.push({ selectors: splitTop(head.replace(/\s+/g, ' '), ','), decls, media });
      }
      pos = j;
    }
  };
  scan(css, '');
  return rules;
}

/** Split on a separator outside parentheses and brackets. */
function splitTop(text: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === sep && depth === 0) {
      out.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
}

/** The compound selectors of one selector, in order (combinators dropped). */
export function compounds(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of selector) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (depth === 0 && /[\s>+~]/.test(ch)) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Whether a compound selector (pseudo-classes and attribute tests aside) may select the control. */
export function selects(compound: string, control: Control): boolean {
  const bare = compound.replace(/:not\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '');
  const tag = /^([a-zA-Z][\w-]*)/.exec(bare)?.[1];
  if (tag && tag !== control.tag) return false;
  const classes = [...bare.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  if (!tag && classes.length === 0) return false;
  return classes.every((c) => control.classes.has(c) || control.prefixes.some((p) => c.startsWith(p)));
}

/** The compound of a selector that carries a pseudo-class, if any. */
export function compoundWith(selector: string, pseudo: string): { compound: string; last: boolean } | undefined {
  const parts = compounds(selector);
  const at = parts.findIndex((p) => p.replace(/:not\([^)]*\)/g, '').includes(pseudo));
  return at < 0 ? undefined : { compound: parts[at], last: at === parts.length - 1 };
}
