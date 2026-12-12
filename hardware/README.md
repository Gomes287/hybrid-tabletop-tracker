# hardware/

Projeto físico da mesa protótipo, da câmera e da leitura das miniaturas.
Dona desta pasta: sessão de hardware. Ver `docs/HANDOFF_HARDWARE.md`.

- [PROTOTIPO_RUSTICO.md](PROTOTIPO_RUSTICO.md): projeto v1 da caixa,
  óptica, câmera, riscos e testes.
- [RESULTADOS.md](RESULTADOS.md): medições reais (preencher a cada teste).
- [projecao/AJUSTE_PROJECAO.md](projecao/AJUSTE_PROJECAO.md): passo a passo
  para ajustar a imagem no vidro, com a tela `projecao/padrao_ajuste.html`.
- `marcadores/`: folha A4 de marcadores ArUco para bases de 25 mm e o
  gerador.
- `visao/teste_por_baixo.py`: lê os marcadores com a câmera por baixo do
  vidro (`--espelhar` só se o app da câmera espelhar a imagem).
- `visao/mesa.py`: câmera → casa da mesa → Mellon (`PLACE_TABLE`/`LIFT`).
  Começa só mostrando; a tecla E liga o envio. Funcionou na mesa real em 12/12/2026
  (iPhone com Lantern, Bloqueio de Orientação ligado).
