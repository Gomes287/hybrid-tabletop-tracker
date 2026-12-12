"""Câmera -> casa da mesa -> Mellon.

  python3 hardware/visao/mesa.py iphone

1. Aperte A: o Mellon projeta marcadores por alguns segundos e a grade se
   ajusta sozinha. Fica salvo. Repita sempre que a câmera ou o projetor
   saírem do lugar. (Plano B: tecla C e clique nos 4 cantos da imagem, vistos
   por cima: sup. esquerdo, sup. direito, inf. direito, inf. esquerdo.)
2. Confira se a casa mostrada em cada peça está certa.
3. Aperte E para começar a mover os tokens (E de novo pausa).
O marcador 01 é a miniatura mini-001, o 02 é a mini-002, e assim por diante.

Teclas: A calibra, E envia/pausa, C marca os cantos com cliques, S salva foto, Q sai.
"""
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np

import calibracao
from camera import Camera
from leitor import Leitor
from mellon_ws import Mellon
from rastreio import Mesa, Rastreador

PASTA = Path(__file__).resolve().parent
ARQ_CANTOS = PASTA / "cantos.json"
JANELA = "Mellon - camera da mesa"
CANTOS = ("SUPERIOR ESQUERDO", "SUPERIOR DIREITO", "INFERIOR DIREITO",
          "INFERIOR ESQUERDO")
PROPORCAO = 9 / 16  # altura/largura da imagem do projetor


def casas_da_imagem(estado):
    """Largura e altura da imagem projetada, em casas (com fração)."""
    c = estado["calibration"]
    larg = c["tableWidthMm"] / (c["cellMm"] * c["correction"])
    return round(larg, 4), round(larg * PROPORCAO, 4)


def mini_id(marcador):
    return f"mini-{marcador:03d}"


def texto(img, t, x, y, cor=(255, 255, 255), esc=0.8):
    cv2.putText(img, t, (int(x), int(y)), cv2.FONT_HERSHEY_SIMPLEX, esc,
                (0, 0, 0), 5, cv2.LINE_AA)
    cv2.putText(img, t, (int(x), int(y)), cv2.FONT_HERSHEY_SIMPLEX, esc,
                cor, 2, cv2.LINE_AA)


def main():
    fonte = sys.argv[1] if len(sys.argv) > 1 else "iphone"
    cam, leitor, mellon = Camera(fonte), Leitor(), Mellon()
    cantos = []
    if ARQ_CANTOS.exists():
        cantos = json.loads(ARQ_CANTOS.read_text())
    mesa = rastro = medida = None
    enviando = False
    ignorar_ate = 0
    calibrador, recado = None, (0, "", (0, 0, 0))

    def clique(evento, x, y, *_):
        if evento == cv2.EVENT_LBUTTONDOWN and len(cantos) < 4 \
                and calibrador is None:
            cantos.append([x, y])
            if len(cantos) == 4:
                ARQ_CANTOS.write_text(json.dumps(cantos))

    cv2.namedWindow(JANELA, cv2.WINDOW_NORMAL | cv2.WINDOW_KEEPRATIO)
    cv2.setMouseCallback(JANELA, clique)

    def mandar(ev):
        if ev[0] == "PLACE":
            msg = {"type": "PLACE_TABLE", "miniatureId": mini_id(ev[1]),
                   "col": ev[2], "row": ev[3]}
        else:
            msg = {"type": "LIFT", "miniatureId": mini_id(ev[1])}
        print(("enviado " if mellon.enviar(msg) else "FALHOU  ") + str(ev))

    while True:
        frame = cam.ler()
        if frame is None:
            if cv2.waitKey(50) & 0xFF == ord("q"):
                break
            continue
        original = frame.copy()
        estado = mellon.estado
        vinculadas = {m["id"] for m in estado["miniatures"]} \
            if estado else set()

        if not mellon.conectado:
            enviando = False  # ao voltar, só envia se o Pedro mandar
        if len(cantos) == 4 and estado:
            nova = (casas_da_imagem(estado), str(cantos))
            if nova != medida:  # cantos ou calibração mudaram
                medida, enviando = nova, False
                mesa = Mesa(cantos, *nova[0])
                rastro = Rastreador(mesa.cols, mesa.rows)
        elif len(cantos) < 4:
            mesa = rastro = medida = None

        if calibrador:
            achados = leitor.ler(frame, calibracao.IDS)
            fim = calibrador.quadro(achados, casas_da_imagem(estado),
                                    time.time()) if estado \
                else (None, "o Mellon fechou")
            if mellon.erro and mellon.erro[0] > calibrador.inicio:
                fim = (None, "Mellon: " + mellon.erro[1][:50])
            if fim:
                mellon.enviar({"type": "SHOW_MARKERS", "markers": []})
                if fim[0]:
                    cantos[:] = fim[0]
                    ARQ_CANTOS.write_text(json.dumps(cantos))
                    recado = (time.time(), f"Calibrado com {calibrador.lidos}"
                              f" marcadores, erro {fim[1]:.2f} casa",
                              (0, 255, 0))
                else:
                    recado = (time.time(), "Nao calibrou: " + fim[1],
                              (0, 0, 255))
                print(recado[1])
                calibrador = None
                # o vídeo ainda mostra os marcadores por um instante
                ignorar_ate = time.time() + calibracao.ASSENTAR_S
            achados_mini = {}
        else:
            achados_mini = achados = leitor.ler(frame)
        if mesa and not calibrador and time.time() > ignorar_ate:
            posicoes = {i: mesa.casa(p) for i, p in achados_mini.items()}
            for ev in rastro.atualizar(posicoes, time.time()):
                if enviando and mini_id(ev[1]) in vinculadas:
                    mandar(ev)
            for c in range(mesa.cols + 1):
                a, b = mesa.para_camera([[c, 0], [c, mesa.rows]])
                cv2.line(frame, a.astype(int).tolist(),
                         b.astype(int).tolist(), (255, 255, 0), 1, cv2.LINE_AA)
            for r in range(mesa.rows + 1):
                a, b = mesa.para_camera([[0, r], [mesa.cols, r]])
                cv2.line(frame, a.astype(int).tolist(),
                         b.astype(int).tolist(), (255, 255, 0), 1, cv2.LINE_AA)
            x, y = mesa.para_camera([[0.5, 0.5]])[0]
            texto(frame, "0,0", x - 22, y + 8, (255, 255, 0))

        casas = rastro.casas() if rastro else {}
        for i, p in achados.items():
            cor = (0, 255, 0) if mini_id(i) in vinculadas else (0, 165, 255)
            cv2.polylines(frame, [p.round().astype(np.int32)], True, cor, 3)
            x, y = p.min(axis=0)
            casa = f" casa {casas[i][0]},{casas[i][1]}" if i in casas else ""
            falta = "" if mini_id(i) in vinculadas or i in calibracao.IDS \
                else " (sem token)"
            texto(frame, f"{i:02d}{casa}{falta}", x, y - 10, cor)

        for k, (x, y) in enumerate(cantos):
            x, y = int(x), int(y)
            cv2.circle(frame, (x, y), 7, (0, 0, 255), -1)
            texto(frame, str(k + 1), x + 10, y - 8, (0, 0, 255))
        if calibrador:
            aviso = f"CALIBRANDO... nao mexa ({calibrador.lidos} lidos)"
            cor = (0, 255, 255)
        elif len(cantos) < 4:
            aviso = f"Aperte A. Ou clique: {CANTOS[len(cantos)]}"
            cor = (0, 255, 255)
        elif not mellon.conectado:
            aviso, cor = "Abra o Mellon.app", (0, 0, 255)
        elif enviando:
            aviso, cor = "ENVIANDO ao Mellon (E pausa)", (0, 255, 0)
        else:
            aviso, cor = "So mostrando. E comeca a mover tokens", (0, 255, 255)
        texto(frame, aviso, 20, 40, cor, 1)
        if time.time() - recado[0] < 8:
            texto(frame, recado[1], 20, 120, recado[2], 0.7)
        if mellon.erro and time.time() - mellon.erro[0] < 5:
            texto(frame, "Mellon: " + mellon.erro[1][:80], 20, 80, (0, 0, 255))

        cv2.imshow(JANELA, frame)
        tecla = cv2.waitKey(1) & 0xFF
        if tecla == ord("q"):
            break
        if tecla == ord("a") and mellon.conectado and not calibrador:
            enviando = False
            calibrador = calibracao.Calibrador()
            mellon.enviar({"type": "SHOW_MARKERS",
                           "markers": calibracao.marcadores()})
        if tecla == ord("c") and not calibrador:
            cantos.clear()
            enviando = False
        if tecla == ord("e") and mesa and mellon.conectado \
                and not calibrador:
            enviando = not enviando
            if enviando:
                for i, (c, r) in rastro.casas().items():
                    if mini_id(i) in vinculadas:
                        mandar(("PLACE", i, c, r))
        if tecla == ord("s"):
            (PASTA / "fotos").mkdir(exist_ok=True)
            nome = PASTA / "fotos" / time.strftime("mesa_%Y%m%d_%H%M%S.jpg")
            cv2.imwrite(str(nome), frame)
            cv2.imwrite(str(nome.with_stem(nome.stem + "_original")), original)
            print("foto:", nome)

    cam.fechar()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
