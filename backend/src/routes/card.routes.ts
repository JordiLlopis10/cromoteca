import { Router } from 'express';
import { ValidationError } from '../lib/errors';
import { parseInput, uuidParam } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { uploadSingleImage } from '../middleware/upload';
import { cardGroupQuerySchema, cardListQuerySchema } from '../schemas/card.schemas';
import {
  createCard,
  deleteCard,
  getCard,
  groupCards,
  listCards,
  replaceCardImage,
  updateCard,
} from '../services/card.service';

export const cardRouter = Router();

cardRouter.post(
  '/',
  uploadSingleImage,
  asyncHandler(async (req, res) => {
    const card = await createCard(currentUser(req).userId, req.body, req.file?.buffer);
    res.status(201).json({ success: true, card });
  }),
);

cardRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const query = parseInput(cardListQuerySchema, req.query);
    res.json(await listCards(currentUser(req).userId, query));
  }),
);

cardRouter.get(
  '/grouped',
  asyncHandler(async (req, res) => {
    const { by } = parseInput(cardGroupQuerySchema, req.query);
    res.json({ by, groups: await groupCards(currentUser(req).userId, by) });
  }),
);

cardRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.id);
    res.json({ card: await getCard(cardId, currentUser(req).userId) });
  }),
);

cardRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.id);
    const card = await updateCard(cardId, currentUser(req).userId, req.body);
    res.json({ success: true, card });
  }),
);

cardRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.id);
    await deleteCard(cardId, currentUser(req).userId);
    res.json({ success: true });
  }),
);

cardRouter.post(
  '/:id/image',
  uploadSingleImage,
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.id);
    if (!req.file) {
      throw new ValidationError('Falta el archivo de imagen', { image: 'Selecciona una imagen' });
    }
    const card = await replaceCardImage(cardId, currentUser(req).userId, req.file.buffer);
    res.json({ success: true, card });
  }),
);
