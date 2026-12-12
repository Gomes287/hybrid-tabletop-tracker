# hardware/

Projeto físico da mesa protótipo, da câmera e da leitura das miniaturas.
Dona desta pasta: sessão de hardware. Ver `docs/HANDOFF_HARDWARE.md`.

- [PROTOTIPO_RUSTICO.md](PROTOTIPO_RUSTICO.md): projeto v1 da caixa,
  óptica, câmera, riscos e testes.
- [RESULTADOS.md](RESULTADOS.md): medições reais (preencher a cada teste).
- `marcadores/`: folha A4 de marcadores ArUco para bases de 25 mm e o
  gerador.
- `visao/teste_por_baixo.py`: lê os marcadores com a câmera por baixo do
  vidro (`--espelhar` só se o app da câmera espelhar a imagem).
