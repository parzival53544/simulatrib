"""Testes de interface do sistema — Playwright + Chrome instalado."""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://localhost:4173"
ok, falhas = 0, []

def check(nome, cond, detalhe=""):
    global ok
    if cond:
        ok += 1
    else:
        falhas.append(f"{nome} {detalhe}")

async def entrar(pg, email):
    await pg.context.clear_cookies()
    await pg.goto(BASE, wait_until="networkidle")
    await pg.fill("#email", email)
    senha = {
        "admin@simulatrib.com.br": "Admin@2026",
        "gestor@simulatrib.com.br": "Gestor@2026",
        "analista@simulatrib.com.br": "Analista@2026",
        "leitor@simulatrib.com.br": "Leitor@2026",
    }[email]
    await pg.fill("#senha", senha)
    await pg.click("button[type=submit]")
    await pg.wait_for_selector(".shell", timeout=8000)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 1440, "height": 940})
        pg = await ctx.new_page()
        erros = []
        pg.on("pageerror", lambda e: erros.append(str(e)))

        # ---------- leitor: sem botão de criar ----------
        await entrar(pg, "leitor@simulatrib.com.br")
        await pg.goto(BASE + "/#/contratos", wait_until="networkidle")
        await pg.wait_for_timeout(500)
        check("leitor não vê 'Novo contrato'", await pg.locator("#btnNovo").count() == 0)

        # ---------- gestor: vê a carteira ----------
        await entrar(pg, "gestor@simulatrib.com.br")
        await pg.wait_for_timeout(900)
        kpis = await pg.locator(".kpi").count()
        check("gestor vê 4 KPIs", kpis == 4, f"({kpis})")
        linhas = await pg.locator(".tbl tbody tr").count()
        check("gestor vê a carteira semeada", linhas >= 4, f"({linhas})")

        # ---------- analista: cria contrato ----------
        await entrar(pg, "analista@simulatrib.com.br")
        await pg.goto(BASE + "/#/contratos", wait_until="networkidle")
        await pg.wait_for_timeout(400)
        await pg.click("#btnNovoTop")
        await pg.wait_for_selector(".modal", timeout=5000)
        await pg.click("#btnSalvar")
        await pg.wait_for_timeout(300)
        check("nome obrigatório bloqueia o salvamento", await pg.locator(".modal").count() == 1)

        await pg.fill("#f_nome", "Contrato de teste automatizado")
        await pg.fill("#f_valorAtual", "6000000")
        await pg.fill("#f_valorInicial", "6000000")
        await pg.fill("#f_dataInicio", "2025-01-01")
        await pg.fill("#f_dataFim", "2028-12-31")
        await pg.fill("#f_iss", "5")
        await pg.select_option("#f_tipo", "servico_continuado")
        await pg.click("#btnSalvar")
        await pg.wait_for_selector(".verdict", timeout=8000)
        titulo = await pg.locator("h2").first.inner_text()
        check("contrato criado abre a análise", "teste automatizado" in titulo.lower(), f"({titulo})")

        # ---------- análise: muda o exercício ----------
        antes = await pg.locator(".verdict .v-n").inner_text()
        await pg.select_option("#o_ano", "2033")
        await pg.wait_for_timeout(900)
        depois = await pg.locator(".verdict .v-n").inner_text()
        check("mudar o exercício muda o veredito", antes != depois, f"({antes} → {depois})")

        # ---------- preset sem nome ----------
        await pg.fill("#p_nome", "")
        await pg.click("#btnPreset")
        await pg.wait_for_timeout(300)
        check("preset exige nome", await pg.locator(".toast.err").count() == 1)
        await pg.fill("#p_nome", "Cenário 2033 conservador")
        await pg.click("#btnPreset")
        await pg.wait_for_timeout(900)
        check("preset salvo aparece na lista", await pg.locator("[data-aplicar]").count() >= 1)

        # ---------- BDI ----------
        await pg.goto(BASE + "/#/bdi", wait_until="networkidle")
        await pg.wait_for_timeout(700)
        valores = await pg.locator(".scen .s-v").all_inner_texts()
        check("três cenários 23,48 / 33,49 / 27,27",
              valores == ["23,48%", "33,49%", "27,27%"], f"({valores})")
        await pg.fill("#t_cbs", "12")
        await pg.wait_for_timeout(300)
        bdi_txt = await pg.locator("#bdiTotal").inner_text()
        check("BDI reage à alíquota", bdi_txt not in ("23,48%", ""), f"({bdi_txt})")

        # ---------- régua de faturamento ----------
        await pg.goto(BASE + "/#/regimes", wait_until="networkidle")
        await pg.wait_for_timeout(1600)
        fr = pg.frame_locator("iframe[title='Simulador de regimes tributários']")
        await fr.locator("#fatAnualVal").fill("24000000")
        await fr.locator("#fatAnualVal").blur()
        await pg.wait_for_timeout(700)
        mensal = await fr.locator("#fatVal").input_value()
        check("anual 24 mi leva o mensal a 2.000.000", mensal.replace(".", "") == "2000000", f"({mensal})")
        check("régua aceita 4 mi", await fr.locator("#segEscala .seg-btn").first.get_attribute("data-v") == "4000000")

        # ---------- usuários (admin) ----------
        await entrar(pg, "admin@simulatrib.com.br")
        await pg.goto(BASE + "/#/usuarios", wait_until="networkidle")
        await pg.wait_for_timeout(500)
        contas = await pg.locator(".tbl tbody tr").count()
        check("admin vê as contas", contas >= 4, f"({contas})")


        # ---------- empresas: duplicidade, normalização, editar, excluir ----------
        await pg.goto(BASE + "/#/empresas", wait_until="networkidle")
        await pg.wait_for_timeout(600)
        await pg.click("#btnNovaEmpresa")
        await pg.wait_for_selector(".modal", timeout=5000)

        # nome normalizado ao sair do campo
        await pg.fill("#fe_razao", "construtora teste de manaus ltda")
        await pg.dispatch_event("#fe_razao", "blur")
        await pg.wait_for_timeout(250)
        nome_norm = await pg.input_value("#fe_razao")
        check("razão social normalizada", nome_norm == "Construtora Teste de Manaus Ltda", f"({nome_norm})")

        # CNPJ inválido
        await pg.fill("#fe_cnpj", "11.111.111/1111-11")
        await pg.dispatch_event("#fe_cnpj", "blur")
        await pg.wait_for_timeout(250)
        msg = await pg.inner_text("#fe_cnpj_msg")
        check("CNPJ inválido é recusado", "inválido" in msg.lower(), f"({msg})")

        # CNPJ duplicado (o da primeira empresa semeada)
        await pg.fill("#fe_cnpj", "12345678000195")
        await pg.dispatch_event("#fe_cnpj", "blur")
        await pg.wait_for_timeout(250)
        msg = await pg.inner_text("#fe_cnpj_msg")
        check("CNPJ duplicado é detectado", "já está cadastrado" in msg.lower(), f"({msg})")

        # CNPJ novo e válido
        await pg.fill("#fe_cnpj", "11222333000181")
        await pg.dispatch_event("#fe_cnpj", "blur")
        await pg.wait_for_timeout(250)
        msg = await pg.inner_text("#fe_cnpj_msg")
        check("CNPJ novo é aceito", "válido" in msg.lower(), f"({msg})")
        await pg.click("#fe_salvar")
        await pg.wait_for_timeout(900)
        check("empresa criada aparece na lista",
              "Construtora Teste de Manaus Ltda" in (await pg.locator(".tbl").inner_text()))

        # editar
        linha = pg.locator("tr", has_text="Construtora Teste de Manaus Ltda").first
        await linha.locator("[data-editar]").click()
        await pg.wait_for_selector(".modal", timeout=5000)
        await pg.select_option("#fe_regime", "real")
        await pg.fill("#fe_insumos", "30")
        await pg.click("#fe_salvar")
        await pg.wait_for_timeout(900)
        check("empresa editada mostra Lucro Real",
              "Lucro Real" in (await pg.locator("tr", has_text="Construtora Teste de Manaus").first.inner_text()))

        # excluir
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))
        linha = pg.locator("tr", has_text="Construtora Teste de Manaus").first
        await linha.locator("[data-excluir]").click()
        await pg.wait_for_timeout(900)
        check("empresa excluída some da lista",
              await pg.locator("tr", has_text="Construtora Teste de Manaus").count() == 0)

        # ---------- contrato: abas de planilha e medições ----------
        await pg.goto(BASE + "/#/contrato/1", wait_until="networkidle")
        await pg.wait_for_selector(".verdict", timeout=9000)
        check("três abas no contrato", await pg.locator("#tabsContrato .tab").count() == 3)

        await pg.click('.tab[data-tab="planilha"]')
        await pg.wait_for_timeout(1200)
        check("aba planilha mostra importação", await pg.locator("#plImportar").count() == 1)
        check("aba planilha mostra curva ABC", "Curva ABC" in (await pg.locator("#pane-planilha").inner_text()))

        # importar colando texto
        await pg.fill("#plConteudo",
                      "Item;Código;Descrição;Unidade;Quantidade;Preço unitário;Total\n"
                      "1;;TESTE AUTOMATIZADO;;;0;\n"
                      "1.1;99999;Serviço de teste;un;10;100,00;1000,00\n"
                      "TOTAL GERAL;;;;;;1000,00")
        await pg.click("#plImportar")
        await pg.wait_for_timeout(1400)
        texto_pl = await pg.locator("#pane-planilha").inner_text()
        check("planilha importada aparece", "TESTE AUTOMATIZADO" in texto_pl)
        itens_orc = await pg.locator(".tbl-orc tbody tr td:nth-child(2)").all_inner_texts()
        check("linha TOTAL GERAL não vira item",
              not any("total geral" in t.lower() for t in itens_orc), f"({itens_orc[:3]})")

        # limpa a planilha de teste (a mais recente fica no topo da lista)
        botoes = pg.locator("#pane-planilha [data-delpl]")
        if await botoes.count():
            await botoes.first.click()
            await pg.wait_for_timeout(1200)

        await pg.click('.tab[data-tab="medicoes"]')
        await pg.wait_for_timeout(1500)
        linhas_med = await pg.locator(".tbl-med tbody tr").count()
        check("medições listam as competências", linhas_med >= 12, f"({linhas_med})")
        texto_med = await pg.locator("#pane-medicoes").inner_text()
        check("medições mostram CBS e ISS", "CBS" in texto_med and "ISS" in texto_med)
        check("medições mostram novo valor", "NOVO VALOR" in texto_med.upper())

        await pg.select_option("#m_dist", "linear")
        await pg.wait_for_timeout(1200)
        check("distribuição linear recarrega", "rateio linear" in (await pg.locator("#pane-medicoes").inner_text()).lower())

        # ---------- notas de ajuda ----------
        await pg.click('.tab[data-tab="diag"]')
        await pg.wait_for_timeout(600)
        await pg.locator(".help").first.hover()
        await pg.wait_for_timeout(500)
        check("nota de ajuda abre no hover", await pg.locator(".help-pop.on").count() == 1)
        titulo_ajuda = await pg.locator(".help-pop .hp-t").inner_text()
        check("nota de ajuda tem título", len(titulo_ajuda) > 4, f"({titulo_ajuda})")
        check("nota de ajuda tem exemplo", await pg.locator(".help-pop .hp-ex").count() == 1)

        # ---------- roteiro UEA ----------
        await pg.goto(BASE + "/#/uea", wait_until="networkidle")
        await pg.wait_for_timeout(900)
        passos = await pg.locator(".passo").count()
        check("roteiro UEA tem 26 passos", passos == 26, f"({passos})")
        check("roteiro UEA cita o art. 135", "art. 135" in (await pg.locator(".content").inner_text()))
        await pg.locator(".passo-check").first.click()
        await pg.wait_for_timeout(400)
        progresso = await pg.locator(".k-v").first.inner_text()
        check("progresso do roteiro registra o passo", "1 de 26" in progresso, f"({progresso})")

        # ---------- limpeza: exclui o contrato criado no teste ----------
        await pg.goto(BASE + "/#/contratos", wait_until="networkidle")
        await pg.wait_for_timeout(600)
        alvo = pg.locator("tr", has_text="teste automatizado").first
        if await alvo.count():
            await alvo.click()
            await pg.wait_for_selector(".verdict", timeout=9000)
            await pg.click("#btnEditar")
            await pg.wait_for_selector(".modal", timeout=5000)
            await pg.click("#btnExcluir")
            await pg.wait_for_timeout(1200)
        check("contrato de teste removido",
              await pg.locator("tr", has_text="teste automatizado").count() == 0)

        check("sem erro de página", len(erros) == 0, f"({erros})")
        await b.close()

asyncio.run(main())

print()
if falhas:
    print(f"✗ {len(falhas)} falha(s):")
    for f in falhas:
        print("   " + f)
    print(f"\n{ok} passaram, {len(falhas)} falharam")
    sys.exit(1)
print(f"✓ {ok} passaram, 0 falharam")
