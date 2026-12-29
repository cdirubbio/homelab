{
  const $ = id => document.getElementById(id);
  const out = $('out'), input = $('cmd'), screen = document.querySelector('main');
  const isFile = n => Array.isArray(n); // a real file to download
  const isRemote = n => n instanceof URL; // text fetched when it's read
  const isDir = n => typeof n === 'object' && !isFile(n) && !isRemote(n);
  let cwd = [], prev = [], past = [], at = 0;

  // --- paths ---
  const show = p => ['~', ...p].join('/');
  const resolve = (s = '~') => {
    const abs = /^[~/]/.test(s), p = abs ? [] : [...cwd];
    for (const part of s.replace(/^~/, '').split('/')) {
      if (part === '..') p.pop();
      else if (part && part !== '.') p.push(part);
    }
    return p;
  };
  const node = p => p.reduce((n, k) => (isDir(n) && Object.hasOwn(n, k) ? n[k] : undefined), FILES);
  const names = (dir, all) => Object.keys(dir).filter(k => all || k[0] !== '.').sort();
  const lookup = (s, cmd) => {
    const p = resolve(s), n = node(p);
    if (n === undefined || (s.endsWith('/') && !isDir(n))) return fail(`${cmd}: ${s}: No such file or directory`);
    return { p, n };
  };
  const glob = word => {
    if (!word.includes('*')) return [word];
    const cut = word.lastIndexOf('/') + 1, base = word.slice(0, cut), pat = word.slice(cut);
    const dir = node(resolve(base || '.'));
    if (!isDir(dir)) return [word];
    const re = new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    const hits = names(dir, pat[0] === '.').filter(k => re.test(k));
    return hits.length ? hits.map(k => base + k) : [word];
  };

  // --- output ---
  const el = (tag, cls, ...kids) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids);
    return e;
  };
  const print = (...kids) => out.append(el('div', 'out', ...kids));
  const fail = msg => { out.append(el('div', 'out err', msg)); return false; };
  const link = (text, href) => {
    const a = el('a', '', text);
    a.href = href; a.target = '_blank'; a.rel = 'noopener';
    return a;
  };
  const rich = line => {
    const parts = [];
    let last = 0;
    for (const m of line.matchAll(/\[([^\]]+)\]\((https:[^)]+)\)|https:\/\/\S+/g)) {
      parts.push(line.slice(last, m.index), link(m[1] || m[0].replace('https://', ''), m[2] || m[0]));
      last = m.index + m[0].length;
    }
    return [...parts, line.slice(last)];
  };
  const printFile = text => print(...text.trim().split('\n').flatMap(l =>
    l.startsWith('# ') ? [el('span', 'h', l.slice(2)), '\n'] : [...rich(l), '\n']));
  const download = ([path], name) => {
    const a = link('download it here', path);
    a.download = 'christian-dirubbio-' + name;
    print(`Downloading ${name}. If nothing happens, `, a, '.');
    a.click();
  };
  // Fills its place in the output once loaded, so later commands don't wait for it
  const printRemote = async (url, name) => {
    const box = el('div', 'out dim', `Loading ${name}...`), top = out.lastElementChild;
    out.append(box);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(res.status);
      const text = await res.text();
      const last = box === out.lastElementChild;
      box.className = 'out';
      box.replaceChildren(...text.trimEnd().split('\n').map(l => el('span', /^\s*#/.test(l) ? 'dim' : '', l + '\n')));
      if (last && box.isConnected) top.scrollIntoView();
    } catch {
      box.className = 'out err';
      box.replaceChildren(`cat: ${name}: couldn't load it. `, link('Open it on GitHub', url.href), '.');
    }
  };
  const quote = s => (/[\s'"]/.test(s) ? `"${s}"` : s);
  // A name you can click: directories open and list, files print
  const entry = (p, label) => {
    const n = node(p), dir = isDir(n), b = el('button', dir ? 'd' : isFile(n) ? 'dl' : '', label + (dir ? '/' : ''));
    b.type = 'button';
    b.dataset.run = dir ? `cd ${quote(show(p))} && ls` : `cat ${quote(show(p))}`;
    return b;
  };

  // --- commands: return false on failure so && stops ---
  const flags = args => [args.filter(a => /^-\w/.test(a)).join(''), args.filter(a => !/^-\w/.test(a))];
  const READONLY = name => args => fail(`${name}: ${args.at(-1) || '~'}: Read-only file system`);
  const HELP = [
    ['ls [dir]', 'list files (-a shows hidden ones)'],
    ['cd [dir]', 'change directory'],
    ['cat file', 'read a file, or download a PDF'],
    ['tree', 'show everything at once'],
    ['grep word', 'search the files below here'],
    ['traceroute', 'how your request got here'],
    ['clear', 'clear the screen'],
  ];
  const CMDS = {
    help() {
      print(...HELP.flatMap(([c, d]) => [el('span', 'path', c.padEnd(12)), d + '\n']),
        el('span', 'dim', '\nTab completes, ↑ recalls. You can also click any file or directory name.'));
    },
    ls(args) {
      const [f, dirs] = flags(args);
      let ok = true;
      for (const d of dirs.length ? dirs : ['.']) {
        const hit = lookup(d, 'ls');
        if (!hit) { ok = false; continue; }
        if (dirs.length > 1 && isDir(hit.n)) out.append(el('div', 'dim', d + ':'));
        const items = isDir(hit.n) ? names(hit.n, f.includes('a')).map(k => entry([...hit.p, k], k)) : [entry(hit.p, d)];
        out.append(el('div', f.includes('l') ? 'out' : 'out names', ...items.flatMap(b => (f.includes('l') ? [b, '\n'] : [b]))));
      }
      return ok;
    },
    cd([d = '~']) {
      if (d === '-') { [cwd, prev] = [prev, cwd]; return; }
      const hit = lookup(d, 'cd');
      if (!hit) return false;
      if (!isDir(hit.n)) return fail(`cd: ${d}: Not a directory. Try: cat ${d}`);
      prev = cwd; cwd = hit.p;
    },
    cat(args) {
      if (!args.length) return fail('cat: which file? Try: cat about.md');
      let ok = true;
      for (const a of args) {
        const hit = lookup(a, 'cat');
        if (!hit) ok = false;
        else if (isDir(hit.n)) ok = fail(`cat: ${a}: Is a directory. Try: ls ${a}`);
        else if (isFile(hit.n)) download(hit.n, hit.p.at(-1));
        else if (isRemote(hit.n)) printRemote(hit.n, a);
        else printFile(hit.n);
      }
      return ok;
    },
    tree([d = '.']) {
      const hit = lookup(d, 'tree');
      if (!hit) return false;
      if (!isDir(hit.n)) return fail(`tree: ${d}: Not a directory`);
      const rows = [el('span', 'd', d), '\n'];
      const walk = (dir, p, pad) => names(dir).forEach((k, i, all) => {
        const end = i === all.length - 1;
        rows.push(el('span', 'dim', pad + (end ? '└── ' : '├── ')), entry([...p, k], k), '\n');
        if (isDir(dir[k])) walk(dir[k], [...p, k], pad + (end ? '    ' : '│   '));
      });
      walk(hit.n, hit.p, '');
      print(...rows);
    },
    grep(args) {
      const [, [word, ...where]] = flags(args);
      if (!word) return fail('grep: what for? Try: grep eBPF');
      const rows = [];
      const walk = (n, p) => {
        if (isDir(n)) return names(n).forEach(k => walk(n[k], [...p, k]));
        if (isFile(n) || isRemote(n)) return;
        for (const l of n.trim().split('\n')) {
          const text = l.replace(/^# /, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
          if (text.toLowerCase().includes(word.toLowerCase())) rows.push(entry(p, show(p)), ': ' + text + '\n');
        }
      };
      for (const w of where.length ? where : ['.']) {
        const hit = lookup(w, 'grep');
        if (hit) walk(hit.n, hit.p);
      }
      if (!rows.length) return fail(`grep: nothing matches "${word}"`);
      print(...rows);
    },
    pwd() { print(show(cwd).replace('~', '/home/visitor')); },
    traceroute() { printFile(FILES.homelab['route.txt']); },
    clear() { out.replaceChildren(); },
    history() { print(past.map((c, i) => `${String(i + 1).padStart(3)}  ${c}\n`).join('')); },
    whoami() { print('visitor'); },
    echo(args) { print(args.join(' ')); },
    date() { print(new Date().toString()); },
    exit() { print('There is no way out, but you can close the tab.'); },
    sudo() { return fail('visitor is not in the sudoers file. This incident will be reported.'); },
    vim() { return fail('vim: this file system is read-only. Try: cat'); },
    rm: READONLY('rm'), touch: READONLY('touch'), mkdir: READONLY('mkdir'), mv: READONLY('mv'),
  };
  const ALIAS = { ll: 'ls', less: 'cat', more: 'cat', open: 'cat', vi: 'vim', nano: 'vim', emacs: 'vim', logout: 'exit', '?': 'help', man: 'help' };

  // --- shell ---
  const scroll = () => { screen.scrollTop = screen.scrollHeight; };
  const refresh = () => {
    $('cwd').textContent = show(cwd);
    $('where').textContent = show(cwd);
  };
  const run = line => {
    line = line.trim();
    const top = el('div', '', el('span', 'p', 'visitor '), el('span', 'path', show(cwd)), el('span', 'p', ' $ '), line);
    out.append(top);
    if (line) past.push(line);
    at = past.length;
    const words = line.match(/&&|\|\||[;|<>]|"[^"]*"|'[^']*'|[^\s;|<>&]+|&/g) || [];
    if (words.some(w => w === '>' || w === '<')) fail('shell: Read-only file system');
    else if (words.some(w => /^(\|\|?|&)$/.test(w))) fail('shell: this is a small shell; only ; and && work here');
    else {
      let ok = true, job = [];
      const flush = () => {
        const [name, ...args] = job;
        job = [];
        if (!name) return;
        const key = Object.hasOwn(ALIAS, name) ? ALIAS[name] : name;
        ok = Object.hasOwn(CMDS, key) ? CMDS[key](args) !== false : fail(`${name}: command not found. Try: help`);
      };
      for (const w of words) {
        if (w === ';') { if (ok || job.length) flush(); ok = true; }
        else if (w === '&&') { flush(); if (!ok) break; }
        else job.push(...(/^["']/.test(w) ? [w.slice(1, -1)] : glob(w)));
      }
      flush();
    }
    refresh();
    // Keep the start of long output in view
    scroll();
    if (top.isConnected && out.lastElementChild.getBoundingClientRect().bottom - top.getBoundingClientRect().top > screen.clientHeight - 60) top.scrollIntoView();
  };

  const complete = () => {
    const left = input.value.slice(0, input.selectionStart), right = input.value.slice(input.selectionStart);
    const word = left.match(/[^\s;&]*$/)[0], first = /(^|[;&])\s*$/.test(left.slice(0, left.length - word.length));
    const cut = word.lastIndexOf('/') + 1, base = word.slice(0, cut), stem = word.slice(cut);
    let hits;
    if (first) hits = Object.keys(CMDS).filter(c => c.startsWith(word)).map(c => c + ' ');
    else {
      const dir = node(resolve(base || '.'));
      if (!isDir(dir)) return;
      hits = names(dir, stem[0] === '.').filter(k => k.startsWith(stem)).map(k => k + (isDir(dir[k]) ? '/' : ' '));
    }
    if (!hits.length) return;
    let common = hits[0];
    while (!hits.every(h => h.startsWith(common))) common = common.slice(0, -1);
    const head = first ? '' : base;
    if (hits.length > 1 && head + common === word) { print(el('span', 'dim', hits.join('  '))); scroll(); }
    const text = left.slice(0, left.length - word.length) + head + common;
    input.value = text + right;
    input.setSelectionRange(text.length, text.length);
  };

  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const line = input.value;
    input.value = '';
    run(line);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) { e.preventDefault(); complete(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      at = Math.max(0, Math.min(past.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = past[at] || '';
    } else if (e.ctrlKey && e.key === 'l') { e.preventDefault(); CMDS.clear(); }
    else if (e.ctrlKey && e.key === 'u') { e.preventDefault(); input.value = input.value.slice(input.selectionStart); input.setSelectionRange(0, 0); }
    else if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd) {
      e.preventDefault();
      out.append(el('div', '', `visitor ${show(cwd)} $ ${input.value}^C`));
      input.value = ''; at = past.length; scroll();
    }
  });
  const mouse = matchMedia('(pointer: fine)').matches;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-run]');
    if (b) run(b.dataset.run);
    // A click anywhere focuses the prompt, unless it's a link, selected text or a tap on a name
    if (!e.target.closest('a') && !String(getSelection()) && (mouse || !b)) input.focus({ preventScroll: true });
  });

  run('cat about.md');
  run('tree');
  print(el('span', 'dim', 'Type a command, or click a name. '), Object.assign(el('button', 'path', 'help'), { type: 'button' }), el('span', 'dim', ' lists what works.'));
  out.lastElementChild.querySelector('button').dataset.run = 'help';
  past = []; at = 0;
  screen.scrollTop = 0;
  if (mouse) input.focus({ preventScroll: true });
}
