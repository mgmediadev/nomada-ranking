import "server-only";
import path from "node:path";
import sharp from "sharp";
import { createWorker } from "tesseract.js";

/** Lee el texto de una captura y devuelve además una copia ligera para guardar. */
export async function readCapture(input: Buffer) {
  const image = sharp(input, { limitInputPixels: 20_000_000 }).rotate();
  const copy = await image.clone().resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 70 }).toBuffer();

  // El lector acierta más con letras oscuras sobre fondo claro.
  const stats = await image.clone().grayscale().stats();
  let prepared = image.clone().grayscale().resize({ width: 1400 });
  if (stats.channels[0].mean < 128) prepared = prepared.negate({ alpha: false });

  const worker = await createWorker("eng", 1, {
    langPath: path.join(process.cwd(), "node_modules/@tesseract.js-data/eng/4.0.0_best_int"),
    cacheMethod: "none",
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: "6" as never });
    const { data } = await worker.recognize(await prepared.png().toBuffer());
    return { text: data.text, copy };
  } finally {
    await worker.terminate();
  }
}
