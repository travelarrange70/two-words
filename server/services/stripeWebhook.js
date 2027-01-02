const crypto = require('crypto');

function createOrderReference() {
  return `order_${crypto.randomUUID()}`;
}

async function processStripeEvent(event, persistence, catalog) {
  const object = event?.data?.object;
  if (!object || !['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'payment_intent.succeeded'].includes(event.type)) {
    return { ignored: true };
  }
  if (event.type.startsWith('checkout.session.') && object.payment_status !== 'paid') {
    return { ignored: true, reason: 'payment_not_paid' };
  }

  const metadata = object.metadata || {};
  const itemId = String(metadata.itemId || '');
  const playerId = String(metadata.playerId || '').slice(0, 64);
  const item = catalog[itemId];
  if (!item || !playerId) {
    const error = new Error('Payment event is missing a valid item or player');
    error.statusCode = 400;
    throw error;
  }

  const orderRef = String(metadata.orderRef || object.id || event.id || '').slice(0, 200);
  if (!orderRef) {
    const error = new Error('Payment event is missing an order reference');
    error.statusCode = 400;
    throw error;
  }

  const award = await persistence.creditStripeOrder(
    orderRef,
    playerId,
    itemId,
    Number(item.doubloons) || 0
  );
  return { processed: true, duplicate: award.duplicate, orderRef, doubloonsAwarded: award.doubloonsAwarded };
}

module.exports = { createOrderReference, processStripeEvent };
