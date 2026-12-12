# Mellon — como usar

O Mellon liga a mesa física (miniaturas sobre o mapa projetado) ao Roll20.
Os jogadores remotos usam o Roll20 normalmente e não instalam nada.

## O que você vê
- **Janela Mellon** (abre em tela cheia): à esquerda, o painel do Mellon; à
  direita, o Roll20 do mestre, onde você joga.
- **Janela da mesa**: o que vai para o projetor. Mostra só o mapa, sem a
  interface do Roll20. Com um projetor ligado, ela abre sozinha em tela cheia
  nele.

## Primeira vez
1. Abra o **Mellon.app** (dois cliques).
2. Painel → **Preparação**. Cada passo fica verde sozinho:
   1. **Roll20 do mestre:** faça login com a sua conta e abra a campanha
      (**Launch Game**).
   2. **Roll20 da mesa:** na janela da mesa, faça login com a **conta da mesa**
      (uma conta Roll20 separada, convidada como jogador) e abra a mesma
      campanha. Ela entra sempre como jogador.
   3. **Mesa sem visão de mestre:** fica verde quando a mesa não tem
      permissão de mestre.
3. **Tamanho na mesa** (também em Preparação): informe a largura da imagem
   projetada e o tamanho da casa (padrão: 1 polegada = 25,4 mm). Clique em
   **Mostrar régua na mesa**, meça o quadrado branco com uma régua e use
   **diminuir/aumentar** até bater. Fica salvo.

Os logins e a campanha ficam guardados: nas próximas vezes, basta abrir o app.

## Durante o jogo
O painel, na aba **Jogo**, só mostra o que precisa de atenção:
- **Tudo em ordem**: nada a fazer.
- **"Goblin → casa 12, 6"**: o token mudou no Roll20. Na mesa aparecem um
  **anel dourado** onde a miniatura deve ir e um **X vermelho** onde ela está.
  Quando alguém move a miniatura para o anel, o aviso some.
- **Token apagado**: o token não existe mais no Roll20; clique em
  **Desvincular**.
- **Roll20 desconectado**: clique em **Resolver**.

Regras:
- **O Roll20 vence.** Se o token e a miniatura discordarem, quem acerta é a
  miniatura (a mesa mostra onde pôr).
- Tokens sem miniatura (jogadores remotos, monstros) aparecem na projeção como
  em qualquer Roll20; não precisam de nada.
- **Câmera da mesa**: as setas movem o mapa projetado; **⟲** corrige se ele
  sair do lugar.

## Outras abas
- **Miniaturas**: escolher um token e vincular a uma miniatura; desvincular.
- **Simulador**: substitui a mesa física para testes (clique numa casa para
  "pôr" a miniatura). Some do uso normal quando a mesa física existir.

## Se algo der errado
- Internet caiu: o Roll20 guarda os movimentos e envia quando a rede volta; o
  Mellon reconecta sozinho.
- Fechou a janela da mesa: Preparação → **Mostrar janela**.
- Abriu o Mellon duas vezes: o segundo só traz o primeiro para frente.
- Outra campanha: Preparação → **Escolher outra campanha**.

## Para desenvolvedores
- Gerar o app: `npm run package:mac` → `dist/Mellon.app`.
- Rodar sem empacotar: `npm run app`. Testes: `npm test`.
- Detalhes técnicos: `mellon/README.md` e `app/README.md`.
- O caminho antigo (Chrome + Tampermonkey + `Mellon.command`) continua
  funcionando, mas o app é o recomendado.
