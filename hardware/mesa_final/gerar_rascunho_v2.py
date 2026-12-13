"""Rascunho v2 da mesa final: conceito "cálice da luz".

O corpo segue o feixe do projetor: estreito embaixo, largo em cima.
Simétrico de frente; de lado, o perfil tem uma face quase reta (lado do
projetor) e outra inclinada. Medidas em mm. Gera rascunho_v2.svg.
"""
from pathlib import Path

TOP, SLAB = 800, 30            # topo do tampo, espessura do tampo
RIM = 120                      # aro igual nos quatro lados
GW, GD = 1000, 562             # área de jogo (vidro)
TW, TD = GW + 2 * RIM, GD + 2 * RIM   # tampo 1240 x 802
LENS_Z = 304
L = RIM - 90                   # lente ~9 cm antes da borda do vidro (offset ~115%)
STEM_W, STEM_Z = 380, 304      # haste: largura frontal e altura onde o cálice abre
BASE_W, BASE_Y0, BASE_Y1, BASE_H = 820, -40, 660, 30

STONE, EDGE, BODY, GLASS, BEAM = "#34363c", "#c9ccd3", "#26282c", "#8ec5f0", "#f2b630"

out = []
a = out.append
a('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 980" '
  'font-family="Helvetica, Arial, sans-serif" font-size="14">')
a('<rect width="1400" height="980" fill="#fff"/>')
a('<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" '
  'markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#666"/></marker></defs>')
a('<text x="40" y="44" font-size="22" font-weight="700" fill="#222">Mellon: rascunho v2, “cálice da luz”</text>')
a('<text x="40" y="68" fill="#666">Medidas em mm · o corpo tem a forma do feixe do projetor · '
  'projetor BenQ LK830ST/LH830ST, sem espelho</text>')

def dim_h(x0, x1, y, txt):
    a(f'<line x1="{x0}" y1="{y}" x2="{x1}" y2="{y}" stroke="#666" marker-start="url(#ar)" marker-end="url(#ar)"/>')
    a(f'<text x="{(x0+x1)/2}" y="{y-6}" text-anchor="middle" fill="#444">{txt}</text>')

def dim_v(x, y0, y1, txt):
    a(f'<line x1="{x}" y1="{y0}" x2="{x}" y2="{y1}" stroke="#666" marker-start="url(#ar)" marker-end="url(#ar)"/>')
    a(f'<text x="{x-8}" y="{(y0+y1)/2}" text-anchor="end" fill="#444">{txt}</text>')

# ---------------- VISTA DE FRENTE (do lado dos jogadores) ----------------
s = 0.5
fx, fy = 80 + TW * s / 2, 760           # centro x, chão
def F(x, z): return fx + x * s, fy - z * s
a(f'<text x="80" y="110" font-size="17" font-weight="700" fill="#222">1. De frente (simétrica)</text>')
g0 = F(-TW / 2 - 40, 0); g1 = F(TW / 2 + 40, 0)
a(f'<line x1="{g0[0]}" y1="{g0[1]}" x2="{g1[0]}" y2="{g1[1]}" stroke="#bbb" stroke-width="2"/>')
# base
b0 = F(-BASE_W / 2, BASE_H); b1 = F(BASE_W / 2, 0)
a(f'<rect x="{b0[0]}" y="{b0[1]}" width="{b1[0]-b0[0]}" height="{b1[1]-b0[1]}" rx="3" fill="{BODY}"/>')
# cálice: haste + taça
pts = [(-STEM_W / 2, BASE_H + 20), (-STEM_W / 2, STEM_Z), (-GW / 2 - 20, TOP - SLAB),
       (GW / 2 + 20, TOP - SLAB), (STEM_W / 2, STEM_Z), (STEM_W / 2, BASE_H + 20)]
a('<polygon points="' + " ".join(f"{F(x,z)[0]},{F(x,z)[1]}" for x, z in pts) + f'" fill="{BODY}"/>')
# vão de sombra entre haste e base
sg0 = F(-STEM_W / 2 + 15, BASE_H + 20); sg1 = F(STEM_W / 2 - 15, BASE_H)
a(f'<rect x="{sg0[0]}" y="{sg0[1]}" width="{sg1[0]-sg0[0]}" height="{sg1[1]-sg0[1]}" fill="{BODY}"/>')
# linha de mithril ao longo da taça
m0 = F(-STEM_W / 2, STEM_Z); m1 = F(-GW / 2 - 20, TOP - SLAB); m2 = F(GW / 2 + 20, TOP - SLAB); m3 = F(STEM_W / 2, STEM_Z)
a(f'<polyline points="{m0[0]},{m0[1]} {m1[0]},{m1[1]}" fill="none" stroke="{EDGE}" stroke-width="1.5"/>')
a(f'<polyline points="{m3[0]},{m3[1]} {m2[0]},{m2[1]}" fill="none" stroke="{EDGE}" stroke-width="1.5"/>')
# feixe (tracejado, por dentro)
lz = F(0, LENS_Z); e0 = F(-GW / 2, TOP - SLAB); e1 = F(GW / 2, TOP - SLAB)
a(f'<polygon points="{lz[0]},{lz[1]} {e0[0]},{e0[1]} {e1[0]},{e1[1]}" fill="{BEAM}" fill-opacity=".14" stroke="{BEAM}" stroke-dasharray="5 4"/>')
p0 = F(-140, 75); p1 = F(140, LENS_Z)
a(f'<rect x="{p0[0]}" y="{p1[1]}" width="{p1[0]-p0[0]}" height="{p0[1]-p1[1]}" fill="none" stroke="{BEAM}" stroke-dasharray="4 3"/>')
a(f'<circle cx="{lz[0]}" cy="{lz[1]}" r="4" fill="{BEAM}"/>')
# tampo
t0 = F(-TW / 2, TOP); t1 = F(TW / 2, TOP - SLAB)
a(f'<rect x="{t0[0]}" y="{t0[1]}" width="{t1[0]-t0[0]}" height="{t1[1]-t0[1]}" rx="2" fill="{STONE}"/>')
a(f'<line x1="{t0[0]}" y1="{t0[1]+1}" x2="{t1[0]}" y2="{t0[1]+1}" stroke="{EDGE}" stroke-width="2"/>')
gl0 = F(-GW / 2, TOP + 2); gl1 = F(GW / 2, TOP + 2)
a(f'<line x1="{gl0[0]}" y1="{gl0[1]}" x2="{gl1[0]}" y2="{gl1[1]}" stroke="{GLASS}" stroke-width="4"/>')
# legenda dentro
c = F(0, 560); a(f'<text x="{c[0]}" y="{c[1]}" text-anchor="middle" fill="#ddd">feixe por dentro</text>')
c = F(0, 190); a(f'<text x="{c[0]}" y="{c[1]}" text-anchor="middle" fill="#ddd" font-size="12">projetor</text>')
# cotas
d = F(-TW / 2, TOP + 80); d2 = F(TW / 2, TOP + 80); dim_h(d[0], d2[0], d[1], f"{TW}")
d = F(-GW / 2, TOP + 40); d2 = F(GW / 2, TOP + 40); dim_h(d[0], d2[0], d[1], f"área de jogo {GW}")
d = F(-STEM_W / 2, -60); d2 = F(STEM_W / 2, -60); dim_h(d[0], d2[0], d[1] + 22, f"haste {STEM_W}")
v = F(-TW / 2 - 30, 0); v2 = F(-TW / 2 - 30, TOP); dim_v(v[0], v[1], v2[1], "800")
k = F(-430, 450); a(f'<text x="{k[0]}" y="{k[1]}" text-anchor="middle" fill="#888" font-size="12">espaço</text>'
                    f'<text x="{k[0]}" y="{k[1]+15}" text-anchor="middle" fill="#888" font-size="12">para joelhos</text>')
k = F(430, 450); a(f'<text x="{k[0]}" y="{k[1]}" text-anchor="middle" fill="#888" font-size="12">espaço</text>'
                   f'<text x="{k[0]}" y="{k[1]+15}" text-anchor="middle" fill="#888" font-size="12">para joelhos</text>')

# ---------------- VISTA DE LADO (da ponta da mesa) ----------------
sx, sy = 930, 760
def S(y, z): return sx + y * s, sy - z * s
a(f'<text x="{sx-40}" y="110" font-size="17" font-weight="700" fill="#222">2. De lado (perfil)</text>')
g0 = S(-120, 0); g1 = S(TD + 60, 0)
a(f'<line x1="{g0[0]}" y1="{g0[1]}" x2="{g1[0]}" y2="{g1[1]}" stroke="#bbb" stroke-width="2"/>')
b0 = S(BASE_Y0, BASE_H); b1 = S(BASE_Y1, 0)
a(f'<rect x="{b0[0]}" y="{b0[1]}" width="{b1[0]-b0[0]}" height="{b1[1]-b0[1]}" rx="3" fill="{BODY}"/>')
near_top, far_top = RIM - 25, RIM + GD + 20
prof = [(-35, BASE_H + 20), (-35, STEM_Z), (near_top, TOP - SLAB), (far_top, TOP - SLAB),
        (105, STEM_Z), (105, BASE_H + 20)]
a('<polygon points="' + " ".join(f"{S(y,z)[0]},{S(y,z)[1]}" for y, z in prof) + f'" fill="{BODY}"/>')
q0 = S(105, STEM_Z); q1 = S(far_top, TOP - SLAB)
a(f'<line x1="{q0[0]}" y1="{q0[1]}" x2="{q1[0]}" y2="{q1[1]}" stroke="{EDGE}" stroke-width="1.5"/>')
ls = S(L, LENS_Z); n0 = S(RIM, TOP - SLAB); n1 = S(RIM + GD, TOP - SLAB)
a(f'<polygon points="{ls[0]},{ls[1]} {n0[0]},{n0[1]} {n1[0]},{n1[1]}" fill="{BEAM}" fill-opacity=".14" stroke="{BEAM}" stroke-dasharray="5 4"/>')
pp0 = S(-30, 75); pp1 = S(91, LENS_Z)
a(f'<rect x="{pp0[0]}" y="{pp1[1]}" width="{pp1[0]-pp0[0]}" height="{pp0[1]-pp1[1]}" fill="none" stroke="{BEAM}" stroke-dasharray="4 3"/>')
a(f'<circle cx="{ls[0]}" cy="{ls[1]}" r="4" fill="{BEAM}"/>')
t0 = S(0, TOP); t1 = S(TD, TOP - SLAB)
a(f'<rect x="{t0[0]}" y="{t0[1]}" width="{t1[0]-t0[0]}" height="{t1[1]-t0[1]}" rx="2" fill="{STONE}"/>')
a(f'<line x1="{t0[0]}" y1="{t0[1]+1}" x2="{t1[0]}" y2="{t0[1]+1}" stroke="{EDGE}" stroke-width="2"/>')
gl0 = S(RIM, TOP + 2); gl1 = S(RIM + GD, TOP + 2)
a(f'<line x1="{gl0[0]}" y1="{gl0[1]}" x2="{gl1[0]}" y2="{gl1[1]}" stroke="{GLASS}" stroke-width="4"/>')
d = S(0, TOP + 80); d2 = S(TD, TOP + 80); dim_h(d[0], d2[0], d[1], f"{TD}")
d = S(RIM, TOP + 40); d2 = S(RIM + GD, TOP + 40); dim_h(d[0], d2[0], d[1], f"{GD}")
k = S(-80, 620); a(f'<text x="{k[0]}" y="{k[1]}" text-anchor="middle" fill="#888" font-size="12">lado do</text>'
                   f'<text x="{k[0]}" y="{k[1]+15}" text-anchor="middle" fill="#888" font-size="12">projetor</text>')
k = S(560, 420); a(f'<text x="{k[0]}" y="{k[1]}" text-anchor="middle" fill="#888" font-size="12">joelhos</text>')
d = S(BASE_Y0, -60); d2 = S(BASE_Y1, -60); dim_h(d[0], d2[0], d[1] + 22, f"base {BASE_Y1-BASE_Y0}")

notes = [
 "• Tampo fino (30 mm) com aro igual de 120 mm nos quatro lados: 1240 × 802. Filete claro na borda (o \"mithril\").",
 "• De frente o cálice é simétrico: abre de uma haste de 38 cm até a largura do vidro, seguindo a luz.",
 "  Sobra espaço para os joelhos dos dois lados da haste.",
 "• De lado, uma face é quase reta (é onde o projetor fica: ele joga a imagem para um lado e não dá para centralizar)",
 "  e a outra é inclinada. Dos três lados confortáveis sentam os jogadores; no lado reto, sugestão: o mestre, um pouco afastado.",
 "• Base baixa e pesada (820 × 700), avançando para o lado dos jogadores, para a mesa não tombar quando alguém se apoiar.",
 "• A confirmar com o aparelho: posição exata da lente, foco a 50 cm, calor dentro da haste (precisa de ventilação).",
]
for i, n in enumerate(notes):
    a(f'<text x="40" y="{855+i*17}" font-size="13" fill="#333">{n}</text>')
a('</svg>')
Path(__file__).with_name("rascunho_v2.svg").write_text("\n".join(out))
print("ok")
