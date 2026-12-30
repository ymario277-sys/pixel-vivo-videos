# Pixel Vivo: estúdio de vídeos 3D

Aqui mora o código que cria as novelinhas 3D do canal: roteiro, tempos, cenas, música, efeitos, montagem e capa. Os vídeos prontos e as vozes **não** ficam neste repositório.

| Pasta | O que tem |
|---|---|
| `CLAUDE.md` | O guia completo da rotina: como nasce um episódio, do assunto do dia até a publicação |
| `HISTORICO.md` | O que já foi publicado, para nunca repetir história |
| `estudio/` | O motor: personagens, rostos, cenários, objetos, câmera, legendas, música, efeitos, montagem |
| `episodios/` | Um episódio por pasta (`falas.json`, `linha.json`, `cenas.js`). `_modelo` é o exemplo curtinho |

## Créditos e licenças

- Personagens, cenários, objetos, músicas e a maior parte dos efeitos são criação própria, gerada por este código.
- Efeitos em `estudio/sons/kenney/`: [Kenney](https://kenney.nl), CC0. As vozes de multidão em `estudio/sons/*.ogg` foram geradas com o modelo Kokoro (Apache 2.0).
- Fontes em `estudio/fontes/`: Poppins, Lilita One, Anton e Patrick Hand, todas com licença OFL (textos na mesma pasta).
- Motor 3D: [three.js](https://threejs.org) (MIT). Transcrição: NVIDIA Parakeet v3 via sherpa-onnx. Vozes livres: Supertonic 3 via sherpa-onnx.
- As vozes de cada episódio são feitas com IA e isso é avisado em cada publicação.
