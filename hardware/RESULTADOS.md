# Resultados medidos

Registrar aqui só o que foi **medido**: número, data e foto quando houver.

## Teste 1: foco e throw ratio do HY300
| Data | Distância lente→superfície | Largura da imagem | Nítido? | Throw ratio |
|---|---|---|---|---|
| | 60 cm | | | |
| | 50 cm | | | |
| | 46 cm | | | |

## Teste 2: leitura por baixo do vidro
Película: em cima / embaixo do vidro? ______  Altura do iPhone: ______

| Data | Tela projetada | Marcadores lidos / colados | Lado (px) | Foto |
|---|---|---|---|---|
| | preta | | | |
| | branca | | | |
| | mapa colorido | | | |

**12/12/2026, primeira foto real** (iPhone por cabo como câmera do Mac,
1920 × 1080, 30 fps; mapa claro do Mellon projetado; marcadores 01, 02, 03):
- Leitura direta: **0 de 3**. Os marcadores têm ≈ 95 px de lado (sobra
  tamanho), mas saem borrados e com pouco contraste através da película.
- Com o borrão desfeito por software (`visao/leitor.py`): **3 de 3** na mesma
  foto, ≈ 78 ms por quadro. Em 40 variações simuladas dessa foto: ID 03 40/40,
  ID 02 37/40, ID 01 27/40. Falta confirmar ao vivo.

**12/12/2026, segunda foto** (iPhone mais longe, marcador 03 na película da
esquerda): ao vivo **0 de 3**, 15 fps. Variando muito os ajustes sobre a foto,
só o 02 foi lido. Lado dos marcadores ≈ 60 px. Contraste do 03: 54,6 na
película da direita (foto 1) e 17,0 na da esquerda (foto 2). Conclusão: a
correção por software sozinha é frágil; testar a película **em cima** do vidro.

**12/12/2026, terceira foto: vidro virado, película EM CIMA** (marcador
encostado na película; iPhone na posição da segunda foto; luz ambiente
apagada): marcadores nítidos, lado ≈ 45 px. Ao vivo: ID 03 em **100%** e ID 01
em **93%** dos quadros. ID 02 não lido: está no reflexo da lente do projetor,
que agora aparece no vidro liso de baixo.
- Conclusão: **película em cima**. A correção de borrão foi retirada do leitor.
- Pendente: tirar o reflexo do vidro mudando a posição da câmera.
- ID 17 retirado de uso: manchas foram lidas como 17 em algumas análises.

**12/12/2026, quatro fotos com a câmera inclinada** (reflexo fora dos
marcadores): os 3 lidos juntos. IDs 02 e 03 em 93 a 100%; ID 01 de 3 a 83%.
- O 01 sai borrado em todas as fotos, mesmo com a câmera reta, enquanto o 03,
  igualmente longe, sai nítido. O Pedro confirmou que há marcadores
  **recuados dentro da base**. Regra: o marcador tem que encostar na película.
- Corrigir a perspectiva antes de ler não melhorou a leitura.

**12/12/2026, marcador 05 plano sobre a película** (sem base): 05, 02 e 03 em
**100%** dos quadros, 21 fps. O 01, recuado na base, não foi lido.

**12/12/2026, rotação do iPhone:** como câmera do Mac (Continuidade) a imagem
gira sozinha e não achamos como travar. Com o **Lantern + Bloqueio de
Orientação** parou de girar (RTSP, 720 × 1280).

**12/12/2026, primeira mesa completa** (`visao/mesa.py`): peça no vidro → token
no Roll20, funcionando (confirmado pelo Pedro). Registro: 6 colocações e 6
levantadas do marcador 05 (Goblin), na ordem. Só a película da direita.

Folga da grade marcada com cliques, medida no token projetado: **0 casa** no
comprimento e **0,28 casa (≈ 7 mm)** na altura, perto do centro da imagem.
Próximo passo: calibrar os cantos sozinho, com marcadores projetados.

**Calibração automática (tecla A), só em simulação:** 10 marcadores
projetados, erro de 0,2 mm na grade; com 3 cobertos por peças, o mesmo erro.
Falta medir na mesa real.

**12/12/2026, calibração automática na mesa real:** 10 de 10 marcadores, erro
interno de 0,04 casa (≈ 1 mm). Uma tentativa anterior leu 0 marcadores (causa
não identificada); a repetição funcionou. Os marcadores projetados foram lidos
nas duas películas.

**12/12/2026, película de novo EMBAIXO, para protegê-la:** o 05, plano sobre o
vidro, sai borrado e **não é lido**. Próxima opção de proteção: película em
cima com uma folha transparente fina sobre ela.

## Teste 3: caixa montada e calibrada
| Data | Calço | Largura da imagem projetada | Régua 4×4 confere? | Observações |
|---|---|---|---|---|
| 12/12/2026 | ? | **290 mm** (imagem inteira cabe na largura do vidro; borda vermelha visível) | sim | Mac em monitor estendido 1280 × 720 (antes estava espelhado em 1470 × 956). Altura da imagem ≈ 163 mm (16:9), passa ~3 mm do vidro em cima e embaixo. Área de jogo: **11 × 6 casas** de 1" (≈ 112 px por casa). |

## Verificações feitas no computador
- 12/12/2026: folha de marcadores gerada. Os 35 IDs (01–35) foram lidos
  corretamente na imagem da folha. A mesma folha espelhada gerou 3
  leituras com IDs falsos. Por isso a imagem da câmera não pode chegar
  espelhada. A câmera de baixo vê a face impressa de frente, então não
  espelha. Só um app em modo "selfie" espelharia.

## 2026-12-12 — Filme autoadesivo e visibilidade da grade

- Filme autoadesivo aplicado no vidro (informado pelo usuário; com bolhas e
  manchas): 01, 02, 03 e 05 lidas na foto. A 01 ainda aparece borrada.
- Calibração automática: uma com 8 marcadores (0,09 casa); depois duas
  recusas (0,11 e 0,12) e sucesso com 9 marcadores (0,05).
- Teste com a mesa: 6 colocações e 6 retiradas enviadas (peças 03 e 05), em
  ordem. O usuário relatou que deu tudo certo.
- Queixa: difícil ver o quadriculado a olho nu. Bridge 1.7.0 desenha uma grade
  reforçada só na janela da mesa (Preparação → Grade na mesa). Ainda não vista
  no projetor, nem medido o efeito dela na leitura dos marcadores.

## 2026-12-13 — Opção 3: peças sobre tela capacitiva (tablet)

Teste com `hardware/toque/` no tablet do Pedro:
- **Moeda:** só aparece quando alguém encosta o dedo nela. Ao soltar, o
  toque some.
- **Papel-alumínio:** o mesmo comportamento.
- Conclusão: peças **passivas** não são vistas por tela capacitiva quando
  ninguém as toca. A tela precisa do corpo da pessoa como "terra". A
  opção 3 **com película capacitiva** está descartada para peças paradas.
  Sobram, para a opção 3: moldura de toque **infravermelha**, que detecta
  qualquer objeto que bloqueie a luz (sem identidade), ou bases ativas com
  eletrônica (complexo).

## 2026-12-13 — O HY300 projeta centrado?

Teste do barbante: um barbante com peso, preso embaixo do vidro no centro
da imagem (moeda sobre a cruz da tela de ajuste), com o trapézio zerado.
- Distância lente → vidro: **61 cm**.
- O peso ficou **~2 cm** fora do centro da lente, para o lado de "baixo"
  da imagem.
- 2 cm em 61 cm é ~2°, da ordem do erro de deixar a cabeça exatamente reta.
  O HY300 é **praticamente centrado** (o BenQ curto teria a imagem ~30 cm
  para o lado).
- A conferir: com 61 cm e imagem de 290 mm, o throw ratio daria **~2,1**,
  bem acima do ~1,37 que o catálogo sugere. Pode haver zoom digital ou
  redução de imagem ativa no menu, ou a largura mudou. Medir a largura de
  novo.
- Medida de novo: A→B = **226 mm** → imagem de **452 mm** a 61 cm.
  **Throw ratio real do HY300 = 1,35**, igual ao do catálogo (~1,37). O
  "2,1" vinha da largura antiga de 290 mm, que era de outra montagem.
  A imagem (452 × 254 mm) é maior que o vidro (335 × 157) e a sobra vai
  para o teto. Na calibração do Mellon, a largura correta agora é **452 mm**.
