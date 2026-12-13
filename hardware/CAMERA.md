# Câmera da mesa final

13/12/2026. Projetor escolhido para o teste: HY300 Ultra, centrado, com
imagem de ~76 × 43 cm a ~61–65 cm do vidro. Este documento diz o que a
câmera precisa ter, baseado no que o protótipo já mediu.

## O que o protótipo já ensinou (RESULTADOS.md)
- Película **em cima** do vidro e marcador **encostado** nela: leitura de
  93–100%. Marcador recuado na base não é lido.
- Marcador de 16 mm com **~45 px de lado** foi lido de forma confiável. Com
  ~60 px atrás da película embaixo, não foi (o problema ali era o borrão).
  Regra: **mirar em 50 px ou mais por marcador**.
- O reflexo da lente do projetor no vidro esconde o marcador que cai em
  cima dele. Inclinar a câmera tira o reflexo do lugar.
- A imagem não pode chegar espelhada.
- A calibração automática usa marcadores **projetados**, então a câmera
  precisa enxergar a projeção (luz visível).

## Requisitos para a mesa de 76 × 43 cm
| Item | Valor | Por quê |
|---|---|---|
| Resolução | **4K (3840 px) ou mais** | 50 px por 16 mm = 3,1 px/mm; 76 cm × 3,1 = 2.400 px só na mesa, mais a sobra da inclinação |
| Campo de visão horizontal | **~70–80°** | A câmera fica ao lado do projetor, a ~65 cm, um pouco inclinada. Lente de 110° desperdiça pixels: o marcador cairia para ~33 px |
| Foco | **manual e travado** (lente M12 de rosca) | Foco automático "caça" com o mapa mudando; módulos de foco fixo vêm focados de 3 m ao infinito |
| Ligação | **USB, padrão UVC** | Funciona no Mac sem driver, como uma webcam |
| Quadros | 15 fps ou mais em 4K | O leitor atual roda a ~20 fps |
| Controle de exposição | manual | A projeção muda de brilho a cada mapa |

Para 4K com ~75° de campo, a lente M12 fica perto de **4 mm** (sensor
1/2.3") ou **3,6 mm** (sensor 1/2.8").

## Candidatos (pesquisa; nada comprado)
| Módulo | Sensor | Resolução | Lente | Observação |
|---|---|---|---|---|
| Arducam 12MP USB M12 | IMX477 1/2.3" | 3840 × 3032, 4K@30 (um revendedor diz 15) | M12, **foco manual**, vem com 110° | O mais próximo do pedido. Trocar por lente M12 de ~4 mm |
| Waveshare IMX415 8MP USB (A/B) | IMX415 1/2.8" | 3840 × 2160 | anunciada "sem distorção" | Conferir o campo de visão e se a lente é trocável |
| e-con e-CAM82_USB | IMX415 | 4K@30, 1080p@60 | foco fixo | Industrial, mais caro |
| DFRobot IMX415 120° | IMX415 | 4K | foco fixo, 120° | Grande angular demais para nós |

## Truque contra o reflexo: filtro polarizador
O HY300 (e o Ultra) são projetores de **LCD**, cuja luz sai **polarizada**.
O reflexo da lente no vidro mantém essa polarização. A luz que atravessa a
película é espalhada e perde a polarização. Um **filtro polarizador na frente
da câmera**, girado até o reflexo sumir, apaga o ponto brilhante e mantém os
marcadores. Teste barato: um pedaço de filtro polarizador (ou lente de
óculos de sol polarizada) na frente do iPhone.

## Plano B: infravermelho
Se a projeção atrapalhar a leitura: câmera sem filtro de infravermelho, LEDs
infravermelhos embaixo da mesa e filtro que só passa infravermelho. A câmera
deixa de ver o mapa. Contra: a calibração automática deixa de enxergar os
marcadores projetados, e seria preciso outro jeito de calibrar.

## Fontes
- Arducam 12MP M12: <https://www.arducam.com/?p=95065>
- Waveshare IMX415 USB: <https://www.waveshare.com/product/modules/cameras-audio-video/imx415-8mp-usb-camera-a.htm>,
  <https://docs.waveshare.com/IMX415-8MP-USB-Camera-A>
- e-con e-CAM82_USB: <https://e-consystems.com/usb-cameras/sony-imx415-4k-usb-camera.asp>
- DFRobot IMX415: <https://www.dfrobot.com/product-3133.html>
