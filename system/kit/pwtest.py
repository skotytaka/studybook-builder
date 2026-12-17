# -*- coding: utf-8 -*-
"""pwtest — try a book in Chromium (Playwright) before publishing.

    python3 _system/kit/pwtest.py <book.html> [--only B4-xl1,B4-xl2] [--shots DIR] [--pdf]

* every Excel exercise (.xl-ex): the model formulas typed into the sheet pass "Check" on the original numbers and
  after "New numbers"; an empty sheet does not pass;
* every checked question (.cx): the right answer gives ✓, a wrong one ✗;
* every Stata exercise (.st-ex, STSIM): for each step, "Continue from here" + nothing does not pass "Check",
  the model commands typed into the Command window pass it; every interpretation question gives ✗ for a wrong and
  ✓ for the right answer; every step has its interpretation;
* the sheet's function help: the ScreenTip, Function Arguments (a clicked reference, OK) and fx on a cell with a function;
* no console errors; at 390 px no horizontal scroll of the page; dark mode renders; optional PDF (print) page count.
Prints a short report and exits 1 on a failure.
"""
import sys, os, json, re, asyncio
from playwright.async_api import async_playwright

args = sys.argv[1:]
BOOK = os.path.abspath(args[0])
ONLY = None
SHOTS = None
PDF = '--pdf' in args
if '--only' in args:
    ONLY = args[args.index('--only') + 1].split(',')
if '--shots' in args:
    SHOTS = args[args.index('--shots') + 1]
    os.makedirs(SHOTS, exist_ok=True)

CAPTURE = """
(() => {
  let v;
  Object.defineProperty(window, 'XLSIM_UI', {
    configurable: true,
    get() { return v; },
    set(x) {
      v = x;
      const b = x.Sim.prototype.build;
      x.Sim.prototype.build = function () { (window.__sims = window.__sims || []).push(this); return b.apply(this, arguments); };
    }
  });
})();
"""

XL = """
(only) => {
  const X = window.XLSIM, out = [];
  for (const sim of (window.__sims || [])) {
    const ex = sim.ex;
    if (only && !only.includes(ex.id)) continue;
    const r = { id: ex.id, n: Object.keys(ex.answers).length, free: !!ex.free };
    if (r.free || !r.n) { out.push(r); continue; }
    const models = () => {
      const u = {};
      const m = X.buildSheet(sim.exForLoc(), sim.inputs, null, true);
      for (const a of Object.keys(ex.answers)) {
        const ans = ex.answers[a];
        if (ans.type === 'text') { const p = X.parseAddr(a); u[a] = String(m.value(p.r, p.c)); }
        else u[a] = sim.modelFormula(a);
      }
      return u;
    };
    // empty sheet must not pass
    sim.user = {}; sim.rebuildSheet(); sim.render(); sim.check();
    r.emptyFails = Object.values(sim.marks).some(v => !v);
    // model on the original numbers
    sim.user = models(); sim.rebuildSheet(); sim.render(); sim.check();
    r.orig = Object.values(sim.marks).every(v => v) && Object.keys(sim.marks).length === r.n;
    r.bad = Object.keys(sim.marks).filter(a => !sim.marks[a]);
    // after "New numbers"
    if (ex.vary && Object.keys(ex.vary).length) {
      sim.newNumbers(); sim.user = models(); sim.rebuildSheet(); sim.render(); sim.check();
      r.newnum = Object.values(sim.marks).every(v => v);
      r.listed = (sim.root.querySelector('.xl-changed, .xl-newlist') || {}).textContent ? true : null;
    }
    sim.reset();
    out.push(r);
  }
  return out;
}
"""

CX = """
() => {
  const out = [];
  for (const box of document.querySelectorAll('.cx.cx-on')) {
    const d = JSON.parse(box.querySelector('script.cx-data').textContent);
    const btn = box.querySelector('.cx-btn'), res = box.querySelector('.cx-res');
    const r = { id: box.id, type: d.type };
    const set = (good) => {
      if (d.type === 'choice') {
        const radios = box.querySelectorAll('input[type=radio]');
        const i = good ? d.correct : (d.correct + 1) % radios.length;
        radios[i].checked = true;
      } else {
        const inp = box.querySelector('.cx-in');
        if (d.num) inp.value = good ? String(d.num.value).replace('.', ',') : String(d.num.value + 1000 + 10 * (d.num.tol || 1));
        else inp.value = good ? d.accept[0] : 'wrong_xyz';
      }
      btn.click();
      return res.className.includes('cx-ok');
    };
    r.right = set(true); r.wrong = !set(false);
    out.push(r);
  }
  return out;
}
"""


ST = """
(only) => {
  const out = [];
  const enter = (inp, txt) => { inp.value = txt; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
  for (const box of document.querySelectorAll('.st-ex.st-on')) {
    const ex = JSON.parse(box.querySelector('script.st-data').textContent);
    if (only && !only.includes(ex.id)) continue;
    const r = { id: ex.id, steps: ex.steps.length, pass: 0, emptyFails: 0, withCmds: 0, qok: 0, qn: 0, bad: [] };
    const btnT = t => [...box.querySelectorAll('.st-act .st-btn')].find(b => b.textContent === t);
    ex.steps.forEach((st, k) => {
      box.querySelectorAll('.st-chip')[k].click();
      btnT('Continue from here').click();
      const fb = () => box.querySelector('.st-fb');
      if (st.cmds.length) {
        r.withCmds++;
        btnT('Check').click();
        if (fb().classList.contains('st-bad')) r.emptyFails++; else r.bad.push(st.id + ': passes without commands');
        const inp = box.querySelector('.st-cmd');
        st.cmds.forEach(c => enter(inp, c));
      }
      // questions: wrong first, then right
      (st.questions || []).forEach((q, i) => {
        const qb = box.querySelectorAll('.st-after .st-q')[i]; r.qn++;
        const go = qb.querySelector('.st-btn'), res = qb.querySelector('.st-qres');
        if (q.type === 'choice') {
          const rs = qb.querySelectorAll('input[type=radio]');
          rs[(q.correct + 1) % rs.length].checked = true; go.click(); const w = res.classList.contains('st-bad');
          rs[q.correct].checked = true; go.click(); const ok = res.classList.contains('st-ok');
          if (w && ok) r.qok++; else r.bad.push(st.id + ' q' + (i + 1) + ': wrong ' + w + ' right ' + ok);
        } else {
          const qi = qb.querySelector('.st-qin');
          qi.value = String(q.value + 1000); go.click(); const w = res.classList.contains('st-bad');
          qi.value = String(q.value).replace('.', ','); go.click(); const ok = res.classList.contains('st-ok');
          if (w && ok) r.qok++; else r.bad.push(st.id + ' q' + (i + 1) + ': wrong ' + w + ' right ' + ok);
        }
      });
      btnT('Check').click();
      if (fb().classList.contains('st-ok')) r.pass++; else r.bad.push(st.id + ': model fails: ' + fb().textContent);
      if (!st.interp) r.bad.push(st.id + ': no interpretation');
    });
    btnT('Reset').click();
    out.push(r);
  }
  return out;
}
"""


async def main():
    fails = []
    async with async_playwright() as p:
        br = await p.chromium.launch()
        ctx = await br.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script(CAPTURE)
        page = await ctx.new_page()
        errs = []
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto('file://' + BOOK)
        await page.wait_for_timeout(800)
        xl = await page.evaluate(XL, ONLY)
        nx = [r for r in xl if not r.get('free') and r['n']]
        for r in nx:
            if not r.get('orig') or not r.get('emptyFails') or r.get('newnum') is False:
                fails.append('excel %s: %s' % (r['id'], r))
        print('Excel exercises: %d tried (%d free/empty), model passes on original numbers: %d, after New numbers: %d'
              % (len(nx), len(xl) - len(nx), sum(1 for r in nx if r.get('orig')), sum(1 for r in nx if r.get('newnum'))))
        # Excel's function help (XLSIM 2.3.0): ScreenTip, Ctrl+A → Function Arguments with a clicked reference, OK; fx → Insert Function
        if nx and ONLY is None:
            fh = await page.evaluate('''() => { const ex = [...document.querySelectorAll('.xl-ex')].find(e => e.querySelector('td.xl-a') && e.querySelector('td.xl-g')); return ex ? ex.id : null; }''')
            if fh:
                ex = page.locator('#' + fh)
                await ex.locator('.xl-sim').scroll_into_view_if_needed()
                await ex.locator('td.xl-a').first.click()
                await page.keyboard.type('=ROUNDUP(')
                tip = (await ex.locator('.xl-stip').text_content()) if await ex.locator('.xl-stip').is_visible() else ''
                await page.keyboard.press('Control+a')
                dlg = await ex.locator('.xl-args').count()
                if dlg:
                    await ex.locator('.xl-args .xl-args-col').first.click()
                    await ex.locator('td.xl-g').first.click()
                    await ex.locator('.xl-args .xl-args-col').first.click()
                    await ex.locator('.xl-args-in').nth(1).fill('0')
                    fv = await ex.locator('.xl-formula').input_value()
                    await ex.locator('.xl-args .xl-dlg-ok').click()
                    stored = await ex.locator('.xl-formula').input_value()
                else:
                    fv = stored = ''
                await ex.locator('.xl-fx').click()
                ins = await ex.locator('.xl-args').count()            # a cell with ROUNDUP opens Function Arguments again
                await page.keyboard.press('Escape')
                await ex.locator('.xl-sim button', has_text='Reset').click()
                # 2.4.0: the right numbers typed by hand count (yellow)
                yl = await page.evaluate('''(id) => { const s = document.getElementById(id).xlSim, m = X => X;
                  const sh = XLSIM.buildSheet(s.exForLoc(), s.inputs, null, true);
                  Object.keys(s.ex.answers).forEach(a => { const p = XLSIM.parseAddr(a), v = sh.value(p.r, p.c);
                    s.user[a] = typeof v === 'number' ? XLSIM.fmtGeneral(v, s.loc) : String(v); });
                  s.rebuildSheet(); s.check();
                  const r = { all: /All correct/.test(s.fb.textContent), yellow: s.root.querySelectorAll('td.xl-part').length, n: Object.keys(s.ex.answers).length };
                  s.reset(); return r; }''', fh)
                print('typed right numbers (%s): %s' % (fh, yl))
                if not (yl['all'] and yl['yellow'] > 0):
                    fails.append('typed right numbers on %s are not accepted as yellow: %s' % (fh, yl))
                good = tip.startswith('ROUNDUP(') and dlg == 1 and re.match(r'^=ROUNDUP\([A-Z]+\d+[;,]0\)$', fv) and stored == fv and ins == 1
                print('function help (%s): ScreenTip %r, Function Arguments → %s: %s' % (fh, tip, fv, 'ok' if good else 'FAIL'))
                if not good:
                    fails.append('function help on %s: tip %r, dialog %d, formula %r, after OK %r, fx %d' % (fh, tip, dlg, fv, stored, ins))
        await page.evaluate("() => { try { Object.keys(localStorage).filter(k => k.startsWith('stsim:')).forEach(k => localStorage.removeItem(k)); } catch (e) {} }")
        st = await page.evaluate(ST, ONLY)
        if st:
            print('Stata exercises: %d, steps %d, model passes: %d, empty fails: %d/%d, questions ✗/✓: %d/%d'
                  % (len(st), sum(r['steps'] for r in st), sum(r['pass'] for r in st), sum(r['emptyFails'] for r in st),
                     sum(r['withCmds'] for r in st), sum(r['qok'] for r in st), sum(r['qn'] for r in st)))
            for r in st:
                if r['bad']:
                    fails.append('stata %s: %s' % (r['id'], r['bad'][:6]))
        if ONLY is None:
            cx = await page.evaluate(CX)
            okc = [r for r in cx if r['right'] and r['wrong']]
            print('checked questions: %d, right ✓ and wrong ✗ as expected: %d' % (len(cx), len(okc)))
            for r in cx:
                if not (r['right'] and r['wrong']):
                    fails.append('cx %s: %s' % (r['id'], r))
        if SHOTS:
            for id_ in (ONLY or []):
                el = await page.query_selector('#' + id_)
                if el:
                    await el.evaluate("e => e.scrollIntoView({behavior:'instant', block:'start'})")
                    await page.wait_for_timeout(200)
                    await el.screenshot(path=os.path.join(SHOTS, id_ + '.png'))
        # phone width
        m = await br.new_page(viewport={'width': 390, 'height': 844})
        await m.goto('file://' + BOOK)
        await m.wait_for_timeout(500)
        sw = await m.evaluate('document.documentElement.scrollWidth')
        print('phone 390 px: page scrollWidth %d' % sw)
        if sw > 392:
            fails.append('horizontal scroll at 390 px: %d' % sw)
        # dark mode
        d = await br.new_page(color_scheme='dark')
        await d.goto('file://' + BOOK)
        bg = await d.evaluate("getComputedStyle(document.body).backgroundColor")
        print('dark mode body background:', bg)
        if PDF:
            pdfp = '/tmp/claude-pw-print.pdf'
            await d.emulate_media(media='print', color_scheme='light')
            await d.pdf(path=pdfp, format='A4')
            data = open(pdfp, 'rb').read()
            print('print: %d A4 pages' % len(re.findall(rb'/Type\s*/Page[^s]', data)))
        await br.close()
        if errs:
            fails.append('console errors: %s' % errs[:5])
        print('console errors: %d' % len(errs))
    if fails:
        print('FAIL'); [print('  ' + f) for f in fails]
        sys.exit(1)
    print('OK')

asyncio.run(main())
