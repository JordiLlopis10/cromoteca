import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { searchCards } from '../services/search.service';

export const searchRouter = Router();

searchRouter.post(
  '/cards',
  asyncHandler(async (req, res) => {
    res.json(await searchCards(currentUser(req).userId, req.body));
  }),
);
