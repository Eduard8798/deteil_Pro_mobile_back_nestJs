-- Apply before deploying the API. Existing orders keep their original URL.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS photo_urls TEXT[];
