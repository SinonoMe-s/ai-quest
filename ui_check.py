# -*- coding: utf-8 -*-
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
html = (root / "index_3_2_1_1.html").resolve().as_uri()
shots = root / "ui_shots"
shots.mkdir(exist_ok=True)
tasks = ["translate", "chat", "continue", "vision", "caption", "draw"]
reps = {"translate": 8, "chat": 4, "continue": 3, "vision": 2, "caption": 8, "draw": 6}
viewports = [(1280, 720), (1024, 768), (1920, 1080)]
failures = []
summary = []

with sync_playwright() as p:
    browser = p.chromium.launch()
    for w, h in viewports:
        page = browser.new_page(viewport={"width": w, "height": h})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(html)
        page.wait_for_timeout(200)
        if errors:
            failures.append(f"{w}x{h} pageerror {errors[:4]}")
        for task in tasks:
            page.evaluate("(id) => pick(id)", task)
            page.click("#btnDetail")
            n = page.evaluate("() => flow().length")
            sizes = []
            for i in range(1, n + 1):
                page.evaluate(
                    "(i) => { frame=i; genI=0; genPhase=0; quizOrder=null; showMore=false; sel=null; render(); }",
                    i,
                )
                info = page.evaluate(
                    """() => {
                  const stage = document.querySelector('.visual-stage');
                  const slot = document.querySelector('.fig-slot');
                  const pane = document.getElementById('archPane');
                  const body = document.querySelector('.explain-body');
                  const pr = pane.getBoundingClientRect();
                  const blocks = [...document.querySelectorAll('#archPane [data-bid]')];
                  let clipped = 0;
                  blocks.forEach(el => {
                    const r = el.getBoundingClientRect();
                    if (r.width < 0.5 || r.height < 0.5) { clipped++; return; }
                    if (r.left < pr.left - 1.5 || r.top < pr.top - 1.5 || r.right > pr.right + 1.5 || r.bottom > pr.bottom + 1.5) clipped++;
                  });
                  const ps = [...document.querySelectorAll('.explain-body p')].filter(el => getComputedStyle(el).display !== 'none');
                  const fonts = ps.map(el => parseFloat(getComputedStyle(el).fontSize));
                  const fs = body ? parseFloat(getComputedStyle(body).fontSize) : 0;
                  const marks = slot.querySelectorAll('img,svg,button,.b,.noise,.stack,.callout,.chip,.bars,.media-box,.photo-wrap');
                  const empty = !slot || ((slot.innerText || '').trim() === '' && marks.length === 0);
                  const sr = slot.getBoundingClientRect();
                  return { scroll: stage.scrollHeight - stage.clientHeight, slotW: sr.width, slotH: sr.height, clipped, blocks: blocks.length, fs, fontMin: fonts.length ? Math.min(...fonts) : fs, empty, title: document.getElementById('stageTitle').textContent };
                }"""
                )
                sizes.append((info["slotW"], info["slotH"]))
                tag = f"{w}x{h} {task} f{i} {info['title']}"
                if info["scroll"] > 2:
                    failures.append(tag + f" scroll {info['scroll']}")
                if info["clipped"]:
                    failures.append(tag + f" clipped {info['clipped']}/{info['blocks']}")
                if info["empty"]:
                    failures.append(tag + " empty fig")
                if info["fs"] < 16 or info["fontMin"] < 16:
                    failures.append(tag + f" font {info['fs']}/{info['fontMin']}")
            ws = [s[0] for s in sizes]
            hs = [s[1] for s in sizes]

            def spread(vals):
                mid = sorted(vals)[len(vals) // 2]
                if mid <= 0:
                    return 999
                return max(abs(v - mid) / mid for v in vals)

            sw, sh = spread(ws), spread(hs)
            summary.append(f"{w}x{h} {task} frames={n} slot± {sw:.3f}/{sh:.3f}")
            if sw > 0.10 or sh > 0.10:
                failures.append(f"{w}x{h} {task} slot spread w {sw:.3f} h {sh:.3f} {sizes[0]} {sizes[-1]}")
            rep = reps[task]
            page.evaluate("(i) => { frame=i; showMore=false; render(); }", rep)
            page.screenshot(path=str(shots / f"{w}x{h}_{task}_f{rep}.png"))
        page.close()
    browser.close()

print("SUMMARY")
for line in summary:
    print(line)
print("FAILURES", len(failures))
for line in failures[:100]:
    print(line)
(shots / "report.txt").write_text("\n".join(summary + ["FAILURES", *failures]), encoding="utf-8")
