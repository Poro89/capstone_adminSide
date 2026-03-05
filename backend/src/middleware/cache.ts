import { Request, Response, NextFunction } from 'express';

// Simple in-memory cache using Map
const cache = new Map<string, { data: any; timestamp: number }>();

// Cache duration in milliseconds (default: 5 minutes)
const DEFAULT_CACHE_DURATION = 5 * 60 * 1000;

export const cacheMiddleware = (duration: number = DEFAULT_CACHE_DURATION) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Create cache key from URL and query params
    const cacheKey = `${req.originalUrl || req.url}`;
    const cached = cache.get(cacheKey);

    // Check if cache is valid
    if (cached && Date.now() - cached.timestamp < duration) {
      return res.json(cached.data);
    }

    // Store original json function
    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      // Only cache successful responses (status 200)
      if (res.statusCode === 200) {
        cache.set(cacheKey, {
          data: body,
          timestamp: Date.now()
        });
      }
      return originalJson(body);
    };

    next();
  };
};

// Clear cache manually (useful for POST/PUT/DELETE operations)
export const clearCache = (pattern?: string) => {
  if (!pattern) {
    cache.clear();
    return;
  }

  // Clear cache entries matching pattern
  for (const key of cache.keys()) {
    if (key.includes(pattern)) {
      cache.delete(key);
    }
  }
};

