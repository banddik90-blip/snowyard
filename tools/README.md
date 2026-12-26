# Обновление Three.js

В корне проекта установи зависимости сборки локально и пересобери библиотеку.

```sh
npm install --no-save --package-lock=false three@0.180.0 esbuild@0.25.12
npx esbuild tools/three-entry.mjs --bundle --minify --format=esm --outfile=assets/three.js
```

При смене версии проверь лицензию в `node_modules/three/LICENSE`, управление мышью и осями, тени и экспорт PNG/JPEG.
