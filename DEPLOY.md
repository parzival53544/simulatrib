# Publicar no Render

O sistema de contratos (v3, pasta `sistema/`) roda no Render como **Web Service Node**.
Funciona porque o projeto não tem nenhuma dependência externa e usa só a biblioteca
padrão do Node 22 — inclusive o SQLite (`node:sqlite`).

> **Atenção:** o serviço `simulatrib` que já existe em `simulatrib.onrender.com` é o
> **site estático da v1** (simulador de regimes em `index.html`). Ele não é o sistema novo.
> O sistema novo é um **Web Service** separado, chamado `simulatrib-sistema`, que ficará em
> `https://simulatrib-sistema.onrender.com`. Os dois podem coexistir.

**Resumo do que o Render precisa:**

| Item | Como está no projeto |
|---|---|
| Porta | `process.env.PORT` (o Render injeta) — `server.js` já lê |
| Bind | `server.listen(PORT)` sem host → aceita conexão externa |
| Start | `node server.js`, a partir de `sistema/` |
| Build | nenhum (`dependencies: {}`) |
| Health check | `GET /` devolve 200 (o `index.html`) |
| Node | 22 (definido em `render.yaml`; `node:sqlite` exige ≥ 22.5) |
| Banco | SQLite em `sistema/data/simulatrib.db` (ou `SIMULATRIB_DB`) |

---

## Caminho A — Blueprint (recomendado, 2 minutos)

O `render.yaml` na raiz já descreve o serviço inteiro.

1. O código precisa estar no GitHub. Se ainda não estiver, veja **Enviar o código** abaixo.
2. Em **dashboard.render.com** → **New +** → **Blueprint**.
3. Escolha o repositório `simulatrib`. O Render lê o `render.yaml` e mostra o serviço `simulatrib` já configurado.
4. Clique em **Apply**. Em ~1 minuto o sistema está em `https://simulatrib-sistema.onrender.com`.

## Caminho B — Web Service manual

1. **New +** → **Web Service** → conecte o repositório.
2. Preencha:

| Campo | Valor |
|---|---|
| Name | `simulatrib-sistema` |
| Branch | `main` |
| Root Directory | `sistema` |
| Build Command | *(vazio)* |
| Start Command | `node server.js` |
| Instance Type | Free |

3. Em **Environment**, adicione `NODE_VERSION` = `22`.
4. **Create Web Service**.

---

## Atualizar uma versão já publicada

O Render redeploya sozinho a cada `git push` na branch `main`. Não há passo manual
no painel:

```bash
cd "C:/Users/Airton/Desktop/simulador tributário 3"
git status                      # conferir o que vai entrar
git add -A
git commit -m "descrição da mudança"
git push
```

Acompanhe em **dashboard.render.com** → `simulatrib-sistema` → aba **Events**:
aparece um evento `Deploy` em andamento e depois `live`. Em cerca de 1 minuto o
endereço já serve a versão nova (se o serviço estiver dormindo, a primeira
visita demora 30–60 s para acordar).

Para conferir se a versão nova subiu, force o navegador a ignorar cache
(`Ctrl+Shift+R`) — o servidor manda `no-cache` em `.js/.css/.html`, mas o
navegador pode manter a aba antiga aberta.

> **Atenção ao banco:** no plano gratuito o disco é efêmero. Todo deploy
> re-semeia o banco (7 perfis, 5 contratos de demonstração). Contratos ou
> parâmetros criados no site **se perdem a cada atualização**. Para preservar
> dados, veja "O que esperar do plano gratuito" abaixo.

## Enviar o código

```bash
cd "C:/Users/Airton/Desktop/simulador tributário 3"
git add -A
git commit -m "Sistema de contratos v3: autos do processo"
git push
```

O `.gitignore` já exclui `sistema/data/` — o banco local **não** vai para o repositório.
O Render re-semeia o banco na primeira subida.

---

## O que esperar do plano gratuito

- **Dorme após 15 min sem acesso.** A primeira visita seguinte demora 30–60 s para acordar; depois volta ao normal.
- **Disco efêmero.** A cada deploy ou restart o banco volta ao estado inicial (7 perfis, 5 contratos de demonstração). Qualquer contrato ou parâmetro criado no site se perde no próximo deploy. Para um ambiente de demonstração isso é aceitável — e até desejável.
- **Dados persistentes:** exige plano pago (Starter) + disco. Descomente as seções `disk` e `SIMULATRIB_DB` no `render.yaml` (o código já cria a pasta do caminho se não existir) e faça o Apply de novo.

## Acesso após publicar

As credenciais são as mesmas do ambiente local:

| Perfil | E-mail | Senha |
|---|---|---|
| Admin | `admin@simulatrib.com.br` | `Admin@2026` |
| Gestor | `gestor@simulatrib.com.br` | `Gestor@2026` |
| Contratada | `contratada@simulatrib.com.br` | `Contratada@2026` |

> **Importante:** são contas de demonstração com senha pública. Se o link circular,
> troque as senhas ou restrinja o acesso. O sistema não foi feito para dados reais
> em ambiente público sem essa troca.

---

## v1 — Simulador de regimes (arquivo único)

O `index.html` da raiz continua sendo um site estático independente. Para publicá-lo,
crie um **Static Site** separado apontando para o repositório com **Publish Directory** `.`
— mas atenção: isso publica o repositório inteiro, incluindo a pasta `sistema/`.
Se quiser só o simulador, copie `index.html` para um repositório próprio.
