# Ajuste da projeção no vidro (protótipo)

Use a tela de ajuste `padrao_ajuste.html` (nesta pasta). Faça os passos
**nesta ordem**, porque cada um depende do anterior. Você vai precisar de
uma régua ou trena em milímetros.

## 0. Abrir a tela de ajuste no projetor
1. Ligue o projetor no Mac pelo HDMI. Ele aparece como segunda tela.
2. Abra `hardware/projecao/padrao_ajuste.html` no Safari ou no Chrome.
3. Arraste a janela para a tela do projetor e aperte **F** (tela cheia).

## 1. Ajustes do menu do projetor (fazer uma vez)
No menu do HY300 (os nomes podem variar um pouco):
- **Correção de trapézio automática (auto keystone): DESLIGAR.** Com o
  projetor virado para cima, o sensor dele se confunde e entorta a imagem.
- **Trapézio (keystone) manual: zerar** todos os cantos.
- **Zoom digital: 100%** (sem reduzir). Reduzir joga resolução fora.

## 2. Leitura de cima: espelhamento e lado
Olhe o vidro **de cima**, como um jogador:
- "MELLON 123" aparece **ao contrário**, como num espelho? No menu, em
  *Modo de projeção*, escolha **Traseira** (*Rear*). Isso é normal em
  retroprojeção: o projetor fica atrás da película.
- Está **de cabeça para baixo**? Escolha a versão "teto" do modo
  (*Rear ceiling*) ou gire o projetor 180°.
- Combine qual lado é o **topo**: o padrão sugerido é a seta "↑ TOPO DA
  TELA" apontando para o lado **oposto ao mestre**, como quem lê um mapa.

## 3. Foco
- Ajuste até as **listras finas** abaixo da cruz ficarem separadas e as
  letras pequenas ficarem nítidas.
- Se não houver ponto nítido, o projetor está perto demais do vidro:
  **tire calços** (baixe o projetor) e tente de novo. Anote a altura em
  que focou.

## 4. Esquadro (projetor reto)
- Os quadrados azuis devem parecer **quadrados e do mesmo tamanho** no vidro
  todo.
- Se a imagem ficar mais larga de um lado (formato de trapézio), o projetor
  está inclinado. **Calce a base dele** com papelão ou papel dobrado, do
  lado que precisa subir, até corrigir.
- Corrija **calçando**, não pelo trapézio do menu: o trapézio do menu
  estraga a medida e a nitidez.

## 5. Centro e giro
- A **cruz branca** deve ficar no **meio do vidro**. Arraste o projetor, ou
  a plataforma, até ficar.
- As linhas da grade devem ficar **paralelas às bordas do vidro**. Se
  estiverem tortas, gire o projetor devagar.

## 6. Tamanho da imagem
1. Com a régua sobre o vidro, meça em milímetros a distância da linha
   amarela **A** até a linha **B**.
2. Com a tela de ajuste em foco, **digite o número e aperte Enter**.
3. A tela calcula a **largura da imagem** (o dobro de A→B) e desenha o
   **vidro em tracejado laranja**, com as casas de 1 polegada.
4. **Confira:** o tracejado laranja deve cair em cima das bordas do vidro.
   - Se estiver deslocado para um lado, volte ao passo 5 (centro).
   - Se estiver maior ou menor que o vidro, meça A→B de novo com mais
     cuidado.
5. Anote a largura que aparece na tela (por exemplo "434 mm").

## 7. Passar a medida para o Mellon
1. Feche a tela de ajuste e abra o **Mellon.app**. A janela da mesa vai para
   o projetor.
2. Em **Painel → Preparação → "Tamanho na mesa"**, coloque a **largura da
   imagem** do passo 6. É a medida da imagem projetada, não a do vidro.
3. Ligue a **régua 4×4**: ela deve medir **101,6 mm** de lado no vidro
   (4 casas de 25,4 mm). Se der diferente, use o ajuste fino (±0,5%).

## 8. Registrar
Em `hardware/RESULTADOS.md` (Teste 3), anote:
- a largura da imagem;
- a altura dos calços;
- se o foco ficou bom;
- se usou o modo "Traseira";
- quanto a régua 4×4 mediu.

Se puder, tire uma foto de cima.

> A parte da imagem que passa do vidro cai na madeira do tampo. Escurecer
> essa sobra é um pedido pendente à sessão de software (máscara fora do
> vidro).
