# Mesa protótipo rústica: projeto v1

12/12/2026. Projeto inicial a partir do inventário do Pedro. **Os números
de óptica são estimativas** até o Teste 1 medir o projetor de verdade.

## 1. O que temos

| Item | Situação |
|---|---|
| Projetor | **HY300** (o modelo simples, não o Pro), com o Pedro |
| Vidro | 335 × 157 mm, com película de retroprojeção. Já mostra imagem legível |
| Montagem | Projetor **embaixo**, apontando reto para cima (90°) |
| Altura do vidro | **80 cm** (altura de mesa) |
| Câmera | iPhone (app Lantern, RTSP) por enquanto. Depois, câmera dedicada |
| Posição da câmera | Embaixo da mesa, inclinada, fora do feixe do projetor |
| Material | Compensado (espessura a confirmar: o projeto supõe **15 mm**) |
| Miniaturas | Bases redondas de **25 mm**, ainda sem marcador |

## 2. Óptica do HY300 (estimada)

Não achei ficha técnica do fabricante para o HY300 simples. Um catálogo
indica imagem de 40" a 1,2 m e de 130" a 4 m, resolução nativa 1280 × 720.
Isso dá **throw ratio ≈ 1,37** (distância ÷ largura da imagem).

**Risco nº 1:** o mesmo catálogo diz que a **distância mínima é 1,2 m**.
Na mesa de 80 cm, a lente fica a cerca de **60 cm** do vidro. Se o HY300
não focar tão perto, o projeto muda: espelho para dobrar o caminho, ou outro
projetor. O **Teste 1** resolve isso em 5 minutos, antes de cortar madeira.

### Distância × tamanho da imagem (throw ratio 1,37)

O projetor deitado com a cabeça virada para cima tem a lente a cerca de
16 cm da base dele. Ele fica sobre uma plataforma com folga de ar.

| Calço sob o projetor | Lente a | Distância até o vidro | Imagem (L × A) | Pixels por casa de 1" |
|---|---|---|---|---|
| 0 (só a folga de 3 cm) | 20,5 cm | 59,5 cm | 434 × 244 mm | 75 |
| 5 cm | 25,5 cm | 54,5 cm | 398 × 224 mm | 82 |
| 10 cm | 30,5 cm | 49,5 cm | 361 × 203 mm | 90 |
| 13,5 cm | 34 cm | 46 cm | **335 × 188 mm** (largura exata do vidro) | 97 |

Leitura:
- Em **qualquer** dessas alturas a imagem cobre o vidro inteiro (13 × 6
  casas). O que passa do vidro cai na madeira do tampo.
- Quanto mais perto, mais nítido e com mais pixels por casa, **se o foco
  deixar**. Começamos no calço 0 e subimos enquanto o foco aguentar.
- Mesmo no pior caso (75 px por casa) a imagem fica boa para um mapa.
- No Mellon, a calibração usa a **largura da imagem projetada** (por
  exemplo 434 mm), não a do vidro (335 mm). A régua 4×4 confere.

### Mesa final (registro para depois)
Com throw ratio 1,37, uma área de 1 m de largura pediria 1,37 m de distância.
Isso não cabe embaixo de uma mesa de 80 cm sem espelho. Para a mesa final o
projetor precisa de throw ratio ≤ 0,7, ou de um espelho. O protótipo serve
para validar todo o resto.

## 3. A caixa de compensado

Uma caixa de **60 cm de largura × 50 cm de profundidade × 80 cm de altura**.
Tem tampo com janela para o vidro, duas laterais, traseira e base. A
**frente fica aberta** para ventilação, para posicionar a câmera e para ver
o que acontece lá dentro.

```
         VISTA DE FRENTE (frente aberta)            VISTA DE LADO
   ┌──────────────[ vidro ]──────────────┐   ┌─────[vidro]────────┐ 80 cm
   │ tampo 600×500, janela 325×147        │   │ tampo               │
   │                                      │   │                     │
   │            \     |     /  feixe      │   │      \  |  /        │
   │             \    |    /              │   │  📱   \ | /     ○ ar│
   │              \   |   /               │   │ iPhone \|/    traseira
   │       📱       ┌─┴─┐                  │   │ ~30cm  ┌┴┐         │
   │   (iPhone      │HY │ cabeça p/ cima   │   │  alto  │ │         │
   │    na frente,  │300│                  │   │        └─┘ ○ cabos │
   │    inclinado)  └───┘ plataforma+calço │   │ frente   plataforma │
   └──────────────────────────────────────┘   └─────────────────────┘
```

### Lista de corte (compensado de 15 mm)

| Peça | Qtd | Medida (mm) | Observação |
|---|---|---|---|
| Tampo | 1 | 600 × 500 | Janela **325 × 147** no centro: furar os 4 cantos e cortar com tico-tico |
| Lateral | 2 | 500 × 781 | O tampo apoia em cima delas |
| Traseira | 1 | 570 × 781 | Entre as laterais. 1 furo Ø 50 embaixo (cabos) e 2 furos Ø 50 no alto (saída de ar quente) |
| Base | 1 | 570 × 485 | Entre as laterais, na frente da traseira |
| Plataforma do projetor | 1 | 200 × 200 | Sobre 4 tocos de 30 mm (folga de ar e passagem de cabo) |
| Calços | vários | 200 × 200 | Empilhar para subir o projetor (5 cm, 10 cm...) |
| Batentes do vidro | 4 | 15 × 15 × 365 (2) e 15 × 15 × 157 (2) | Colados no tampo, em volta do vidro |

- O vidro fica **por cima** do tampo, apoiado em 5 mm de borda de cada lado
  da janela. A face de cima do vidro fica a 80 cm do chão.
- Se a espessura do compensado não for 15 mm, ajuste as laterais e a
  traseira para que o vidro termine a 80 cm.
- **Pintar o lado de baixo do tampo de preto fosco** ajuda: menos luz
  rebatida chegando à câmera.
- A janela fica centrada. Assim o centro do vidro está a 25 cm da frente
  aberta, e a câmera cabe na frente sem entrar no feixe.

### Ventilação e cabos
- O ar entra pela frente aberta e o ar quente sai pelos furos do alto da
  traseira.
- Deixar pelo menos 5 cm livres em volta das grades do projetor.
- Energia e HDMI passam pelo furo de baixo da traseira e por baixo da
  plataforma.

## 4. A câmera (iPhone)

- **Onde:** na frente da caixa, a cerca de **30 cm do chão**, uns **20 cm à
  frente do centro do vidro**, inclinada uns **22°** para olhar o centro do
  vidro.
- Usar a **lente 1×** (a 0,5× entorta a imagem), **na horizontal**, com o
  lado comprido alinhado ao lado comprido do vidro.
- A essa distância (≈ 54 cm até o vidro), o vidro ocupa cerca de metade da
  largura da imagem e um marcador de 16 mm fica com **≈ 44 px de lado**.
  Bastam uns 20 px. Se quiser mais folga, suba o iPhone até ~40 cm.
- **Feixe:** perto do projetor o feixe tem só uns 5 a 8 cm de largura.
  Com o iPhone 20 cm à frente do eixo, ele fica longe do feixe.
- **Espelhamento:** a face impressa do marcador fica virada para o vidro,
  de frente para a câmera de baixo. Ela vê o marcador do jeito certo, então
  o programa **não** vira a imagem. Atenção só se o app da câmera espelhar
  a imagem (modo "selfie"): lido espelhado, o ArUco **inventa IDs errados**
  (vi 3 leituras falsas numa folha espelhada). Nesse caso, use `--espelhar`.

## 5. Marcadores nas miniaturas

- Folha pronta: `marcadores/folha_bases_25mm_ids_01_35.pdf`, gerada por
  `marcadores/gerar_folha_bases_25mm.py`.
- 35 marcadores (IDs 01–35), cada um de **16 mm** dentro de um círculo
  branco de **25 mm** com linha de corte.
- Imprimir **em 100%** (sem "ajustar à página"), em papel **fosco**. Medir a
  régua: tem que dar 100 mm.
- Colar **sob a base**, com o desenho virado para o vidro. A borda branca
  faz parte do marcador: não pinte nem corte.
- IDs **40–49** ficam reservados para referências da mesa (cantos e
  calibração). Mesmo dicionário dos scripts antigos (4×4_50).

## 6. Riscos a testar antes da marcenaria

1. **Foco perto:** o HY300 foca a 60 cm ou menos? (Teste 1)
2. **Ler através da película:** a câmera embaixo enxerga o marcador através
   da película. Se a película estiver **embaixo** do vidro, o marcador fica
   uns 4 mm acima dela e pode sair borrado. **Pedro: a película está colada
   em cima ou embaixo do vidro?**
3. **A projeção atrapalha a leitura:** o mapa projetado ilumina o marcador
   por baixo e muda o contraste conforme a cor do mapa. (Teste 2, com fundo
   preto, branco e mapa colorido)
4. **Reflexo do projetor:** o ponto brilhante da lente pode aparecer na
   imagem da câmera. A câmera inclinada ajuda a evitar.

**Caminho conhecido para a câmera dedicada**, se o risco 3 pesar: câmera
**infravermelha** com LEDs infravermelhos embaixo da mesa e filtro que só
deixa passar infravermelho. A câmera deixa de ver a projeção e só vê os
marcadores. É assim que mesas interativas desse tipo costumam funcionar. O
iPhone não serve para isso, porque bloqueia o infravermelho.

## 7. Testes, em ordem

### Teste 1: foco e tamanho da imagem (5 min, sem madeira)
1. Aponte o HY300 para uma parede ou para o teto.
2. Coloque a **lente a 60 cm** da superfície e ajuste o foco.
3. Anote se ficou nítido e meça a largura da imagem.
4. Repita a 50 cm e a 46 cm.
5. Throw ratio = distância ÷ largura. Anote em `RESULTADOS.md`.

### Teste 2: câmera por baixo, montagem provisória (30 min)
1. Apoie o vidro entre duas cadeiras ou pilhas de caixas, a qualquer altura
   em que o projetor foque (Teste 1).
2. Coloque o projetor embaixo, apontando para cima, e o iPhone embaixo,
   inclinado.
3. Imprima a folha e cole 3 marcadores em miniaturas, ou em moedas.
4. No Mac, rode:
   `python3 hardware/visao/teste_por_baixo.py rtsp://IP-DO-IPHONE:8554/live`
5. Projete três telas diferentes: **toda preta**, **toda branca** e **um mapa
   colorido**.
6. Para cada uma, anote quantos marcadores foram lidos e o "lado em px".
   Aperte **S** para salvar foto.

### Teste 3: montar a caixa e calibrar
1. Corte e monte a caixa (seção 3), com o projetor no calço 0.
2. Abra o Mellon.app: a janela da mesa vai para o projetor. Ajuste o foco.
3. Meça a largura da **imagem projetada**. Em Painel → Preparação →
   "Tamanho na mesa", informe essa largura e confira com a régua 4×4.
4. Suba os calços enquanto o foco aguentar e recalibre.

## 8. Pedidos futuros à sessão de software (ainda não feitos)
- **Máscara fora do vidro:** a imagem (≈ 434 × 244 mm) é maior que o vidro.
  Escurecer o que cai fora evita luz na madeira e reflexo na câmera.
- **`PLACE_TABLE` (col/linha da mesa):** combinar o formato antes de
  codificar o envio (ver handoff, seção 7).
- **Calibração automática (quando a câmera funcionar):** substitui a régua
  manual. Proposta:
  1. O Mellon projeta 4 marcadores ArUco (IDs 40–43) em pixels conhecidos.
     A câmera os vê e calcula a conversão "pixel da câmera → pixel do
     projetor".
  2. Para saber os **milímetros**, a câmera precisa de uma referência física
     de tamanho conhecido: um **cartão de calibração** impresso, com 4
     marcadores (IDs 44–47) a 100 mm uns dos outros, colocado sobre o vidro
     só durante a calibração.
  3. Comparando os dois, o sistema calcula a largura da imagem em mm e
     manda o valor ao Mellon, no lugar de digitar e conferir a régua.
  - Recalibrar só quando o projetor ou a câmera mexerem. Um botão
    "Calibrar mesa" no painel basta.
  - Precisa da sessão de software: a tela que projeta os marcadores e um
    jeito de receber a largura medida.

Medido em 12/12/2026: imagem de 290 mm de largura (régua 4×4 conferida),
11 × 6 casas. Ver `RESULTADOS.md`.
