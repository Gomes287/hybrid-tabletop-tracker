# Imagem centrada sobre a lente (como no HY300)

13/12/2026. O Pedro decidiu: a imagem centrada, com o projetor no meio e
apontando reto para cima, como o HY300 fez no protótipo, é o caminho.
Este documento diz como chegar a 1 m de imagem assim, numa mesa de 80 cm
e sem espelho.

## A conta que manda em tudo
Largura da imagem = (distância lente→vidro) ÷ throw ratio.
Com vidro a 80 cm e um projetor compacto deitado, de cabeça virada para
cima (lente a ~15 cm do chão), sobram **~65 cm** de distância:

| Throw ratio | Largura da imagem com 65 cm |
|---|---|
| 1,37 (HY300 atual, estimado) | 47 cm |
| 0,90 (HY300F) | 72 cm |
| 0,80 (HY300 Ultra) | 81 cm |
| 0,65 | 1,0 m |

Projetores com imagem centrada e distância de ~0,65 existem só na linha
profissional. Os compactos centrados ficam em 0,8–0,9.

## Antes de tudo: confirmar que o HY300 é mesmo centrado
O que parece centrado pode ser efeito do giro da cabeça ou da correção
automática de trapézio. É uma medida de 5 minutos no protótipo, com a tela
de ajuste projetada e a **correção automática de trapézio desligada**:
1. Com um prumo (um barbante com peso) ou um nível, marque no vidro o ponto
   **exatamente acima da lente**.
2. Meça a distância desse ponto até a **cruz branca** (centro da imagem),
   no sentido da largura e da altura.
3. Meça também a distância da lente até o vidro e a largura da imagem
   (throw ratio = distância ÷ largura).

Se o ponto cair na cruz (até ~1 cm), o HY300 é centrado de verdade e os
caminhos abaixo valem.

## Os três caminhos

### A. Um projetor compacto centrado, mais curto (o mais simples)
Exemplo: **Magcubic HY300 Ultra**. Throw ratio 0,80, 720p, 260 lúmens ANSI,
LED, ~0,5 kg, cerca de US$ 65 nos EUA.
- Imagem de **~0,8 m × 0,45 m** (≈ 31 × 17 casas), com o projetor no
  centro. Dá um cálice totalmente simétrico.
- O fabricante diz que a imagem mínima é 40" (~0,89 m). Mas o HY300 já
  focou 29 cm no protótipo, então o limite real deve ser menor. É preciso
  testar.
- **Contra:**
  - brilho. 260 lúmens espalhados em ~0,37 m² dão uma imagem cerca de
    6× mais escura que a do protótipo de hoje (por área);
  - 720p dá pixel de ~0,6 mm.
- **Teste barato:** comprar um e pôr no protótipo atual.

### B. Mosaico de 4 projetores compactos centrados (1 m com brilho)
Quatro projetores como o do caminho A, em 2 × 2, cada um cobrindo
**0,5 m × 0,28 m**:
- cada um precisa de só **~40 cm** de distância: cabe com folga;
- o brilho soma (4 × 260 lúmens) e a resolução também (2560 × 1440 no
  total);
- continua centrado e simétrico, com 4 projetores no meio e o feixe
  subindo reto;
- hardware barato.
- **Contra:**
  - alinhar 4 imagens e disfarçar as emendas;
  - 4 saídas de vídeo (o Mac precisaria de adaptadores);
  - 4 ventoinhas;
  - o Mellon teria de dividir a janela da mesa em 4 (pedido à sessão de
    software).
- **Teste:** comprar 2, testar a emenda lado a lado e só depois passar
  para 4.

### C. Projetor profissional com lente "zero offset" (o ideal, caríssimo)
A lente **Epson ELPLX02/02S** tem throw ratio 0,35 e offset zero, e serve
em projetores Epson Pro de 9.000–20.000 lúmens. Daria 1 m centrado a ~35
cm, com muito brilho.
- **Contra:** só a lente custa **US$ 6.200 (usada) a ~US$ 16.000 (nova)**.
  O projetor é grande, pesado e barulhento.
- Não vale para esta mesa.

## Recomendação
1. **Medir o HY300** (5 min, sem gastar nada) para confirmar que ele é
   centrado.
2. Se for, **comprar um HY300 Ultra** (ou similar com ~0,8) e testar no
   protótipo: foco a ~65 cm e se o brilho a ~0,8 m de imagem é aceitável.
3. Conforme o brilho:
   - bastou: caminho A, mesa de ~0,8 m de imagem;
   - escuro, ou se 1 m for indispensável: caminho B (mosaico), começando
     com 2.

## Fontes
- HY300 Ultra: <https://www.projectorcentral.com/magcubic-hy300_ultra.htm>
- HY300F: <https://www.projectorcentral.com/magcubic-hy300f.htm>
- HY300 Pro: <https://www.projectorcentral.com/Magcubic-HY300_Pro.htm>
- Optoma ML1080ST (1080p, 0,78, mas imagem mínima de 60"): <https://www.projectorcentral.com/optoma-ml1080st.htm>
- Brilho e giro do HY300: <https://howtotechinfo.com/magcubic-projector-review/>
- Epson ELPLX02: <https://www.projectorcentral.com/epson-elplx02-lens.htm>,
  <https://protechprojection.com/products/epson-ultra-short-throw-lens-elplx02s>,
  <https://www.bhphotovideo.com/c/product/1445487-REG/epson_v12h004x02_elplx02_ultra_short_throw.html>,
  <https://www.ebay.com/itm/178508862074>

## Películas de retroprojeção à venda no Brasil (pesquisa de 13/12/2026)
| Onde | O que | Ganho | Preço | Observação |
|---|---|---|---|---|
| Playtix | Amostra A4 "Dual White" | não informado | R$ 25 | sem adesivo próprio; 72% transparente; para vidro/acrílico |
| Playtix | Película para vitrine, rolo de 1,52 m cortado sob medida | 3,0 a 6,0 (versões) | sob consulta | a melhor pista para ganho alto; pedir amostra |
| Global Projetores | Nardelli NPR-152, branca, 1,52 m, por metro linear | não informado | — | **descontinuada** |
| Mercado Livre | "Adesivo de retroprojeção Vikuiti 3M" | não lido (site bloqueou) | — | procurar manualmente |

Próximo passo: pedir à Playtix amostras das versões de ganho alto
(perguntar o ganho de cada uma e se servem para projetor a ~60 cm, bem
perpendicular) e testar lado a lado com a película atual no protótipo.

Fontes: <https://www.playtix.com.br/loja/pelicula-de-retroprojec-o-invertida-dualwhite.html>,
<https://www.playtix.com.br/pelicula-projecao-invertida-para-vitrine/>,
<https://www.globalprojetores.com.br/pelicula-film-retro-projecao-bobina-altura-152-0-cm>,
<https://lista.mercadolivre.com.br/adesivo-de-retroproje%C3%A7%C3%A3o-vikuiti-pelicula-de-proje%C3%A7%C3%A3o-3m>

## Linha Magcubic (fabricante do HY300) comparada para a mesa (13/12/2026)
Fonte: ProjectorCentral (20 modelos). Imagem calculada para a lente a 61 cm
do vidro; o brilho é relativo ao protótipo atual (HY300 com 45 × 25 cm = 1,0).
Os lúmens são do fabricante e servem só para comparar.

| Modelo | Resolução | Lúmens | Throw | Imagem a 61 cm | Brilho relativo | Distância mínima de catálogo | Preço (EUA) |
|---|---|---|---|---|---|---|---|
| HY300 (atual) | 720p | ~200 | 1,35 (medido) | 45 cm | 1,0 | — | — |
| HY300 Ultra / X | 720p | 260 / 200 | 0,80 | 76 cm | ~0,45 | 70 cm ⚠ | US$ 65 / 46 |
| HY300F | 720p | 300 | 0,90 | 68 cm | ~0,6 | 70 cm ⚠ | US$ 36 |
| HY310X | **1080p** | 420 | 0,80 | 76 cm | ~0,7 | 107 cm ⚠⚠ | US$ 119 |
| HY320 NTV | 1080p | 500 | 1,10 | 55 cm | ~1,7 | 73 cm ⚠ | US$ 110 |
| X7 | 1080p | 1000 | 1,00 | 61 cm | ~2,7 | 91 cm ⚠ | US$ 285 |
| **HY450** | **1080p** | **900** | **0,60** | **~1,0 m** | **~0,9** | 100 cm ⚠⚠ | US$ 130 |

⚠ = o catálogo diz que ele não foca tão perto. O HY300 atual já focou mais
perto do que o catálogo sugere, mas isso precisa ser testado em cada modelo.
O HY450 tem "auto offset" e pode não ser centrado; também precisa ser testado.
Nenhum Magcubic tem lens shift óptico.
