/**
 * 图片处理工具库（H5 Canvas 压缩等）
 */

export function compressImageH5(fileOrUrl: string | File | Blob, maxWidth = 1280, quality = 0.8): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return resolve(typeof fileOrUrl === 'string' ? fileOrUrl : '');
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';

    let urlToRevoke = '';
    if (fileOrUrl instanceof Blob || (typeof File !== 'undefined' && fileOrUrl instanceof File)) {
      urlToRevoke = URL.createObjectURL(fileOrUrl);
      img.src = urlToRevoke;
    } else {
      img.src = fileOrUrl;
    }

    img.onload = () => {
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
      let { width, height } = img;
      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxWidth) / height);
          height = maxWidth;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(img.src);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve(dataUrl);
    };

    img.onerror = () => {
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
      resolve(typeof fileOrUrl === 'string' ? fileOrUrl : '');
    };
  });
}
