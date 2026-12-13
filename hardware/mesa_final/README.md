# Mesa final: rascunho v1

![rascunho](rascunho_v1.svg)

Rascunho para discussão, não é projeto executivo. Base: projetor **BenQ
LK830ST** (4K) ou **LH830ST** (Full HD), ambos com o mesmo corpo. Ver
`../PESQUISA_PROJETOR.md`.

## Ideia
- **Projetor em pé, lente para cima, sob a borda do mestre.** Esses modelos
  jogam a imagem para um lado da lente (offset ~115%). Por isso ele não
  fica no centro: fica sob a borda, e a imagem se abre em direção aos
  jogadores.
- Lente a ~30 cm do chão e ~50 cm do vidro (vidro a 80 cm) → imagem de
  **1000 × 562 mm, 39 × 22 casas**. O zoom é fixo: a **prateleira
  regulável (±5 cm)** acerta o tamanho (±10 cm na largura).
- **Gabinete fechado** sob o vidro: protege o feixe dos joelhos, escurece o
  interior (bom para a câmera) e é a estrutura da mesa. Substitui a ideia
  de pilar central.
- **Aros:**
  - mestre: **390 mm**, a estação do mestre, com Mac, leitor NFC e espaço
    para os joelhos;
  - jogadores: **250 mm** nos outros três lados.
- Tamanho total: **≈ 1500 × 1200 mm**. Lugares: mestre num lado comprido,
  dois jogadores no outro lado comprido e um em cada ponta.
- **Câmera:** ao lado do projetor, sob o aro do mestre (posição a definir
  na escolha da câmera). O reflexo da lente no vidro cairia perto da lente,
  sob a madeira, fora da área de jogo.
- **Ventilação** obrigatória: entrada de ar embaixo e saída no alto do lado
  oposto.

## A confirmar com o aparelho na mão
- O offset real: onde a imagem começa em relação à lente.
- A posição da lente na face do projetor.
- O foco a ~50 cm.
- O calor com a lente para cima dentro do gabinete.
- Se 250 mm de aro bastam para os joelhos dos jogadores. Pode ser preciso
  aumentar, mas a área de jogo fica igual.

Para regenerar o desenho: `python3 hardware/mesa_final/gerar_rascunho.py`.
