/**
 * get-orders.js
 * ---------------------------------------------------------------
 * Powers the admin Orders page. Requires a valid admin session
 * cookie (set by admin-login.js) — anyone without it gets a 401.
 *
 * GET -> returns { orders: [...] }, newest first.
 * ------------------------------------------------------------- */

const { getDatabase } = require('@netlify/database');
const { isValidSession } = require('./lib/admin-session');
const { findPhone } = require('./lib/square-phone');

exports.handler = async function (event) {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  if (!isValidSession(event)) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Not signed in.' }) };
  }

  const db = getDatabase({ connectionString: process.env.DATABASE_CONNECTION_STRING });

  try {
    const orders = await db.sql`
      SELECT id, square_order_id, square_payment_id, customer_name, customer_email, customer_phone, items, total_amount, status, created_at
      FROM orders ORDER BY created_at DESC
    `;

    // Fill in phone numbers for orders saved without one (e.g. before
    // phone numbers were saved) by asking Square. Saved back so each
    // order is only looked up once; '' means "checked, Square has none".
    const missing = orders.filter(function (o) { return o.customer_phone == null; }).slice(0, 20);
    const accessToken = process.env.SQUARE_ACCESS_TOKEN;
    if (missing.length && accessToken) {
      await Promise.all(missing.map(async function (o) {
        const phone = await findPhone({ orderId: o.square_order_id, paymentId: o.square_payment_id, accessToken });
        o.customer_phone = phone || '';
        try {
          await db.sql`UPDATE orders SET customer_phone = ${o.customer_phone} WHERE id = ${o.id}`;
        } catch (e) { /* shows this time, retried next load */ }
      }));
    }

    return { statusCode: 200, body: JSON.stringify({ orders }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Could not load orders.' }) };
  }
};
