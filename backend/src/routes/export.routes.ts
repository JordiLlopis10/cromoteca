import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { currentUser } from '../middleware/requireAuth';
import {
  buildExportFilename,
  countUserCards,
  generateCSV,
  generateCSVStream,
  STREAMING_THRESHOLD,
} from '../services/export.service';

export const exportRouter = Router();

exportRouter.get(
  '/csv',
  asyncHandler(async (req, res) => {
    const { userId } = currentUser(req);
    const total = await countUserCards(userId);

    const headers = {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${buildExportFilename()}"`,
    };

    if (total <= STREAMING_THRESHOLD) {
      const content = await generateCSV(userId);
      res.set(headers).send(content);
      return;
    }

    res.set(headers);
    for await (const chunk of generateCSVStream(userId)) {
      if (!res.write(chunk)) {
        await new Promise((resolve) => res.once('drain', resolve));
      }
    }
    res.end();
  }),
);
