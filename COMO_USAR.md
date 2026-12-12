# Mellon — como usar

## Uma vez por computador
1. Instale a extensão **Tampermonkey** no Chrome (Chrome Web Store).
2. Ligue o Mellon (abaixo) e abra `http://127.0.0.1:8765/mellon.user.js`.
   O Tampermonkey mostra **Instalar**: confirme.
3. No Chrome, ative o **modo desenvolvedor** das extensões se o Tampermonkey
   pedir (necessário em versões recentes do Chrome para scripts de usuário).

## No dia do jogo
1. Dê **dois cliques em `Mellon.command`** (pasta do projeto). O painel do
   Mellon abre sozinho. Deixe a janela do Terminal aberta; fechá-la desliga.
2. **Mestre:** abra a campanha no Roll20 com **Launch Game**. O Mellon conecta
   sozinho (indicador "Roll20 mestre ✓" no painel).
3. **Mesa (projeção):** abra a campanha com **Launch as player**. Conecta
   sozinho como vista da mesa ("Roll20 mesa ✓").
4. **Jogadores remotos:** nada a instalar. Usam o Roll20 normalmente.

Se recarregar a página do Roll20, o Mellon reconecta sozinho. Se algo cair,
o painel mostra um aviso vermelho dizendo o que fazer.

## Importante: conta da mesa
O Roll20 lembra o último modo de entrada **por conta**. Se a mesa e o mestre
usarem a mesma conta, recarregar a aba do mestre pode reabri-la como jogador.
Na mesa real, use **uma conta Roll20 separada para a mesa** (convidada como
jogador). Com a mesma conta, entre como mestre sempre por **Launch Game**.
