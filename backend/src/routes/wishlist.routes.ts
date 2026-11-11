import { Router } from 'express';
import { parseInput, uuidParam } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import {
  addToWishlist,
  getWishlist,
  getWishlistItemPrice,
  removeFromWishlist,
  updateWishlistItem,
} from '../services/wishlist.service';

export const wishlistRouter = Router();

wishlistRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const wishlistEntry = await addToWishlist(currentUser(req).userId, req.body);
    res.status(201).json({ success: true, wishlistEntry });
  }),
);

wishlistRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getWishlist(currentUser(req).userId, req.query));
  }),
);

wishlistRouter.get(
  '/:id/price',
  asyncHandler(async (req, res) => {
    const itemId = parseInput(uuidParam, req.params.id);
    res.json(await getWishlistItemPrice(itemId, currentUser(req).userId));
  }),
);

wishlistRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const itemId = parseInput(uuidParam, req.params.id);
    const wishlistEntry = await updateWishlistItem(itemId, currentUser(req).userId, req.body);
    res.json({ success: true, wishlistEntry });
  }),
);

wishlistRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const itemId = parseInput(uuidParam, req.params.id);
    await removeFromWishlist(itemId, currentUser(req).userId);
    res.json({ success: true });
  }),
);
