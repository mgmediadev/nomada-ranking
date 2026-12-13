/** @type {import('next').NextConfig} */
export default {
  serverExternalPackages: ["@electric-sql/pglite", "tesseract.js", "sharp"],
  // El lector de capturas carga estos archivos en tiempo de ejecución; hay que incluirlos al publicar.
  outputFileTracingIncludes: {
    "/api/captura": [
      "./node_modules/tesseract.js/**",
      "./node_modules/tesseract.js-core/**",
      "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/**",
      "./node_modules/{bmp-js,idb-keyval,is-url,node-fetch,opencollective-postinstall,regenerator-runtime,wasm-feature-detect,zlibjs,whatwg-url,tr46,webidl-conversions}/**",
    ],
  },
};
