"""Folha A4 de marcadores ArUco para colar SOB bases redondas de 25 mm.

Cada marcador tem 16 mm (cabe inteiro num círculo de 25 mm: a diagonal
do quadrado dá 22,6 mm) e fica no centro de um círculo branco de 25 mm,
com uma linha cinza fina para recortar.

Dicionário DICT_4X4_50 (o mesmo de tracker.py e multi_tracker.py).
IDs 1 a 35 ficam para as miniaturas. Os IDs 40 a 49 ficam reservados
para referências (cantos da mesa, calibração).

Imprimir em 100% (sem "ajustar à página") e conferir a régua de 100 mm.

Uso:  python3 hardware/marcadores/gerar_folha_bases_25mm.py
Saída: hardware/marcadores/folha_bases_25mm_ids_01_35.pdf (e .png)
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

DPI = 600
MM = DPI / 25.4

PAGE_W_MM, PAGE_H_MM = 210, 297
BASE_MM = 25.0       # diâmetro da base da miniatura
MARKER_MM = 16.0     # lado do marcador (com a borda preta)
PITCH_MM = 31.0      # distância entre centros
COLS, ROWS = 5, 7
FIRST_ID = 1

OUT = Path(__file__).resolve().parent


def px(mm):
    return int(round(mm * MM))


def main():
    page = np.full((px(PAGE_H_MM), px(PAGE_W_MM)), 255, np.uint8)
    dictionary = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)

    grid_w = (COLS - 1) * PITCH_MM
    x0 = (PAGE_W_MM - grid_w) / 2
    y0 = 42.0

    font = cv2.FONT_HERSHEY_SIMPLEX
    marker_px = px(MARKER_MM)

    for i in range(COLS * ROWS):
        marker_id = FIRST_ID + i
        cx = x0 + (i % COLS) * PITCH_MM
        cy = y0 + (i // COLS) * PITCH_MM

        # linha de corte: círculo de 25 mm
        cv2.circle(page, (px(cx), px(cy)), px(BASE_MM / 2), 170, px(0.15),
                   lineType=cv2.LINE_AA)

        marker = cv2.aruco.generateImageMarker(dictionary, marker_id,
                                               marker_px)
        mx, my = px(cx - MARKER_MM / 2), px(cy - MARKER_MM / 2)
        page[my:my + marker_px, mx:mx + marker_px] = marker

        # número pequeno fora do círculo (some no recorte)
        cv2.putText(page, f"{marker_id:02d}",
                    (px(cx + 9.5), px(cy + 14.5)), font, 0.0055 * DPI,
                    120, max(1, px(0.2)), cv2.LINE_AA)

    # cabeçalho
    cv2.putText(page, "Mellon - marcadores ArUco 4x4 para base de 25 mm "
                f"(IDs {FIRST_ID:02d}-{FIRST_ID + COLS * ROWS - 1:02d})",
                (px(15), px(14)), font, 0.0075 * DPI, 0, px(0.3),
                cv2.LINE_AA)
    cv2.putText(page, "Imprimir em 100%. Recortar no circulo cinza. "
                "Colar com o desenho virado para BAIXO (para o vidro).",
                (px(15), px(20)), font, 0.0045 * DPI, 60, px(0.22),
                cv2.LINE_AA)

    # régua de conferência: 100 mm
    ry = PAGE_H_MM - 22
    cv2.line(page, (px(15), px(ry)), (px(115), px(ry)), 0, px(0.4))
    for k in range(11):
        h = 3 if k % 5 == 0 else 1.5
        cv2.line(page, (px(15 + 10 * k), px(ry)),
                 (px(15 + 10 * k), px(ry - h)), 0, px(0.3))
    cv2.putText(page, "esta regua deve medir exatamente 100 mm",
                (px(15), px(ry + 6)), font, 0.006 * DPI, 0, px(0.25),
                cv2.LINE_AA)

    img = Image.fromarray(page)
    img.save(OUT / "folha_bases_25mm_ids_01_35.pdf", resolution=DPI)
    img.save(OUT / "folha_bases_25mm_ids_01_35.png", dpi=(DPI, DPI))
    print("ok:", OUT / "folha_bases_25mm_ids_01_35.pdf")


if __name__ == "__main__":
    main()
