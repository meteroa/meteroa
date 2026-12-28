import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { config } from '../config';
import { success } from '../utils/response';
import { AppError } from '../middleware/error';

const router = Router();

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

function isPdf(file: Express.Multer.File): boolean {
  return file.mimetype === 'application/pdf' || /\.pdf$/i.test(file.originalname);
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// 根据文件类型分目录存储：图片 → uploads/images，PDF → uploads/files
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = isPdf(file) ? 'uploads/files' : 'uploads/images';
    ensureDir(path.join(process.cwd(), dir));
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname).toLowerCase());
  },
});

const upload = multer({
  storage,
  limits: { fileSize: config.upload.maxFileSize },
  fileFilter: (req, file, cb) => {
    const isImage = IMAGE_MIMES.includes(file.mimetype);
    const isPdfFile = isPdf(file);
    if (isImage || isPdfFile) {
      cb(null, true);
    } else {
      cb(new AppError(400, '仅支持图片 (JPG/PNG/GIF/WEBP) 或 PDF 文件') as any, false);
    }
  },
});

router.post(
  '/',
  authMiddleware,
  upload.single('file'),
  (req: AuthRequest, res) => {
    if (!req.file) {
      throw new AppError(400, 'No file uploaded');
    }

    const isPdfFile = isPdf(req.file);
    const fileUrl = `/uploads/${isPdfFile ? 'files' : 'images'}/${req.file.filename}`;
    let originalName = req.file.originalname;
    try {
      originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    } catch {
      originalName = req.file.originalname;
    }
    res.json(success({
      url: fileUrl,
      name: originalName,
      size: req.file.size,
      type: isPdfFile ? 'pdf' : 'image',
    }));
  }
);

export default router;
