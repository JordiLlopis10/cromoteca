import { Router } from 'express';
import { z } from 'zod';
import { parseInput, uuidParam } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import { getAlbumPage, getCollectionInfo } from '../services/album.service';

const pageParam = z.coerce.number('Página inválida').int('Página inválida');

export const albumRouter = Router();

albumRouter.get(
  '/:collectionId/pages/:pageNumber',
  asyncHandler(async (req, res) => {
    const collectionId = parseInput(uuidParam, req.params.collectionId);
    const page = parseInput(pageParam, req.params.pageNumber);
    res.json(await getAlbumPage(currentUser(req).userId, collectionId, page));
  }),
);

albumRouter.get(
  '/:collectionId/metadata',
  asyncHandler(async (req, res) => {
    const collectionId = parseInput(uuidParam, req.params.collectionId);
    res.json(await getCollectionInfo(currentUser(req).userId, collectionId));
  }),
);
