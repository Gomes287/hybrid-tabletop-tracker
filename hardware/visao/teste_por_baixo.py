"""Teste 2 do protótipo: a câmera, por BAIXO do vidro, lê os marcadores?

O marcador é colado sob a base com o desenho virado para o vidro, ou
seja, de frente para a câmera de baixo: ela o vê do jeito certo, SEM
espelhamento. Por isso a imagem NÃO é virada por padrão.

Só use --espelhar se o próprio app da câmera entregar a imagem espelhada
(modo "selfie"). Imagem espelhada faz o ArUco errar: numa folha espelhada,
3 marcadores foram lidos com IDs falsos.

Mostra na tela, para cada marcador: ID, em quantos % dos últimos 30 quadros
ele foi lido e o tamanho em pixels (lado médio).
Abaixo de uns 20 px a leitura fica instável.

Uso:
  python3 hardware/visao/teste_por_baixo.py iphone   (iPhone ligado ao Mac)
  python3 hardware/visao/teste_por_baixo.py rtsp://IP:8554/live   (iPhone/Lantern)
  python3 hardware/visao/teste_por_baixo.py 0                     (webcam USB)
Teclas: Q sai, S salva uma foto em hardware/visao/fotos/.
"""
import json
import os
import subprocess
import sys
import time
from collections import deque
from pathlib import Path

import cv2
import numpy as np

from leitor import Leitor


RECONECTA_S = 8  # sem imagem por esse tempo: abre a câmera de novo
DESISTE_S = 60


def indice_iphone():
    """Índice do iPhone no OpenCV, que ordena as câmeras pelo Unique ID."""
    saida = subprocess.run(["system_profiler", "SPCameraDataType", "-json"],
                           capture_output=True, text=True).stdout
    cams = sorted(json.loads(saida).get("SPCameraDataType", []),
                  key=lambda c: c.get("spcamera_unique-id", ""))
    for i, c in enumerate(cams):
        if "iphone" in (c.get("_name", "")
                        + c.get("spcamera_model-id", "")).lower():
            return i
    return None


def abrir(fonte):
    """Abre a câmera; None se ela não estiver disponível agora."""
    if fonte == "iphone":
        fonte = indice_iphone()  # o índice muda quando câmeras entram e saem
        if fonte is None:
            return None
    cap = cv2.VideoCapture(fonte, cv2.CAP_FFMPEG) if isinstance(fonte, str) \
        else cv2.VideoCapture(fonte)
    if cap.isOpened():
        return cap
    cap.release()
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    espelhar = "--espelhar" in sys.argv
    fonte = args[0] if args else "rtsp://192.168.10.107:8554/live"
    if fonte.lower() == "iphone":
        fonte = "iphone"
    elif fonte.isdigit():
        fonte = int(fonte)

    # Mantém o Mac e a tela acordados: dormindo, ele solta o iPhone.
    subprocess.Popen(["caffeinate", "-di", "-w", str(os.getpid())])

    cap = abrir(fonte)
    if cap is None:
        raise SystemExit(
            "O Mac não está vendo o iPhone. Confira o cabo, bloqueie o "
            "iPhone, espere 10 s e tente de novo." if fonte == "iphone"
            else f"Não abriu a câmera: {fonte}")

    leitor = Leitor()
    historico = deque(maxlen=30)  # leituras dos últimos quadros

    fotos = Path(__file__).resolve().parent / "fotos"
    t0, frames = time.time(), 0
    fps = 0.0
    print("Esperando a imagem da câmera...")
    ultimo_ok = tentativa = time.time()
    comecou = False

    while True:
        ok, frame = cap.read() if cap is not None else (False, None)
        if not ok:
            agora = time.time()
            if agora - ultimo_ok > DESISTE_S:
                print(f"A câmera ficou {DESISTE_S} s sem mandar imagem.")
                break
            if agora - max(ultimo_ok, tentativa) > RECONECTA_S:
                print("Sem imagem. Reconectando a câmera...")
                if cap is not None:
                    cap.release()
                cap = abrir(fonte)
                tentativa = time.time()
                comecou = False
            if cv2.waitKey(50) & 0xFF == ord("q"):
                break
            continue
        ultimo_ok = time.time()
        if not comecou:
            comecou = True
            print(f"Rodando ({frame.shape[1]}x{frame.shape[0]}). "
                  "Q sai, S salva foto.")
        if espelhar:
            frame = cv2.flip(frame, 1)

        original = frame.copy()
        achados = leitor.ler(frame)
        historico.append(set(achados))
        linhas = []
        for i in sorted(set().union(*historico)):
            vezes = 100 * sum(i in h for h in historico) / len(historico)
            lado = ""
            if i in achados:
                pts = achados[i]
                cv2.polylines(frame, [pts.round().astype(np.int32)], True,
                              (0, 255, 0), 3)
                cv2.putText(frame, f"{i:02d}",
                            tuple(int(v) for v in pts.min(0) - 8),
                            cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 255), 3)
                lado = np.mean(np.linalg.norm(
                    pts - np.roll(pts, 1, axis=0), axis=1))
                lado = f"  lado {lado:3.0f} px"
            linhas.append(f"ID {i:02d}  lido {vezes:3.0f}%{lado}")

        frames += 1
        if time.time() - t0 >= 1:
            fps, frames, t0 = frames / (time.time() - t0), 0, time.time()

        topo = [f"{'ESPELHADO' if espelhar else 'normal'}  "
                f"{fps:4.1f} fps  marcadores: {len(achados)}"] + linhas
        cv2.rectangle(frame, (8, 8), (330, 30 + 22 * len(topo)), (0, 0, 0), -1)
        for k, txt in enumerate(topo):
            cv2.putText(frame, txt, (16, 32 + 22 * k),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)

        cv2.imshow("Mellon - teste por baixo do vidro", frame)
        tecla = cv2.waitKey(1) & 0xFF
        if tecla == ord("q"):
            break
        if tecla == ord("s"):
            fotos.mkdir(exist_ok=True)
            nome = fotos / time.strftime("teste_%Y%m%d_%H%M%S.jpg")
            cv2.imwrite(str(nome), frame)
            cv2.imwrite(str(nome.with_stem(nome.stem + "_original")),
                        original)
            print("foto:", nome)

    if cap is not None:
        cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
