# Teste da opção 3: o tablet reconhece peças paradas?

Página de teste: `index.html` (nesta pasta). No Mac:
`python3 -m http.server 8123 --directory hardware/toque` e no tablet
abrir `http://IP-DO-MAC:8123/`, com o tablet na mesma rede Wi-Fi.

A página mostra cada toque (círculo verde) e há quanto tempo ele existe.
Ela agrupa toques próximos numa "peça", com os lados do triângulo em px,
que são a "assinatura" da peça. O registro anota quando cada toque **some**
e há quanto tempo ele estava **parado**.

## Material
- Papel-alumínio de cozinha ou fita de cobre, fita adesiva e papelão.
- Uma moeda, uma miniatura com base de 25 mm e um disco de papelão de ~40 mm.

## Passos (anotar o que acontece em cada um)
1. **Moeda sozinha:** pôr a moeda na tela, sem tocar. Aparece toque?
   Depois encostar o dedo na moeda e soltar. O toque continua?
2. **Disco de 40 mm com 3 pontos:** recortar 3 bolinhas de alumínio
   (~8 mm) em triângulo, a ~20 mm uma da outra, e **ligar as três por uma
   tira de alumínio** do lado de cima do disco.
   - Pôr na tela sem tocar.
   - Pôr segurando e depois soltar.
   - Deixar **parado por 5 minutos**: os 3 pontos continuam?
3. **Base de 25 mm:** o mesmo, com os 3 pontos dentro da base (~15 mm entre
   eles). A tela separa 3 pontos tão juntos?
4. **Duas peças lado a lado**, encostadas: viram duas peças ou se misturam?
5. **Levantar e pôr de novo** a mesma peça em outro lugar: os lados do
   triângulo (a assinatura) se repetem?

Ao final, aperte "Copiar registro" (ou tire uma foto da tela) e registre
os resultados em `hardware/RESULTADOS.md`.
