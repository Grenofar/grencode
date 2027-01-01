// Markdown → HTML. Tout est échappé d'abord : le texte du modèle ne peut pas injecter de balise.
export const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MOTS = new Set('and as async await break case catch class const continue def default del do elif else enum except export extends false False finally fn for from function if impl import in interface is lambda let loop match mod mut new None not null nonlocal or pass pub raise return self Self static struct super switch this throw trait true True try type typeof undefined use var void where while with yield then fi done esac echo local select insert update delete create table'.split(' '));
const DIESE = new Set(['python', 'py', 'bash', 'sh', 'shell', 'yaml', 'yml', 'toml', 'ruby', 'dockerfile', 'env', 'ini', '']);

export function colorer(code, lang = '') {
  lang = lang.toLowerCase();
  if (code.length > 40000 || ['text', 'txt', 'md', 'markdown'].includes(lang)) return esc(code);
  const com = DIESE.has(lang) ? '#[^\\n]*' : '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)|<!--[\\s\\S]*?(?:-->|$)';
  const re = new RegExp(`(${com})|("""[\\s\\S]*?(?:"""|$)|"(?:\\\\.|[^"\\\\\\n])*"?|'(?:\\\\.|[^'\\\\\\n])*'?|\`(?:\\\\.|[^\`\\\\])*\`?)|(\\b\\d[\\w.]*\\b)|([A-Za-z_$][\\w$]*)(?=(\\s*\\()?)`, 'g');
  let r = '', i = 0, m;
  while ((m = re.exec(code))) {
    r += esc(code.slice(i, m.index));
    const c = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : MOTS.has(m[4]) ? 'k' : m[5] ? 'f' : '';
    r += c ? `<i class="${c}">${esc(m[0])}</i>` : esc(m[0]);
    i = re.lastIndex;
    if (!m[0]) re.lastIndex++;
  }
  return r + esc(code.slice(i));
}

function ligne(s) {
  const codes = [];
  s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, _b, c) => `\u0000${codes.push(c.trim()) - 1}\u0000`);
  s = esc(s)
    .replace(/!\[([^\]]*)\]\([^)\s]+(?:\s+&quot;.*?&quot;)?\)/g, '<em>image : $1</em>')
    .replace(/!?\[([^\]]+)\]\((https?:\/\/[^\s)]+)(?:\s+&quot;.*?&quot;)?\)/g, '<a href="$2">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, '$1<a href="$2">$2</a>')
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, '$1<em>$2</em>')
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${esc(codes[n])}</code>`);
}

const PUCE = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
const cellules = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));

function liste(L) {
  const base = L[0].match(PUCE), retrait = base[1].length, num = /\d/.test(base[2]);
  let r = num ? `<ol start="${parseInt(base[2])}">` : '<ul>', cur = null, sous = [];
  const poser = () => {
    if (cur === null) return;
    const t = cur.match(/^\[([ xX])\]\s+(.*)$/s);
    r += `<li${t ? ' class="tache"' : ''}>${t ? `<input type="checkbox" disabled${t[1] === ' ' ? '' : ' checked'}> ${ligne(t[2])}` : ligne(cur)}${sous.length ? md(sous.join('\n')) : ''}</li>`;
    sous = [];
  };
  for (const l of L) {
    const m = l.match(PUCE);
    if (m && m[1].length <= retrait + 1) { poser(); cur = m[3]; }
    else if (sous.length || m || /^\s*```/.test(l)) sous.push(l.slice(Math.min(l.match(/^\s*/)[0].length, retrait + 2)));
    else cur += '\n' + l.trim();
  }
  poser();
  return r + (num ? '</ol>' : '</ul>');
}

export function md(src) {
  const L = src.replace(/\r/g, '').split('\n');
  let r = '', i = 0;
  while (i < L.length) {
    const l = L[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = l.match(/^\s*(`{3,}|~{3,})\s*([\w+#.-]*)/))) {
      const c = []; i++;
      while (i < L.length && !L[i].trim().startsWith(m[1])) c.push(L[i++]);
      i++;
      r += `<figure class="code"><figcaption><span>${esc(m[2] || 'texte')}</span><button type="button" data-copier>Copier</button></figcaption><pre><code>${colorer(c.join('\n'), m[2])}</code></pre></figure>`;
    } else if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) {
      const n = Math.min(m[1].length + 1, 5); r += `<h${n}>${ligne(m[2])}</h${n}>`; i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { r += '<hr>'; i++; }
    else if (/^\s*>/.test(l)) {
      const c = []; while (i < L.length && /^\s*>/.test(L[i])) c.push(L[i++].replace(/^\s*>\s?/, ''));
      r += `<blockquote>${md(c.join('\n'))}</blockquote>`;
    } else if (l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[i + 1] || '')) {
      const t = cellules(l); i += 2; let c = '';
      while (i < L.length && L[i].includes('|')) c += `<tr>${cellules(L[i++]).map(x => `<td>${ligne(x)}</td>`).join('')}</tr>`;
      r += `<div class="tableau"><table><thead><tr>${t.map(x => `<th>${ligne(x)}</th>`).join('')}</tr></thead><tbody>${c}</tbody></table></div>`;
    } else if (PUCE.test(l)) {
      const c = [], tete = l.match(PUCE), autre = x => { const m = x.match(PUCE); return c.length && m && m[1].length <= tete[1].length && /\d/.test(m[2]) !== /\d/.test(tete[2]); };
      while (i < L.length && !autre(L[i]) && (PUCE.test(L[i]) || /^\s{2,}\S/.test(L[i]) || (!L[i].trim() && (PUCE.test(L[i + 1] || '') || /^\s{2,}\S/.test(L[i + 1] || ''))))) { if (L[i].trim()) c.push(L[i]); i++; }
      r += liste(c);
    } else {
      const c = [];
      while (i < L.length && L[i].trim() && !/^\s*(`{3,}|~{3,}|>|#{1,6}\s)/.test(L[i]) && !(c.length && PUCE.test(L[i])) && !(c.length && /^\s*\|/.test(L[i]))) c.push(L[i++]);
      if (!c.length) c.push(L[i++]);
      r += `<p>${ligne(c.join('\n')).replace(/\n/g, '<br>')}</p>`;
    }
  }
  return r;
}
