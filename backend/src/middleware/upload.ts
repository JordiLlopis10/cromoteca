import multer from 'multer';
import { MAX_IMAGE_SIZE_BYTES } from '../services/image.service';

export const uploadSingleImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES, files: 1 },
}).single('image');
