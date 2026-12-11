"""Testes de interface — python tests/ui.test.py (usa o Chrome do sistema)"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
URL = (RAIZ / "index.html").as_uri()

ok = fail = 0


def t(nome, cond, extra=""):
    global ok, fail
    if cond:
        ok += 1
        print(f"  OK  {nome}")
    else:
        fail += 1
        print(f"  XX  {nome}  {extra}")


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")

    # ---------- desktop ----------
    print("\n— Desktop 1440 —")
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    erros = []
    pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: erros.append(str(e)))
    pg.goto(URL)
    pg.wait_for_timeout(700)

    t("sem erros de console", not erros, str(erros[:2]))
    t("hero renderizado", pg.locator("#hero h1").inner_text().strip() != "")
    t("3 cards de regime", pg.locator(".regime").count() == 3)
    t("alerta presente", pg.locator(".alert").count() >= 1)

    # tabs
    for tab in ["comparativo", "reforma", "memoria", "plano", "panorama"]:
        pg.click(f'.tab[data-tab="{tab}"]')
        pg.wait_for_timeout(250)
        visivel = pg.locator(f"#view-{tab}").is_visible()
        conteudo = pg.locator(f"#view-{tab}").inner_text().strip()
        t(f"aba {tab} visível com conteúdo", visivel and len(conteudo) > 60, conteudo[:40])

    # slider muda resultado
    antes = pg.locator("#hero .big").inner_text()
    pg.locator("#faturamento").fill("900000")
    pg.wait_for_timeout(400)
    depois = pg.locator("#hero .big").inner_text()
    t("slider de faturamento altera o resultado", antes != depois, f"{antes} → {depois}")

    # troca de setor
    sub_antes = pg.locator("#hero .hero-sub").inner_text()
    pg.click('.sector[data-setor="servicos"]')
    pg.wait_for_timeout(350)
    sub_depois = pg.locator("#hero .hero-sub").inner_text()
    marcado = pg.locator('.sector[data-setor="servicos"]').get_attribute("aria-pressed")
    t("troca de setor recalcula", marcado == "true" and sub_antes != sub_depois,
      f"{marcado} · {sub_antes} → {sub_depois}")

    # modo do simples
    pg.click('#segModo .seg-btn[data-v="fora"]')
    pg.wait_for_timeout(300)
    t("alterna modelo do Simples", pg.locator('#segModo .seg-btn[data-v="fora"]').get_attribute("aria-pressed") == "true")

    # ano
    pg.select_option("#ano", "2033")
    pg.wait_for_timeout(300)
    t("exercício 2033 aplicado", "2033" in pg.locator("#hero .hero-year").inner_text())

    # glossário
    pg.click("#glossaryBtn")
    pg.wait_for_timeout(250)
    t("modal de glossário abre", pg.locator("#modal").get_attribute("class").find("open") >= 0)
    pg.click("#modalClose")
    pg.wait_for_timeout(200)
    t("modal fecha", "open" not in pg.locator("#modal").get_attribute("class"))

    # tema
    pg.click("#themeBtn")
    pg.wait_for_timeout(200)
    t("tema escuro aplicado", pg.evaluate("document.documentElement.dataset.theme") == "dark")
    pg.click("#themeBtn")

    # memória: troca de regime
    pg.click('.tab[data-tab="memoria"]')
    pg.wait_for_timeout(250)
    pg.click('#segMemoria .seg-btn[data-v="real"]')
    pg.wait_for_timeout(250)
    t("memória do Lucro Real", "Lucro real" in pg.locator("#memoriaCorpo").inner_text() or
      "Lucro Real" in pg.locator("#memoriaCorpo").inner_text())

    # sem overflow horizontal
    overflow = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    t("sem overflow horizontal (1440)", overflow <= 1, str(overflow))

    # ---------- mobile ----------
    print("\n— Mobile 390 —")
    m = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    erros_m = []
    m.on("pageerror", lambda e: erros_m.append(str(e)))
    m.goto(URL)
    m.wait_for_timeout(700)

    t("sem erros de JS no mobile", not erros_m, str(erros_m[:2]))
    ov = m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    t("sem overflow horizontal (390)", ov <= 1, str(ov))
    t("painel colapsado no mobile", "collapsed" in m.locator(".panel").get_attribute("class"))
    t("barra inferior visível", m.locator("#mbar").is_visible())

    m.click("#panelToggle")
    m.wait_for_timeout(300)
    t("painel expande", "collapsed" not in m.locator(".panel").get_attribute("class"))
    m.click("#panelToggle")
    m.wait_for_timeout(300)

    m.click('.tab[data-tab="reforma"]')
    m.wait_for_timeout(300)
    ov2 = m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    t("sem overflow na aba Reforma (390)", ov2 <= 1, str(ov2))

    # alvo de toque
    alt = m.evaluate("""() => {
      const b = document.querySelector('.tab[data-tab="panorama"]');
      const r = b.getBoundingClientRect();
      return Math.round(r.height);
    }""")
    t("aba com altura de toque >= 32px", alt >= 32, str(alt))

    # ---------- download CSV ----------
    print("\n— Exportação —")
    pg.click('.tab[data-tab="memoria"]')
    pg.wait_for_timeout(250)
    with pg.expect_download() as dl:
        pg.click("#csvBtn")
    d = dl.value
    t("CSV baixado", d.suggested_filename.endswith(".csv"), d.suggested_filename)
    caminho = d.path()
    texto = pathlib.Path(caminho).read_text(encoding="utf-8-sig")
    t("CSV com cabeçalho", "SimulaTrib" in texto)
    t("CSV com total", "TOTAL" in texto)

    b.close()

print(f"\n{ok} passaram, {fail} falharam\n")
sys.exit(1 if fail else 0)
