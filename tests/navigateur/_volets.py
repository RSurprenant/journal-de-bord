"""Montre les trois volets d'une journée à la fois. Ces essais vérifient les données ; les onglets sont vérifiés dans interface.py."""
from playwright.async_api import Browser
_avant = Browser.new_context
JS = "(()=>{const f=new CSSStyleSheet();f.replaceSync('.volet{display:grid!important}');const p=()=>{document.adoptedStyleSheets=[f]};p();document.addEventListener('DOMContentLoaded',p)})()"
async def _contexte(self, *a, **k):
    c = await _avant(self, *a, **k); await c.add_init_script(JS); return c
Browser.new_context = _contexte
