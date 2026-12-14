# Rascunho v1 da mesa final com BenQ LK830ST/LH830ST (medidas em mm)
s = 0.5
TOP = 800; GL = 8; L = 300; LENS_Z = 304; PB = 75
Y_IMG0, Y_IMG1 = 390, 952
RIM_P = 250; DEPTH = Y_IMG1 + RIM_P
X_GLASS0, X_GLASS1 = 250, 1250; WIDTH = 1500
out = []
a = out.append
a('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1080" font-family="Helvetica, Arial, sans-serif" font-size="13">')
a('<rect width="1400" height="1080" fill="#fff"/>')
a('<defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#333"/></marker></defs>')
a('<text x="30" y="34" font-size="20" font-weight="700">Mellon: rascunho v1 da mesa final (BenQ LK830ST/LH830ST, sem espelho)</text>')
a('<text x="30" y="56" fill="#555">Medidas em mm · rascunho, não é projeto executivo · offset e posição da lente a confirmar com o aparelho</text>')

# ---------- VISTA LATERAL ----------
ox, oy = 70, 560
def P(y, z): return ox + y * s, oy - z * s
a('<text x="60" y="92" font-size="16" font-weight="700">1. Vista lateral (corte no meio da mesa)</text>')
x0, yf = P(-60, 0); x1, _ = P(DEPTH + 60, 0)
a(f'<line x1="{x0}" y1="{yf}" x2="{x1}" y2="{yf}" stroke="#333" stroke-width="2"/>')
bx0, by0 = P(240, 778); bx1, by1 = P(Y_IMG1, 0)
a(f'<rect x="{bx0}" y="{by0}" width="{bx1-bx0}" height="{by1-by0}" fill="#eef1f5" stroke="#555" stroke-width="1.5"/>')
gl_ = P(720, 180); a(f'<text x="{gl_[0]}" y="{gl_[1]}" text-anchor="middle" fill="#555">gabinete fechado,</text><text x="{gl_[0]}" y="{gl_[1]+16}" text-anchor="middle" fill="#555">escuro por dentro</text>')
for y0, y1 in ((0, Y_IMG0), (Y_IMG1, DEPTH)):
    rx, ry = P(y0, TOP); rx2, ry2 = P(y1, TOP - 22)
    a(f'<rect x="{rx}" y="{ry}" width="{rx2-rx}" height="{ry2-ry}" fill="#c8a16a" stroke="#6b4e22"/>')
gx, gy = P(Y_IMG0, TOP); gx2, gy2 = P(Y_IMG1, TOP - GL)
a(f'<rect x="{gx}" y="{gy}" width="{gx2-gx}" height="{gy2-gy}" fill="#9fd3ff" stroke="#2a6fa8"/>')
a(f'<text x="{(gx+gx2)/2}" y="{gy-8}" text-anchor="middle" fill="#2a6fa8">vidro + película em cima</text>')
lx, lz = P(L, LENS_Z); f0 = P(Y_IMG0, TOP - GL); f1 = P(Y_IMG1, TOP - GL)
a(f'<polygon points="{lx},{lz} {f0[0]},{f0[1]} {f1[0]},{f1[1]}" fill="#ffd60a" fill-opacity=".35" stroke="#e0a800"/>')
fx, fy = P(660, 600); a(f'<text x="{fx}" y="{fy}" fill="#9a7400">feixe</text>')
sx, sy = P(200, PB); sx2, sy2 = P(420, PB - 15)
a(f'<rect x="{sx}" y="{sy}" width="{sx2-sx}" height="{sy2-sy}" fill="#c8a16a" stroke="#6b4e22"/>')
px, py = P(240, LENS_Z); px2, py2 = P(361, PB)
a(f'<rect x="{px}" y="{py}" width="{px2-px}" height="{py2-py}" fill="#555" stroke="#222"/>')
a(f'<circle cx="{lx}" cy="{lz}" r="5" fill="#ffd60a" stroke="#222"/>')
a(f'<text x="{px2+8}" y="{(py+py2)/2-6}">projetor em pé,</text><text x="{px2+8}" y="{(py+py2)/2+10}">lente para cima</text>')
a(f'<text x="{sx2+6}" y="{sy+12}" fill="#6b4e22">prateleira regulável ±5 cm</text>')
cx, cy = P(318, 345)
a(f'<rect x="{cx-9}" y="{cy-14}" width="18" height="13" fill="#fff" stroke="#c0392b" stroke-dasharray="3 2" stroke-width="1.5"/>')
a(f'<text x="{cx+14}" y="{cy-4}" fill="#c0392b" font-size="12">câmera, ao lado (ver vista de cima)</text>')

def vdim(y, z0, z1, txt):
    x, ya = P(y, z0); _, yb = P(y, z1)
    a(f'<line x1="{x}" y1="{ya}" x2="{x}" y2="{yb}" stroke="#333" marker-start="url(#ar)" marker-end="url(#ar)"/>')
    a(f'<text x="{x-6}" y="{(ya+yb)/2}" text-anchor="end">{txt}</text>')
vdim(-25, 0, TOP, "800")
vdim(215, LENS_Z, TOP - GL, "≈ 496")
vdim(215, PB, LENS_Z, "229")

def hdim(z, y0, y1, txt):
    xa, yy = P(y0, z); xb, _ = P(y1, z)
    a(f'<line x1="{xa}" y1="{yy}" x2="{xb}" y2="{yy}" stroke="#333" marker-start="url(#ar)" marker-end="url(#ar)"/>')
    a(f'<text x="{(xa+xb)/2}" y="{yy-5}" text-anchor="middle">{txt}</text>')
hdim(860, 0, Y_IMG0, "aro do mestre 390")
hdim(860, Y_IMG1, DEPTH, "aro 250")
hdim(860, Y_IMG0, Y_IMG1, "área de jogo 562")
t1 = P(15, 330); a(f'<text x="{t1[0]}" y="{t1[1]}" fill="#555">joelhos do</text><text x="{t1[0]}" y="{t1[1]+15}" fill="#555">mestre</text>')
t2 = P(968, 330); a(f'<text x="{t2[0]}" y="{t2[1]}" fill="#555">joelhos</text><text x="{t2[0]}" y="{t2[1]+15}" fill="#555">jogadores</text>')
v1 = P(560, 30); a(f'<text x="{v1[0]}" y="{v1[1]}" fill="#2a6fa8">≋ entrada de ar</text>')
v2 = P(940, 700); a(f'<text x="{v2[0]}" y="{v2[1]}" fill="#2a6fa8" text-anchor="end">saída de ar ≋</text>')
m1 = P(0, -55); a(f'<text x="{m1[0]}" y="{m1[1]}" font-weight="700">◀ lado do MESTRE</text>')
m2 = P(DEPTH, -55); a(f'<text x="{m2[0]}" y="{m2[1]}" font-weight="700" text-anchor="end">lado dos JOGADORES ▶</text>')

# ---------- VISTA DE CIMA ----------
tx, ty, t = 760, 150, 0.38
def T(x, y): return tx + x * t, ty + y * t
a(f'<text x="{tx}" y="92" font-size="16" font-weight="700">2. Vista de cima</text>')
x0, y0 = T(0, 0); x1, y1 = T(WIDTH, DEPTH)
a(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="#e3c89a" stroke="#6b4e22" stroke-width="1.5"/>')
g0 = T(X_GLASS0, Y_IMG0); g1 = T(X_GLASS1, Y_IMG1)
a(f'<rect x="{g0[0]}" y="{g0[1]}" width="{g1[0]-g0[0]}" height="{g1[1]-g0[1]}" fill="#9fd3ff" stroke="#2a6fa8" stroke-width="1.5"/>')
cell = 25.4
for i in range(1, 40):
    xx = T(X_GLASS0 + i * cell, 0)[0]
    a(f'<line x1="{xx}" y1="{g0[1]}" x2="{xx}" y2="{g1[1]}" stroke="#2a6fa8" stroke-opacity=".18"/>')
for j in range(1, 23):
    yy = T(0, Y_IMG0 + j * cell)[1]
    if yy < g1[1]:
        a(f'<line x1="{g0[0]}" y1="{yy}" x2="{g1[0]}" y2="{yy}" stroke="#2a6fa8" stroke-opacity=".18"/>')
mx, my = (g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2
a(f'<text x="{mx}" y="{my}" text-anchor="middle" font-weight="700" fill="#1d4f7a">área de jogo 1000 × 562</text>')
a(f'<text x="{mx}" y="{my+18}" text-anchor="middle" fill="#1d4f7a">39 × 22 casas de 1"</text>')
c0 = T(230, 240); c1 = T(1270, Y_IMG1)
a(f'<rect x="{c0[0]}" y="{c0[1]}" width="{c1[0]-c0[0]}" height="{c1[1]-c0[1]}" fill="none" stroke="#555" stroke-dasharray="6 4"/>')
p0 = T(610, 240); p1 = T(889, 361)
a(f'<rect x="{p0[0]}" y="{p0[1]}" width="{p1[0]-p0[0]}" height="{p1[1]-p0[1]}" fill="#555"/>')
lc = T(750, 300); a(f'<circle cx="{lc[0]}" cy="{lc[1]}" r="5" fill="#ffd60a" stroke="#222"/>')
a(f'<text x="{p0[0]-6}" y="{p0[1]+30}" font-size="12" text-anchor="end">projetor (por baixo)</text>')
cc = T(1000, 300)
a(f'<rect x="{cc[0]-8}" y="{cc[1]-6}" width="16" height="12" fill="#fff" stroke="#c0392b" stroke-width="1.5"/>')
a(f'<text x="{cc[0]+12}" y="{cc[1]+4}" fill="#c0392b" font-size="12">câmera (a definir)</text>')
e = T(750, 110)
a(f'<text x="{e[0]}" y="{e[1]}" text-anchor="middle" font-weight="700">estação do MESTRE</text>')
a(f'<text x="{e[0]}" y="{e[1]+16}" text-anchor="middle" fill="#555">Mac · leitor NFC · anotações</text>')
d = T(1270, Y_IMG1); a(f'<text x="{d[0]}" y="{d[1]+14}" fill="#555" font-size="12" text-anchor="end">tracejado = gabinete por baixo</text>')
for (x, y) in ((550, DEPTH + 90), (950, DEPTH + 90), (-90, 670), (WIDTH + 90, 670)):
    p = T(x, y); a(f'<circle cx="{p[0]}" cy="{p[1]}" r="14" fill="#fff" stroke="#333"/><text x="{p[0]}" y="{p[1]+4}" text-anchor="middle" font-size="11">J</text>')
p = T(750, -80); a(f'<circle cx="{p[0]}" cy="{p[1]}" r="14" fill="#333"/><text x="{p[0]}" y="{p[1]+4}" text-anchor="middle" font-size="11" fill="#fff">M</text>')
A = T(0, DEPTH + 190); B = T(WIDTH, DEPTH + 190)
a(f'<line x1="{A[0]}" y1="{A[1]}" x2="{B[0]}" y2="{B[1]}" stroke="#333" marker-start="url(#ar)" marker-end="url(#ar)"/>')
a(f'<text x="{(A[0]+B[0])/2}" y="{A[1]+16}" text-anchor="middle">1500 de largura × ≈ 1200 de profundidade</text>')

notes = ["Como funciona:",
 "• O projetor fica EM PÉ, com a lente para cima, sob a borda do mestre. Esse modelo joga a imagem para um lado",
 "  da lente (offset ~115%): a imagem começa ~9 cm além da lente e termina ~65 cm além dela.",
 "• Lente a ~30 cm do chão e ~50 cm do vidro → imagem de 1 m. A prateleira sobe/desce ±5 cm (±10 cm na largura da imagem).",
 "• O gabinete fechado embaixo do vidro protege o feixe dos joelhos e escurece o interior (melhor para a câmera).",
 "• Joelhos: o mestre usa o aro largo (390 mm); os jogadores, os aros de 250 mm.",
 "• O reflexo da lente no vidro cairia perto da lente, sob o aro de madeira: fora da área de jogo.",
 "• Ventilação obrigatória: entrada embaixo, saída no alto do lado oposto (o projetor gasta algumas centenas de watts)."]
for i, n in enumerate(notes):
    w = ' font-weight="700"' if i == 0 else ''
    a(f'<text x="60" y="{900+i*21}"{w}>{n}</text>')
a('</svg>')
open(__import__("pathlib").Path(__file__).with_name("rascunho_v1.svg"), "w").write("\n".join(out))
print("ok")
