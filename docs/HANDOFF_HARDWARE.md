# Mellon — handoff para a sessão de HARDWARE (mesa protótipo)

Atualizado em 12/12/2026. Escrito pela sessão de software para abrir uma
sessão paralela dedicada ao hardware. **Leia inteiro antes de mexer em
qualquer coisa.**

## 1. O projeto em uma frase
Mesa híbrida de RPG: 4 jogadores presenciais movem **miniaturas físicas**
sobre um **mapa projetado** num vidro; 2 jogadores remotos jogam no
**Roll20**. O Mellon mantém mesa física e Roll20 sincronizados.

## 2. Quem é quem
- **Pedro** orienta o produto e não é programador. Explique em português
  simples, sem jargão. Ele autorizou o Claude a commitar, dar push, revisar e
  dar merge.
- **Sessão de software** (a outra): é dona de `mellon/`, `app/`, `spikes/` e
  do `Mellon.app`.
- **Esta sessão (hardware)**: projeto físico da mesa protótipo, projetor,
  vidro, câmera e leitura das miniaturas (visão computacional). Trabalhe em
  **`hardware/`** (pasta nova) e nos protótipos de visão. **Não edite
  `mellon/` nem `app/`**: peça a mudança à sessão de software, descrevendo o
  que precisa.
- Use sempre uma branch própria (`hw-...`) e um PR. Nunca trabalhe direto na
  `main`.

## 3. Estado do software (pronto e validado)
- **Mellon.app** (macOS, Electron) abre:
  - a janela **Mellon** em tela cheia, com o painel à esquerda e o Roll20 do
    mestre à direita;
  - a **janela da mesa**, que vai para o projetor (tela cheia automática no
    segundo monitor). Ela mostra só o mapa, sem a interface do Roll20.
- Os logins persistem, a campanha é lembrada e a ponte com o Roll20 é
  injetada automaticamente.
- **Sincronização nos dois sentidos**, com latência de cerca de 22 ms. Teste
  de 20 minutos: 793 ciclos, 0 falhas. Recupera sozinha de queda de rede.
- **Regra de produto: o Roll20 vence e a mesa sinaliza.** Se o token mudar no
  Roll20, a projeção desenha um anel dourado no destino e um X vermelho onde a
  miniatura está. Os jogadores movem a peça; o Mellon nunca move objetos
  físicos.
- **Calibração física já implementada**: largura da imagem projetada (mm),
  tamanho da casa (mm, padrão 25,4 = 1 polegada), régua 4×4 desenhada na mesa
  e ajuste fino de ±0,5%. Está em Painel → Preparação → "Tamanho na mesa".
- **Simulador**: hoje faz o papel da mesa física, até a câmera existir.
- Guias: `COMO_USAR.md` (usuário), `mellon/README.md` e `app/README.md`
  (técnico).

## 4. Protótipo de teste definido pelo Pedro
- **Vidro de 335 mm × 157 mm**, cerca de 2,13:1.
- A calibração já está em 335 mm de largura, o que dá cerca de **13 × 6 casas**
  de 1 polegada.
- **Atenção:** um projetor comum é 16:9 (cerca de 1,78:1). Se a imagem cobrir
  a largura do vidro, sobra altura (cerca de 188 mm para 157 mm de vidro). Se
  cobrir a altura, falta largura (cerca de 279 mm). Decidir e medir a
  **imagem projetada**, não o vidro, ao calibrar. Uma máscara para escurecer o
  que cai fora do vidro pode ser pedida à sessão de software.

## 5. Decisões de hardware herdadas (do handoff original)
São decisões de produto, não requisitos já validados.
- Mesa final:
  - pilar central único para motor, hardware e projetor; evitar espelhos no
    caminho óptico se possível;
  - área digital proposta de cerca de 1 m de largura;
  - já foi explorado um projetor de throw ratio 0,8 (ex.: HY300 Pro), sem
    escolha definitiva.
- **Primeiro testar com protótipo rústico**, antes de marcenaria ou vidro
  definitivo.
- Linguagem visual: inspiração **abstrata** nas Portas de Durin (pedra polida,
  mithril), sem reprodução literal.
- Já houve estudos de película de projeção traseira; a escolha não está
  concluída.
- **Identidade das miniaturas:**
  - um leitor NFC fica na área do mestre: ele lê a miniatura e escolhe o
    token;
  - existe a ideia de uma "bandeja de desconexão NFC", ainda conceito;
  - o movimento típico é **levantar e colocar** (não arrastar).

## 6. Visão computacional: o que já existe
- Na raiz do repo: `tracker.py`, `multi_tracker.py`, `camera_test.py`,
  `gerar_aruco.py`, `gerar_folha_aruco.py`, `aruco_*.png`, `requirements.txt`.
  Também pode haver código em `~/mini-tracker`.
- Já demonstrado:
  - ArUco com OpenCV;
  - iPhone como câmera RTSP (app Lantern), câmera superior, superfície
    transparente;
  - 11 marcadores simultâneos, com marcadores de cerca de 23 mm (não é um
    mínimo universal).
- **Não comprovado ainda:**
  - homografia estável e conversão para casas da grade;
  - eventos de levantar/colocar e debounce;
  - oclusão e reentrada;
  - IDs duplicados (precisam ser únicos ou resolvidos por camada de
    identidade).
- Cadeia a validar: `ArUco ID + centro (X,Y) → homografia (4 referências) →
  coordenada física → casa/footprint → evento → Mellon`.

## 7. CONTRATO entre hardware e software (o mais importante)
O Mellon recebe eventos por WebSocket local, no mesmo canal que o simulador
usa:
```
ws://127.0.0.1:8765/ui
{"type":"PLACE","miniatureId":"mini-001","gridX":12,"gridY":6}   // peça colocada numa casa
{"type":"LIFT","miniatureId":"mini-001"}                         // peça levantada (na mão)
```
- `miniatureId`: identidade estável da peça (ex.: ID ArUco ou NFC mapeado
  para `mini-NNN`). O vínculo peça→token é feito no painel (aba
  Miniaturas).
- Mandar o mesmo PLACE repetido é seguro: é idempotente e gera zero comandos
  extras. Mesmo assim, aplique debounce na visão: só emita PLACE quando a peça
  estiver parada.
- **Casas da mesa (implementado em 12/12, bridge 1.5.0):** a câmera enxerga
  casas do vidro, então envie
  `{"type":"PLACE_TABLE","miniatureId":"mini-001","col":3,"row":2}`. A casa
  (0,0) é o **canto superior esquerdo da imagem projetada**. O Mellon alinha
  a imagem para que cada casa da mesa coincida com uma casa do Roll20 e
  converte sozinho, mesmo depois de mover a câmera da mesa.
  - Validado ao vivo: casa (0,0) começou no pixel (0,0) da projeção e casa
    (12,2) em (1010,168), sendo esperado (1010,168).
  - Uma casa fora da imagem (ex.: col 13 num vidro de 13 colunas) volta como
    `ERROR INVALID_TABLE_CELL`.
  - Sem calibração ou sem a janela da mesa conectada, volta
    `ERROR NO_TABLE_ORIGIN`.
  - O tamanho da grade visível (`cols`, `rows`) está no estado do hub:
    `STATE.calibration.display.origin`.
- **Centralizar a mesa num token:** o painel tem ◎ em cada miniatura (aba
  Miniaturas) e, na aba Jogo, a lista "◎ Centralizar" com qualquer token da
  página. Por WebSocket: `{"type":"CENTER_TABLE","tokenId":"…"}`.
- **Marcadores de calibração (bridge 1.6.0):** `{"type":"SHOW_MARKERS",
  "markers":[{"x","y","size","bits"}]}` cobre a mesa de branco e desenha os
  marcadores; x, y e size são frações da **largura** da imagem. Lista vazia
  apaga, e some sozinho em 30 s. Usado pela tecla A de `hardware/visao/mesa.py`.
- Miniaturas maiores (2×2, 3×3, 4×4): a casa enviada é a **superior
  esquerda**.
- O hardware nunca fala direto com o Roll20.

## 8. Contrato do Roll20 (não mudar)
- `effectiveCellSize = 70 × snapping_increment`. Só grade quadrada.
- Posição canônica: canto superior esquerdo + footprint de 1×1 a 4×4.
- Tokens de jogadores remotos não têm miniatura física: os presenciais os
  representam à mão, se quiserem.

## 9. Primeiros passos sugeridos para esta sessão
1. Inventário com o Pedro: projetor (modelo, resolução, throw ratio),
   distância possível até o vidro, película, câmera disponível (iPhone, USB?),
   suporte/estrutura.
2. Desenhar o protótipo rústico: projetor sob ou sobre o vidro, câmera e
   iluminação. Calcular distância e tamanho de imagem pelo throw ratio.
3. Projetar com o Mellon.app (janela da mesa no projetor) e calibrar com a
   régua.
4. Visão: homografia com 4 marcadores fixos nos cantos do vidro, depois
   ArUco → casa da mesa → PLACE/LIFT no WebSocket (testar no lugar do
   simulador).

## 10. Coisas a não fazer
- Não digitar senhas do Pedro (ele mesmo faz login).
- Não commitar segredos, `mellon-data/` nem `MELLON_HANDOFF_CLAUDE.md`.
- Não assumir hardware comprado ou desempenho óptico sem confirmação.
- Ao terminar algo, registre o resultado medido (números, fotos) em
  `hardware/`.
