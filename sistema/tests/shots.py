import asyncio, sys, pathlib
from playwright.async_api import async_playwright

OUT = pathlib.Path(__file__).parent.parent.parent / ".shots"
OUT.mkdir(exist_ok=True)
BASE = "http://localhost:4173"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        erros = []
        ctx = await b.new_context(viewport={"width": 1440, "height": 940}, device_scale_factor=1)
        pg = await ctx.new_page()
        pg.on("console", lambda m: erros.append(m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: erros.append(str(e)))

        await pg.goto(BASE, wait_until="networkidle")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / "01-login.png"))

        await pg.click("text=Marina Gestora")
        await pg.wait_for_selector(".kpi", timeout=8000)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(OUT / "02-painel.png"))

        await pg.goto(BASE + "/#/contratos", wait_until="networkidle")
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / "03-contratos.png"))

        await pg.goto(BASE + "/#/contrato/1", wait_until="networkidle")
        await pg.wait_for_selector(".verdict", timeout=8000)
        await pg.wait_for_timeout(700)
        await pg.screenshot(path=str(OUT / "04-contrato.png"))
        await pg.screenshot(path=str(OUT / "04b-contrato-full.png"), full_page=True)

        await pg.goto(BASE + "/#/bdi", wait_until="networkidle")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(OUT / "05-bdi.png"))
        await pg.screenshot(path=str(OUT / "05b-bdi-full.png"), full_page=True)

        await pg.goto(BASE + "/#/regimes", wait_until="networkidle")
        await pg.wait_for_timeout(1400)
        await pg.screenshot(path=str(OUT / "06-regimes.png"))

        # mobile
        m = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
        mp = await m.new_page()
        await mp.goto(BASE, wait_until="networkidle")
        await mp.wait_for_timeout(400)
        await mp.screenshot(path=str(OUT / "07-mobile-login.png"))
        await mp.click("text=Marina Gestora")
        await mp.wait_for_selector(".kpi", timeout=8000)
        await mp.wait_for_timeout(700)
        await mp.screenshot(path=str(OUT / "08-mobile-painel.png"))
        await mp.goto(BASE + "/#/contrato/2", wait_until="networkidle")
        await mp.wait_for_selector(".verdict", timeout=8000)
        await mp.wait_for_timeout(600)
        await mp.screenshot(path=str(OUT / "09-mobile-contrato.png"))

        # overflow horizontal
        ov = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        ovm = await mp.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        print("overflow desktop:", ov, "mobile:", ovm)
        print("erros console:", erros if erros else "nenhum")
        await b.close()

asyncio.run(main())
