import { Router } from 'express';
import { parseInput } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { collectionCreateSchema } from '../schemas/card.schemas';
import { createCollection, listCollections, summarize } from '../services/collection.service';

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
