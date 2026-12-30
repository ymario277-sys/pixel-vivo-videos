#!/usr/bin/env bash
# Deixa uma máquina nova pronta (uns 2 min): bash estudio/prepara.sh        Node, Playwright/Chromium e ffmpeg já vêm na máquina.
cd "$(dirname "$0")/.." && mkdir -p .trabalho/voz .modelos && L=.trabalho/prepara && rm -f $L.* && export PYTHONWARNINGS=ignore
( [ -d node_modules/three ] || npm ci --silent --no-audit --no-fund ) > $L.npm 2>&1 & A=$!
( { command -v fluidsynth && [ -f /usr/share/sounds/sf2/FluidR3_GM.sf2 ]; } || { apt-get update -qq; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends fluidsynth fluid-soundfont-gm; } ) > $L.apt 2>&1 & B=$!
( python3 -c "import mido, scipy, soundfile, numpy, PIL, sherpa_onnx" || pip install -q --break-system-packages mido scipy soundfile numpy pillow "sherpa-onnx==1.12.40" || pip install -q mido scipy soundfile numpy pillow "sherpa-onnx==1.12.40" ) > $L.pip 2>&1 & C=$!
baixa() { [ -f ".modelos/$1/$3" ] || { curl -sSL --retry 4 -o ".modelos/$1.tar.bz2" "https://github.com/k2-fsa/sherpa-onnx/releases/download/$2/$1.tar.bz2" && tar -xjf ".modelos/$1.tar.bz2" -C .modelos && rm -f ".modelos/$1.tar.bz2"; }; }
baixa sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8 asr-models tokens.txt > $L.asr 2>&1 & D=$!
baixa sherpa-onnx-supertonic-3-tts-int8-2026-05-11 tts-models voice.bin > $L.tts 2>&1 & E=$!
r=0; for x in "$A three.js npm" "$B música apt" "$C python pip" "$D transcrição asr" "$E vozes tts"; do set -- $x; if wait $1; then echo "ok     $2"; else echo "FALHOU $2: $(tail -2 $L.$3)"; r=1; fi; done
node -e "require('playwright')" 2>/dev/null && echo "ok     playwright" || { echo "FALHOU playwright (o Chromium vem em /opt/pw-browsers)"; r=1; }
for c in ffmpeg fluidsynth; do command -v $c > /dev/null && echo "ok     $c" || { echo "FALHOU $c"; r=1; }; done
[ $r = 0 ] && echo "PRONTO"; exit $r
