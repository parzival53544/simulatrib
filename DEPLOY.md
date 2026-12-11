# 🚀 Onde hospedar o SimulaTrib

**Resposta curta:** sim, o **Render** serve — e é um dos casos mais simples que existem. O projeto é um **site estático**: um único `index.html` de 136 KB, sem backend, sem banco, sem build. Não precisa de Node, Python nem Docker.

> Já testei o arquivo servido por HTTP (status 200, zero erros de console) — é só subir.

---

## ⚠️ Antes de qualquer coisa: 3 regras

| Regra | Por quê |
|---|---|
| O arquivo **precisa** se chamar `index.html` | É o que o servidor entrega na raiz. Se renomear, a home dá 404 |
| **Não** precisa de build command | O HTML já vem pronto com CSS e JS embutidos |
| **Não** suba o `video.mp4` (21 MB) | Não faz parte do produto e consome banda. Já está no `.gitignore` |

Arquivos que criei para facilitar: `.gitignore` (bloqueia o vídeo) e `render.yaml` (configuração pronta do Render).

---

## 🅰️ Caminho A — Render com GitHub (recomendado)

### 1. Crie o repositório no GitHub

1. Acesse **github.com** → botão **+** (canto superior direito) → **New repository**
2. Nome: `simulatrib`
3. Marque **Public** (mais simples) ou Private (funciona também, mas exige autorizar o Render depois)
4. **Não** marque "Add a README file" — o projeto já tem um
5. **Create repository**

### 2. Envie os arquivos pelo terminal

No seu computador, abra o terminal na pasta do projeto e rode **na ordem** (troque `SEU-USUARIO`):

```bash
cd "C:/Users/Airton/Desktop/simulador tributário"

git init
git add .
git commit -m "SimulaTrib: simulador tributário LC 214/2025"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/simulatrib.git
git push -u origin main
```

> Se o Git pedir login, use um **Personal Access Token** do GitHub no lugar da senha (Settings → Developer settings → Personal access tokens → Tokens classic → escopo `repo`).

**Confira no GitHub:** devem aparecer `index.html`, `src/`, `tests/`, `README.md` — e o `video.mp4` **não** deve estar lá.

### 3. Crie o Static Site no Render

1. Acesse **dashboard.render.com** e faça login com o GitHub
2. Clique em **New +** → **Static Site**
3. **Connect a repository** → autorize o GitHub → escolha `simulatrib`
4. Preencha:

| Campo | Valor |
|---|---|
| **Name** | `simulatrib` (vira `simulatrib.onrender.com`) |
| **Branch** | `main` |
| **Root Directory** | *(deixe vazio)* |
| **Build Command** | *(deixe vazio)* |
| **Publish Directory** | `.` (um ponto — a raiz do repositório) |

5. **Create Static Site**

Em 30 a 60 segundos o site está no ar em:

```
https://simulatrib.onrender.com
```

### 4. (Opcional) Domínio próprio

1. No painel do serviço → **Settings** → **Custom Domains** → **Add Custom Domain**
2. Digite `simulador.seudominio.com.br` → **Save**
3. O Render mostra um registro **CNAME** para você criar no seu provedor de domínio (Registro.br, Cloudflare, GoDaddy…):

```
Tipo: CNAME
Nome: simulador
Valor: simulatrib.onrender.com
```

4. Aguarde a propagação (de minutos a algumas horas). O **HTTPS é automático e gratuito** — o Render emite o certificado sozinho.

### 5. Como atualizar depois

Qualquer `git push` na branch `main` republica sozinho em ~1 minuto:

```bash
# depois de editar src/ e rodar python build.py
git add .
git commit -m "ajuste no cálculo do Fator R"
git push
```

---

## 🅱️ Caminho B — sem Git, em 30 segundos (Netlify Drop)

Se você não quer mexer com repositório agora, o Netlify aceita **arrastar e soltar**:

1. Acesse **app.netlify.com/drop**
2. Arraste a **pasta** `simulador tributário` para a área indicada
3. Pronto — ele devolve uma URL tipo `https://random-name-123.netlify.app`
4. Para fixar o nome: **Site settings** → **Change site name**

Ótimo para mostrar rápido para um cliente. Para uso contínuo, o Render com Git é melhor (histórico, versões, atualização automática).

---

## 📊 Comparação rápida

| Serviço | Grátis | Dorme? | Precisa de Git? | Observação |
|---|---|---|---|---|
| **Render** | Sim, estático é grátis para sempre | **Não** (só serviços com backend dormem) | Sim | 100 GB/mês de banda, HTTPS e CDN inclusos |
| **Netlify** | Sim | Não | Não (arrasta e solta) | O mais rápido para publicar |
| **Cloudflare Pages** | Sim | Não | Opcional | Banda ilimitada; tende a ser o mais rápido no Brasil |
| **GitHub Pages** | Sim | Não | Sim | Grátis e simples, mas sem CDN tão bom |
| **Vercel** | Sim | Não | Sim | Ótimo, mas feito para frameworks JS |

**Para o seu caso:** Render ou Cloudflare Pages. Se o público for 100% brasileiro e velocidade importar, o Cloudflare Pages leva vantagem por ter pontos de presença no Brasil.

---

## ✅ Checklist pós-deploy

Teste estes cinco pontos na URL publicada:

- [ ] A página abre e mostra "Simples Nacional" no cartão verde
- [ ] As 5 abas funcionam (Panorama, Comparativo, Reforma, Memória, Plano)
- [ ] Mover o slider de faturamento muda o número grande
- [ ] O botão **PDF** abre a caixa de impressão
- [ ] O botão **Compartilhar** copia um link com `#s=...` — abra em outra aba e o cenário deve voltar igual

---

## 🔒 Duas observações honestas

**1. O simulador é público.** Qualquer pessoa com o link acessa. Não há login. Se for usar com dados reais de clientes, lembre que o cenário vai embutido na URL ao compartilhar — razão social incluída. Para uso profissional, vale publicar em URL não óbvia ou proteger com senha (Netlify e Cloudflare Pages oferecem isso no plano pago).

**2. Os dados não saem do navegador.** Não há backend, não há analytics, não há requisição externa. O que o usuário digita fica no `localStorage` do próprio aparelho. Isso é bom para privacidade — e significa que não existe "banco de dados de simulações" para consultar depois.
