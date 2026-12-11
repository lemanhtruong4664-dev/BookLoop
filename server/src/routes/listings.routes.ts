import { Router } from 'express';
import type { ZodError } from 'zod';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware';
import {
  listingIdParamSchema,
  listingInputSchema,
  listListingsQuerySchema,
  updateListingStatusSchema,
} from '../schemas/listing.schema';
import * as listingsService from '../services/listings.service';
import {
  ListingForbiddenError,
  ListingNotAvailableError,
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

// GET /api/listings/mine (registered BEFORE /:id per PRD §4)
listingsRouter.get('/mine', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const listings = await listingsService.listMyListings(req.user.id);
    res.status(200).json(listings);
  } catch (err) {
    next(err);
  }
});

// GET /api/listings/latest-contact (registered BEFORE /:id)
listingsRouter.get('/latest-contact', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const contactInfo = await listingsService.getLatestContactInfo(req.user.id);
    res.status(200).json({ contactInfo });
  } catch (err) {
    next(err);
  }
});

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

// PATCH /api/listings/:id/status
listingsRouter.patch('/:id/status', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const parsedBody = updateListingStatusSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const updated = await listingsService.updateListingStatus(
      req.params.id,
      parsedBody.data.status,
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

// POST /api/listings/:id/bump
listingsRouter.post('/:id/bump', requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const parsedParams = listingIdParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.status(400).json({ error: formatZodError(parsedParams.error) });
      return;
    }
    const updated = await listingsService.bumpListing(parsedParams.data.id, req.user.id);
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
    if (err instanceof ListingNotAvailableError) {
      res.status(400).json({ error: 'Only available listings can be bumped' });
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
