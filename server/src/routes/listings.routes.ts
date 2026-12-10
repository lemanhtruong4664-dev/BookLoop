import { Router } from 'express';
import type { ZodError } from 'zod';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware';
import {
  listingInputSchema,
  listListingsQuerySchema,
} from '../schemas/listing.schema';
import * as listingsService from '../services/listings.service';
import {
  ListingForbiddenError,
  ListingNotFoundError,
} from '../services/listings.service';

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
listingsRouter.get('/', optionalAuth, async (req, res, next) => {
  try {
    const parsedQuery = listListingsQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.status(400).json({ error: formatZodError(parsedQuery.error) });
      return;
    }

    const result = await listingsService.listAvailableListings(
      parsedQuery.data,
      req.user?.id
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

// NOTE (PRD §4): Register GET /mine BEFORE GET /:id when US-05 lands in Session 3.

// GET /api/listings/:id
listingsRouter.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const listing = await listingsService.getListingById(
      req.params.id,
      req.user?.id
    );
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
listingsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const parsedBody = listingInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const created = await listingsService.createListing(
      parsedBody.data,
      req.user.id
    );
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PUT /api/listings/:id
listingsRouter.put('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const parsedBody = listingInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const updated = await listingsService.updateListing(
      req.params.id,
      parsedBody.data,
      req.user.id
    );
    res.status(200).json(updated);
  } catch (err) {
    if (err instanceof ListingNotFoundError) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    if (err instanceof ListingForbiddenError) {
      res.status(403).json({ error: 'Forbidden: you do not own this listing' });
      return;
    }
    next(err);
  }
});

// DELETE /api/listings/:id
listingsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    await listingsService.deleteListing(req.params.id, req.user.id);
    res.status(204).send();
  } catch (err) {
    if (err instanceof ListingNotFoundError) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    if (err instanceof ListingForbiddenError) {
      res.status(403).json({ error: 'Forbidden: you do not own this listing' });
      return;
    }
    next(err);
  }
});
