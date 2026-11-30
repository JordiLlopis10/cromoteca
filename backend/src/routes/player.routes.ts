import { Router } from 'express';
import { z } from 'zod';
import { parseInput } from '../lib/validation';
import { asyncHandler } from '../middleware/asyncHandler';
import { getPlayerPhoto } from '../services/player-photo.service';

export const playerRouter = Router();

const photoQuerySchema = z.object({
  name: z
    .string({ error: 'Indica el nombre del jugador' })
    .trim()
    .min(1, 'Indica el nombre del jugador')
    .max(100, 'El nombre no puede superar 100 caracteres'),
  team: z.string().trim().max(50, 'El equipo no puede superar 50 caracteres').optional(),
});

/** Foto de referencia del jugador; `photo: null` si no hay ninguna con licencia libre. */
playerRouter.get(
  '/photo',
  asyncHandler(async (req, res) => {
    const { name, team } = parseInput(photoQuerySchema, req.query);
    const photo = await getPlayerPhoto(name, team);
    res.set('Cache-Control', photo ? 'private, max-age=86400' : 'no-store');
    res.json({ photo });
  }),
);
