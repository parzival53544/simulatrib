import sys, time, json
from playwright.sync_api import sync_playwright

BASE = "http://localhost:4173"
OUT = "C:/Users/Airton/Desktop/simulador tributário/sistema/tests/out"

def entrar(pg, email="admin@simulatrib.com.br", senha="Admin@2026"):
    pg.context.clear_cookies()
    pg.goto(BASE + "/#/painel")
    pg.wait_for_selector("#email", timeout=8000)
    pg.fill("#email", email)
    pg.fill("#senha", senha)
    pg.click("button[type=submit]")
    pg.wait_for_selector(".shell", timeout=10000)

erros = []

def main():
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        ctx = b.new_context(viewport={"width": 1440, "height": 940})
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: erros.append("PAGEERROR: " + str(e)))
        pg.on("console", lambda m: erros.append("CONSOLE: " + m.text) if m.type == "error" else None)

        entrar(pg)
        time.sleep(0.8)

        # empresas
        pg.goto(BASE + "/#/empresas"); time.sleep(1.0)
        pg.screenshot(path=f"{OUT}/01-empresas.png", full_page=True)

        # modal de empresa
        pg.click("#btnNovaEmpresa"); time.sleep(0.5)
        pg.fill("#fe_cnpj", "12345678000195")
        pg.dispatch_event("#fe_cnpj", "input")
        time.sleep(0.3)
        pg.fill("#fe_razao", "construtora teste de manaus ltda")
        pg.dispatch_event("#fe_razao", "blur")
        time.sleep(0.3)
        print("razao normalizada:", pg.input_value("#fe_razao"))
        print("msg cnpj:", pg.inner_text("#fe_cnpj_msg"))
        pg.screenshot(path=f"{OUT}/02-empresa-modal.png")
        pg.click("#fe_cancelar"); time.sleep(0.3)

        # contrato
        pg.goto(BASE + "/#/contrato/1"); time.sleep(1.8)
        pg.screenshot(path=f"{OUT}/03-contrato-diag.png", full_page=True)

        # aba planilha
        pg.click('.tab[data-tab="planilha"]'); time.sleep(1.6)
        pg.screenshot(path=f"{OUT}/04-contrato-planilha.png", full_page=True)
        print("planilha titulo:", pg.locator("#pane-planilha h2").first.inner_text())

        # aba medições
        pg.click('.tab[data-tab="medicoes"]'); time.sleep(1.6)
        pg.screenshot(path=f"{OUT}/05-contrato-medicoes.png", full_page=True)
        linhas = pg.locator(".tbl-med tbody tr").count()
        print("linhas de medição:", linhas)

        # tooltip
        pg.click('.tab[data-tab="diag"]'); time.sleep(0.5)
        h = pg.locator(".help").first
        h.hover(); time.sleep(0.6)
        print("tooltip visivel:", pg.locator(".help-pop.on").count() > 0)
        if pg.locator(".help-pop.on").count():
            print("tooltip titulo:", pg.locator(".help-pop .hp-t").inner_text())
        pg.screenshot(path=f"{OUT}/06-tooltip.png")

        # UEA
        pg.goto(BASE + "/#/uea"); time.sleep(1.2)
        pg.screenshot(path=f"{OUT}/07-uea.png", full_page=True)
        print("passos:", pg.locator(".passo").count())
        pg.locator(".passo-check").first.click(); time.sleep(0.4)
        print("progresso:", pg.locator(".k-v").first.inner_text())

        # mobile
        ctx2 = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        pg2 = ctx2.new_page()
        pg2.on("pageerror", lambda e: erros.append("MOBILE PAGEERROR: " + str(e)))
        entrar(pg2)
        time.sleep(0.6)
        pg2.goto(BASE + "/#/uea"); time.sleep(1.2)
        pg2.screenshot(path=f"{OUT}/08-uea-mobile.png", full_page=True)
        pg2.goto(BASE + "/#/contrato/1"); time.sleep(1.8)
        pg2.click('.tab[data-tab="medicoes"]'); time.sleep(1.5)
        pg2.screenshot(path=f"{OUT}/09-medicoes-mobile.png", full_page=True)
        print("overflow mobile:", pg2.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"))

        b.close()

    print("\nERROS:", len(erros))
    for e in erros[:12]:
        print(" ", e)

main()
