"""Teste 2 do protótipo: a câmera, por BAIXO do vidro, lê os marcadores?

O marcador é colado sob a base com o desenho virado para o vidro, ou
seja, de frente para a câmera de baixo: ela o vê do jeito certo, SEM
espelhamento. Por isso a imagem NÃO é virada por padrão.

Só use --espelhar se o próprio app da câmera entregar a imagem espelhada
(modo "selfie"). Imagem espelhada faz o ArUco errar: numa folha espelhada,
3 marcadores foram lidos com IDs falsos.

Mostra na tela, para cada marcador: ID e tamanho em pixels (lado médio).
Abaixo de uns 20 px a leitura fica instável.

Uso:
  python3 hardware/visao/teste_por_baixo.py iphone   (iPhone ligado ao Mac)
  python3 hardware/visao/teste_por_baixo.py rtsp://IP:8554/live   (iPhone/Lantern)
  python3 hardware/visao/teste_por_baixo.py 0                     (webcam USB)
Teclas: Q sai, S salva uma foto em hardware/visao/fotos/.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np


ESPERA_S = 15  # o iPhone pode demorar a mandar o primeiro quadro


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
    raise SystemExit("O Mac não está vendo o iPhone. Confira o cabo, "
                     "bloqueie o iPhone, espere 10 s e tente de novo.")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    espelhar = "--espelhar" in sys.argv
    fonte = args[0] if args else "rtsp://192.168.10.107:8554/live"
    if fonte.lower() == "iphone":
        fonte = indice_iphone()
        print(f"iPhone encontrado (câmera {fonte}).")
    fonte = int(fonte) if str(fonte).isdigit() else fonte

    cap = cv2.VideoCapture(fonte, cv2.CAP_FFMPEG) if isinstance(fonte, str) \
        else cv2.VideoCapture(fonte)
    if not cap.isOpened():
        raise SystemExit(f"Não abriu a câmera: {fonte}")

    params = cv2.aruco.DetectorParameters()
    params.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
    detector = cv2.aruco.ArucoDetector(
        cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50), params)

    fotos = Path(__file__).resolve().parent / "fotos"
    t0, frames = time.time(), 0
    fps = 0.0
    print("Esperando a imagem da câmera...")
    ultimo_ok, comecou = time.time(), False

    while True:
        ok, frame = cap.read()
        if not ok:
            if time.time() - ultimo_ok > ESPERA_S:
                print(f"A câmera ficou {ESPERA_S} s sem mandar imagem.")
                break
            time.sleep(0.05)
            continue
        ultimo_ok = time.time()
        if not comecou:
            comecou = True
            print(f"Rodando ({frame.shape[1]}x{frame.shape[0]}). "
                  "Q sai, S salva foto.")
        if espelhar:
            frame = cv2.flip(frame, 1)

        cinza = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        corners, ids, _ = detector.detectMarkers(cinza)
        linhas = []
        if ids is not None:
            cv2.aruco.drawDetectedMarkers(frame, corners, ids)
            for c, i in sorted(zip(corners, ids.flatten()),
                               key=lambda p: p[1]):
                pts = c[0]
                lado = np.mean([np.linalg.norm(pts[k] - pts[(k + 1) % 4])
                                for k in range(4)])
                linhas.append(f"ID {i:02d}  lado {lado:4.0f} px")

        frames += 1
        if time.time() - t0 >= 1:
            fps, frames, t0 = frames / (time.time() - t0), 0, time.time()

        topo = [f"{'ESPELHADO' if espelhar else 'normal'}  "
                f"{fps:4.1f} fps  marcadores: {len(linhas)}"] + linhas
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
            print("foto:", nome)

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
