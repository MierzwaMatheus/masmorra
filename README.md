# masmorra

Gerador determinístico de masmorras e salas táticas em grade, com desenho em canvas. A mesma semente gera sempre a mesma masmorra.

- `masmorra`: geração, ajustes e recorte do que cada jogador vê. Código puro, sem DOM e sem rede.
- `masmorra/desenho`: desenha a grade num `CanvasRenderingContext2D` a partir de um tileset.

Instalação: o npm 12 recusa dependência por git ou URL por padrão; gere o pacote na tag com `npm pack` e instale o `.tgz` (`file:`). O `dist/` vai versionado em cada tag (`git add -f dist`).

Laboratório: `npm run build`, `python3 -m http.server` na raiz e abra `/exemplo/gerada.html`.

Licença MIT.
