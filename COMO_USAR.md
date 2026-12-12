# Mellon — como usar

## Uma vez por computador
1. Instale a extensão **Tampermonkey** no Chrome (Chrome Web Store).
2. Ligue o Mellon (abaixo) e abra `http://127.0.0.1:8765/mellon.user.js`.
   O Tampermonkey mostra **Instalar**: confirme.
3. Em `chrome://extensions/?id=dhdgffkkebhmkfjojejmpbldmpobfkfo`, ative
   **"Permitir scripts de usuário"** (se não aparecer, ligue antes o "Modo do
   desenvolvedor" em `chrome://extensions`). Sem isso nenhum script roda; o
   Tampermonkey mostra um aviso azul pedindo essa opção.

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
jogador): é a única forma de garantir que a projeção nunca mostre informação
privada do mestre. Para testes, a mesma conta numa janela anônima funciona.

O Mellon protege a projeção: se a sessão da mesa entrar com permissão de
mestre, ou se houver duas sessões de mestre, o painel mostra um aviso vermelho
e a vista da mesa fica bloqueada até corrigir.
