/**
 * lib/square-phone.js
 * ---------------------------------------------------------------
 * Finds the phone number a customer typed in at Square checkout.
 * Square can keep it in a few places, so this checks each in turn:
 *   1. the order's pickup contact (fulfillment recipient)
 *   2. the Square customer profile linked to the order
 *   3. the Square customer profile linked to the payment
 * Returns the number as a string, or null if none was found.
 * ------------------------------------------------------------- */

const SQUARE_VERSION = '2025-01-23';
const SQUARE_API_BASE = 'https://connect.squareup.com/v2';

async function squareGet(path, accessToken) {
  const res = await fetch(SQUARE_API_BASE + path, {
    headers: { 'Authorization': 'Bearer ' + accessToken, 'Square-Version': SQUARE_VERSION }
  });
  if (!res.ok) return null;
  return res.json();
}

async function customerPhone(customerId, accessToken) {
  if (!customerId) return null;
  const data = await squareGet('/customers/' + encodeURIComponent(customerId), accessToken);
  return (data && data.customer && data.customer.phone_number) || null;
}

async function findPhone({ orderId, paymentId, accessToken }) {
  if (!accessToken) return null;
  try {
    let order = null;
    if (orderId) {
      const data = await squareGet('/orders/' + encodeURIComponent(orderId), accessToken);
      order = data && data.order;
      const f = order && (order.fulfillments || []).find(function (x) {
        return x.pickup_details && x.pickup_details.recipient && x.pickup_details.recipient.phone_number;
      });
      if (f) return f.pickup_details.recipient.phone_number;
      const fromOrderCustomer = await customerPhone(order && order.customer_id, accessToken);
      if (fromOrderCustomer) return fromOrderCustomer;
    }
    if (paymentId) {
      const data = await squareGet('/payments/' + encodeURIComponent(paymentId), accessToken);
      const fromPaymentCustomer = await customerPhone(data && data.payment && data.payment.customer_id, accessToken);
      if (fromPaymentCustomer) return fromPaymentCustomer;
    }
  } catch (e) {
    // Lookup is best-effort — an order without a phone still saves.
  }
  return null;
}

module.exports = { findPhone };
