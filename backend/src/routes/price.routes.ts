import { Router } from 'express';
import { z } from 'zod';
import { emptyToUndefined, parseInput, uuidParam } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { getCardPrices, getPriceHistory } from '../services/price/price.service';
import { HISTORY_WINDOW_DAYS, SALES_WINDOW_DAYS } from '../services/price/stats';

const historyQuerySchema = z.object({
  days: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().max(SALES_WINDOW_DAYS).default(HISTORY_WINDOW_DAYS),
  ),
});

export const priceRouter = Router();

priceRouter.get(
  '/:cardId',
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.cardId);
    res.json(await getCardPrices(cardId, currentUser(req).userId));
  }),
);

priceRouter.get(
  '/:cardId/history',
  asyncHandler(async (req, res) => {
    const cardId = parseInput(uuidParam, req.params.cardId);
    const { days } = parseInput(historyQuerySchema, req.query);
    res.json(await getPriceHistory(cardId, currentUser(req).userId, days));
  }),
);
