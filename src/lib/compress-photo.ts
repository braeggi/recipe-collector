const ENCODING_ATTEMPTS = [
  { longEdge: 2000, quality: 0.85 },
  { longEdge: 2000, quality: 0.65 },
  { longEdge: 1600, quality: 0.6 },
  { longEdge: 1200, quality: 0.5 },
];

function encodeJpeg(image: ImageBitmap, longEdge: number, quality: number): Promise<Blob | null> {
  const scale = Math.min(1, longEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

export async function compressPhoto(file: File, maxBytes: number): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  try {
    for (const { longEdge, quality } of ENCODING_ATTEMPTS) {
      const photo = await encodeJpeg(image, longEdge, quality);
      if (photo && photo.size <= maxBytes) return photo;
    }
    return null;
  } finally {
    image.close();
  }
}
