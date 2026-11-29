import fs from 'node:fs';
import path from 'node:path';
import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from './errorHandler';

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const UPLOADS_ROOT_DIR = path.resolve(__dirname, '../../uploads');
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_ROOT_DIR, 'products');

fs.mkdirSync(PRODUCT_UPLOADS_DIR, { recursive: true });

function hasValidImageMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (buffer.length < 12) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PRODUCT_IMAGE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
      cb(
        new AppError(
          400,
          'FORMATO_IMAGEN_INVALIDO',
          'Formato no permitido. Solo se aceptan imágenes JPG, PNG o WEBP',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

export function uploadProductImageMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  multerUpload.single('image')(req, res, (err: unknown) => {
    if (!err) {
      if (!req.file) {
        next(
          new AppError(
            400,
            'IMAGEN_REQUERIDA',
            'Debes adjuntar un archivo de imagen en el campo "image"',
          ),
        );
        return;
      }

      if (!hasValidImageMagicBytes(req.file.buffer, req.file.mimetype)) {
        next(
          new AppError(
            400,
            'FORMATO_IMAGEN_INVALIDO',
            'El contenido del archivo no corresponde a una imagen válida (JPG, PNG o WEBP)',
          ),
        );
        return;
      }

      next();
      return;
    }

    if (err instanceof AppError) {
      next(err);
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            400,
            'ARCHIVO_MUY_GRANDE',
            'La imagen supera el peso máximo permitido de 2 MB',
          ),
        );
        return;
      }
      next(new AppError(400, 'ERROR_CARGA_ARCHIVO', err.message));
      return;
    }

    next(err);
  });
}

export function saveProductImageToDisk(productId: number, file: Express.Multer.File): string {
  const ext = ALLOWED_MIME_TO_EXT[file.mimetype];
  if (!ext) {
    throw new AppError(
      400,
      'FORMATO_IMAGEN_INVALIDO',
      'Formato no permitido. Solo se aceptan imágenes JPG, PNG o WEBP',
    );
  }

  fs.mkdirSync(PRODUCT_UPLOADS_DIR, { recursive: true });
  const safeName = `prod-${productId}-${Date.now()}.${ext}`;
  const fullPath = path.join(PRODUCT_UPLOADS_DIR, safeName);
  fs.writeFileSync(fullPath, file.buffer);

  return `/uploads/products/${safeName}`;
}

export function deleteLocalProductImage(imagenUrl: string | null | undefined): void {
  if (!imagenUrl || !imagenUrl.startsWith('/uploads/products/')) {
    return;
  }

  const filename = path.basename(imagenUrl);
  const fullPath = path.resolve(PRODUCT_UPLOADS_DIR, filename);

  // Garantizar que la ruta resuelta esté estrictamente dentro de PRODUCT_UPLOADS_DIR
  if (!fullPath.startsWith(PRODUCT_UPLOADS_DIR)) {
    return;
  }

  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // No interrumpir flujo si el archivo ya fue eliminado
    }
  }
}
