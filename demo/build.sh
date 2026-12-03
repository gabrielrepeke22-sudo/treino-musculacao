#!/bin/sh
# Gera demo/dist/demo.html: o site de verdade + o banco de demonstração embutido.
cd "$(dirname "$0")/.." && mkdir -p demo/dist
python3 - <<'PY'
s=open('public/index.html').read(); d=open('demo/demo.js').read()
s=s.replace('</head>','<script>\n'+d+'\n</script>\n</head>',1)
s=s.replace('<title>Maromba do Biel</title>','<title>Maromba do Biel (demo)</title>',1)
open('demo/dist/demo.html','w').write(s)
PY
echo demo/dist/demo.html
