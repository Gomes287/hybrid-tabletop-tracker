# Alternativas à retroprojeção com projetor curto

13/12/2026. O Pedro pediu para sair da solução atual (projetor por baixo com
offset). Ele trouxe 2 ideias e pediu mais 3. Só pesquisa: nada comprado.

## Uma ideia que vale para todas: separar identidade e posição
Hoje a câmera faz duas coisas ao mesmo tempo: diz **qual** miniatura é (o ID
do marcador) e **onde** ela está. Não precisa ser assim:
- **Identidade:** um leitor NFC na área do mestre, que já estava no plano
  original. O jogador encosta a miniatura no leitor antes de pô-la na mesa.
- **Posição:** um sensor mais simples, que só precisa dizer "uma peça foi
  posta aqui" ou "foi levantada dali".

O movimento típico é "levantar e colocar", e isso ajuda. Várias opções
abaixo só ficam viáveis com essa separação.

## As 5 opções

### 1. Módulo de projeção (ideia do Pedro)
Um "motor óptico" DLP sem a carcaça de projetor, com placa HDMI, montado do
jeito que quisermos.
- **A favor:**
  - é pequeno;
  - dá para escolher a lente;
  - dá para usar **2 ou mais módulos lado a lado**, cada um cobrindo um
    pedaço da mesa. Cada um fica mais perto do vidro, e o brilho soma.
- **Contra:**
  - os módulos 1080p de referência da TI têm **100–300 lúmens**. Para 1 m,
    isso é escuro (o BenQ tem 4000);
  - os módulos também costumam ter offset;
  - vários módulos pedem emenda e alinhamento das imagens (blend) e várias
    saídas de vídeo;
  - é engenharia de produto: fornecedor OEM, refrigeração própria.
- **Veredito:** bom caminho para um produto em série, ruim para a nossa
  próxima mesa.

### 2. Tela transparente (ideia do Pedro)
Um painel **OLED transparente** deitado como tampo. A câmera, embaixo, enxerga
as bases **através** da tela. O resto do sistema de hoje continua.
- Exemplo real: LG 55EW5P-M, 55", Full HD, **~43% de transparência**, HDMI.
  Lista nos EUA: **~US$ 12.700**.
- **A favor:**
  - sem projetor, sem offset e sem película;
  - imagem com cor e contraste de OLED;
  - reaproveita a visão que já funciona (ArUco por baixo).
- **Contra:**
  - preço;
  - Full HD em 55" dá pixel de ~0,63 mm;
  - a câmera vê através de só ~40% da luz, misturada com a imagem;
  - risco de marca permanente (*burn-in*) com mapa parado por horas;
  - a câmera ainda pede ~50 cm de altura embaixo.
- **Veredito:** tecnicamente elegante, mas caro e com riscos de leitura
  não testados.

### 3. TV 4K deitada + sensor de toque (nova)
Uma **TV 4K de 43"** (≈ 95 × 54 cm, quase exatamente a nossa área de 1 m)
deitada como tampo, sob um vidro de proteção. A posição vem de uma **moldura
de toque** (infravermelho) ou de uma **película capacitiva**. A identidade
vem do NFC (ou de bases com padrão condutivo, em pesquisa).
- **A favor:**
  - **mesa fina** (~10–15 cm de tampo): parece uma mesa comum, sem cálice;
  - imagem muito clara e nítida (4K em 43" = pixel de ~0,25 mm);
  - TV é barata e fácil de trocar.
- **Contra:**
  - a posição sem câmera é o risco:
    - molduras infravermelhas confundem peças muito juntas;
    - telas capacitivas ignoram objetos parados depois de um tempo, um
      problema relatado em pesquisa;
  - bases com padrão condutivo ainda são tema de pesquisa;
  - a TV esquenta e precisa de ventilação.
- **Veredito:** a **melhor aparência e imagem** por um custo baixo. O risco
  está todo no sensor, e dá para testá-lo barato antes (ver abaixo).

### 4. Tudo por cima: projetor e câmera no teto ou num braço (nova)
Projetor e câmera acima da mesa, apontando para baixo. A mesa passa a ser
qualquer mesa, com um tampo claro e fosco.
- **A favor:**
  - mesa bonita e simples, até a mesa que você já tem;
  - sem película e sem vidro especial;
  - offset e distância deixam de ser problema (no teto há espaço).
- **Contra:**
  - **sombra** de mãos e de miniaturas sobre o mapa;
  - a câmera de cima vê o topo das miniaturas, não as bases. A posição sai
    da forma da peça e a identidade do NFC;
  - pede uma sala fixa (teto) ou um braço grande, e o braço pode ficar
    feio.
- **Veredito:** ótimo se existir uma **sala de jogo fixa**. Ruim para uma
  mesa que se move.

### 5. TV LCD sem a luz de fundo + câmera infravermelha por baixo (nova)
O painel LCD de uma TV deixa passar luz infravermelha. Os projetos de mesa
interativa caseiros (e o antigo Microsoft Surface) **separam o painel da luz
de fundo** e põem câmeras infravermelhas embaixo, que leem através do painel.
- **A favor:**
  - imagem de TV (clara, nítida, sem offset);
  - **reaproveita a nossa leitura por baixo**, com marcadores nas bases;
  - a câmera infravermelha não vê o mapa, o que elimina o reflexo e a
    mistura de imagem que tivemos.
- **Contra:**
  - desmontar a TV e refazer a iluminação de fundo de forma que deixe
    passar o infravermelho é **trabalho de laboratório**;
  - a luz de fundo também emite infravermelho e atrapalha;
  - a câmera ainda pede altura embaixo.
- **Veredito:** combina o melhor da TV com a visão que já funciona, mas é
  o caminho de construção mais difícil.

## Comparação

| | Aparência | Imagem | Ler as peças | Custo | Esforço |
|---|---|---|---|---|---|
| Hoje: BenQ por baixo | cálice, assimétrico | boa | **comprovado** | médio | médio |
| 1. Módulos | livre | fraca (brilho) | comprovado | médio | alto |
| 2. OLED transparente | ótima | ótima | a testar | **muito alto** | médio |
| 3. TV + toque + NFC | **ótima, fina** | **ótima** | **maior risco** | **baixo** | baixo |
| 4. Tudo por cima | ótima (mesa comum) | boa, com sombras | médio risco | médio | baixo |
| 5. TV + infravermelho por baixo | boa | ótima | provável | baixo | **muito alto** |

## Recomendação
Testar a **opção 3** primeiro, porque ela pode resolver aparência, imagem e
custo de uma vez, e o risco dela se testa barato:
1. **Teste do sensor sem comprar a TV:** num iPad ou tablet, pôr bases com 3
   pontos condutivos (fita de cobre e feltro condutivo). Medir se a tela
   reconhece a peça e se **continua vendo a peça parada** por vários
   minutos. Também dá para testar uma moldura infravermelha barata sobre
   qualquer monitor.
2. Se der certo, o Mellon recebe as posições pelo mesmo canal de hoje
   (PLACE/LIFT), com identidade por NFC ou pelo padrão da base.
3. Manter o BenQ por baixo (cálice) como plano B: ele já está comprovado.

## Fontes
- Módulos DLP (TI): <https://www.ti.com/tool/DLPDLCR3310EVM>,
  <https://www.ti.com/tool/dlpdlcr4710evm>, <https://ti.com/lit/dlpa078>
- OLED transparente LG 55EW5P-M: <https://solutions.lg.com/us/digital-signage/lg-55ew5p-m>,
  <https://www.lg.com/global/business/commercial-display/digital-signage-after/oled-signage/55ew5p-m/>,
  <https://www.shi.com/product/37147996/LG-Transparent-55EW5F-A>
- Peças sobre telas capacitivas: <https://www.instructables.com/Object-Interaction-With-Touchscreens>,
  <https://medium.com/swlh/building-your-own-interactive-touchscreen-table-with-object-recognition-768b663ccce8>,
  <https://hci.rwth-aachen.de/publications/thar2015a.pdf>,
  <https://www.medien.ifi.lmu.de/pubdb/publications/pub/steuerlein2022conductivefiducial/steuerlein2022conductivefiducial.pdf>
- LCD com câmera infravermelha: <https://hackaday.com/2009/06/07/lcd-multitouch>,
  <https://sigmusic.acm.illinois.edu/tacchi.html>,
  <https://www.evl.uic.edu/documents/kahler-tactiledesignchallenges-june2009.pdf>,
  <https://campar.in.tum.de/pub/echtler2009inverse/echtler2009inverse.pdf>
