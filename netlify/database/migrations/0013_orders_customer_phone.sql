-- Adds the customer's phone number to orders, so Admin > Orders can
-- show who to text when a preorder is ready for pickup. Filled in by
-- square-webhook.js from the pickup contact Square collects at checkout.
-- Netlify applies this automatically on deploy.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT;
