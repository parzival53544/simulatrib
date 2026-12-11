"""Gera o index.html final: inlina CSS e JS no template, num único arquivo."""
import re
import pathlib

RAIZ = pathlib.Path(__file__).parent
SRC = RAIZ / "src"

def ler(nome):
    return (SRC / nome).read_text(encoding="utf-8")

tpl = ler("index.tpl.html")
css = ler("app.css")
data = ler("data.js")
engine = ler("engine.js")
ui = ler("ui.js")

saida = tpl.replace("/*__CSS__*/", css)
saida = saida.replace("/*__DATA__*/", data)
saida = saida.replace("/*__ENGINE__*/", engine)
saida = saida.replace("/*__UI__*/", ui)

# seguranca: nenhum placeholder sobrando
assert "/*__" not in saida, "placeholder nao substituido"

(RAIZ / "index.html").write_text(saida, encoding="utf-8")
kb = len(saida.encode("utf-8")) / 1024
print(f"index.html gerado — {kb:.1f} KB")
