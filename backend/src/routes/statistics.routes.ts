import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { getCollectionStatistics, getInvestmentStatistics } from '../services/statistics.service';

export const statisticsRouter = Router();

statisticsRouter.get(
  '/collection',
  asyncHandler(async (req, res) => {
    res.json(await getCollectionStatistics(currentUser(req).userId));
  }),
);

statisticsRouter.get(
  '/investment',
  asyncHandler(async (req, res) => {
    res.json(await getInvestmentStatistics(currentUser(req).userId));
  }),
);
