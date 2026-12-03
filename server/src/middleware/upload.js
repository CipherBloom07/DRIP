import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.resolve(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Allowed image MIME types (file signature checked separately)
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.UPLOAD_MAX_MB || '5', 10) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.includes(file.mimetype)) return cb(new Error('Only JPEG, PNG, WEBP images allowed'));
    cb(null, true);
  },
});

// Re-encode image through sharp to strip malware/metadata and compress
export async function processImage(buffer) {
  const data = await sharp(buffer)
    .rotate()
    .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
  const filename = `${crypto.randomBytes(16).toString('hex')}.jpg`;
  await fs.promises.writeFile(path.join(UPLOAD_DIR, filename), data);
  return { filename, size: data.length };
}

// Validate file signature (magic number) to confirm it is a real image
export function validateImageSignature(buffer) {
  const sig = buffer.slice(0, 4).toString('hex');
  // JPEG: ffd8ff, PNG: 89504e47, WEBP: 52494646
  return sig.startsWith('ffd8ff') || sig.startsWith('89504e47') || sig.startsWith('52494646');
}

export { UPLOAD_DIR };