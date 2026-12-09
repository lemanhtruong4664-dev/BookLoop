import { Router } from 'express';
import type { ZodError } from 'zod';
import {
  listingInputSchema,
  listListingsQuerySchema,
} from '../schemas/listing.schema';
import * as listingsService from '../services/listings.service';

export const listingsRouter = Router();

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}

// GET /api/listings
listingsRouter.get('/', async (req, res, next) => {
  try {
    const parsedQuery = listListingsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.status(400).json({ error: formatZodError(parsedQuery.error) });
      return;
    }

    const result = await listingsService.listAvailableListings(parsedQuery.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

// NOTE (PRD §4): Register GET /mine BEFORE GET /:id when US-05 lands in Session 3.

// GET /api/listings/:id
listingsRouter.get('/:id', async (req, res, next) => {
  try {
    const listing = await listingsService.getListingById(req.params.id);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    res.status(200).json(listing);
  } catch (err) {
    next(err);
  }
});

// POST /api/listings
listingsRouter.post('/', async (req, res, next) => {
  try {
    const parsedBody = listingInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const created = await listingsService.createListing(parsedBody.data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PUT /api/listings/:id
listingsRouter.put('/:id', async (req, res, next) => {
  try {
    const parsedBody = listingInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const updated = await listingsService.updateListing(
      req.params.id,
      parsedBody.data
    );
    if (!updated) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/listings/:id
listingsRouter.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await listingsService.deleteListing(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
