# Builds image specs + captions for Tue 8 - Sun 13 Dec 2026.
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = "https://robayerwealthlab.com"
def L(*items): return '<div class="list">' + ''.join(f'<div class="row"><div class="num">{i+1}</div><div>{t}</div></div>' for i,t in enumerate(items)) + '</div>'
def O(*items): return '<div class="opts">' + ''.join(f'<div class="opt"><b>{k}</b>{t}</div>' for k,t in items) + '</div>'
def S(*items): return '<div class="big">' + ''.join(f'<div class="stat"><div class="v">{v}</div><div class="l">{l}</div></div>' for v,l in items) + '</div>'
def P(t): return f'<div style="margin-top:40px">{t}</div>'
TAGS = "#RobayerWealthLab #FinancialLiteracy #Ghana"
