import { Router } from 'express';
import { ValidationError } from '../lib/errors';
import { parseInput, uuidParam } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { uploadSingleImage } from '../middleware/upload';
import { collectionCreateSchema } from '../schemas/card.schemas';
import {
  createCollection,
  getCollectionSummary,
  listCollections,
  removeCollectionCover,
  setCollectionCover,
  summarize,
} from '../services/collection.service';

export const collectionRouter = Router();

collectionRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ collections: await listCollections(currentUser(req).userId) });
  }),
);

collectionRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = parseInput(collectionCreateSchema, req.body);
    const collection = await createCollection(input);
    res.status(201).json({ success: true, collection: summarize(collection, 0) });
  }),
);

collectionRouter.put(
  '/:id/cover',
  uploadSingleImage,
  asyncHandler(async (req, res) => {
    const collectionId = parseInput(uuidParam, req.params.id);
    if (!req.file) {
      throw new ValidationError('Falta el archivo de imagen', { image: 'Selecciona una imagen' });
    }
    await setCollectionCover(collectionId, req.file.buffer);
    res.json({
      success: true,
      collection: await getCollectionSummary(currentUser(req).userId, collectionId),
    });
  }),
);

collectionRouter.delete(
  '/:id/cover',
  asyncHandler(async (req, res) => {
    const collectionId = parseInput(uuidParam, req.params.id);
    await removeCollectionCover(collectionId);
    res.json({
      success: true,
      collection: await getCollectionSummary(currentUser(req).userId, collectionId),
    });
  }),
);
