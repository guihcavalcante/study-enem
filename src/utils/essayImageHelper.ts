/**
 * Comprime e converte uma foto da folha de redação manuscrita para base64 JPEG
 * pronta para envio multimodal ao Gemini, evitando falhas por imagens gigantes de câmera mobile.
 */
export interface PreparedEssayPhoto {
  base64: string;
  mimeType: string;
  previewUrl: string;
}

const MAX_PHOTO_DIMENSION = 1800;
const JPEG_QUALITY = 0.86;
const MAX_FILE_SIZE_BYTES = 18 * 1024 * 1024; // 18 MB guard

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler a imagem selecionada.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo da foto.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível decodificar a foto enviada.'));
    img.src = src;
  });
}

export async function prepareEssayPhotoBase64(file: File): Promise<PreparedEssayPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou HEIC/WebP).');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('A imagem excede 18 MB. Envie uma foto menor ou recorte apenas a folha da redação.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadImageElement(rawDataUrl);
    const largestSide = Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const scale = largestSide > MAX_PHOTO_DIMENSION ? MAX_PHOTO_DIMENSION / largestSide : 1;
    const width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      const base64 = compressedDataUrl.split(',')[1] ?? '';
      if (base64.length > 0) {
        return {
          base64,
          mimeType: 'image/jpeg',
          previewUrl: compressedDataUrl,
        };
      }
    }
  } catch {
    // Fallback direto para o dataUrl original caso canvas não consiga reencodar
  }

  const commaIndex = rawDataUrl.indexOf(',');
  const base64 = commaIndex >= 0 ? rawDataUrl.slice(commaIndex + 1) : rawDataUrl;
  return {
    base64,
    mimeType: file.type || 'image/jpeg',
    previewUrl: rawDataUrl,
  };
}
