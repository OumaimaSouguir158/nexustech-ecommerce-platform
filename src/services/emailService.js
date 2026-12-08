'use strict';
// Development transport: logs the message instead of sending it.
// Replace with an SMTP or transactional-email provider in production.
async function sendOrderConfirmation(order) {
  const body = `Order ${order._id} confirmed. Total: ${order.total}`;
  console.log('[email:mock]', body);
  return { delivered: false, mock: true, body };
}

module.exports = { sendOrderConfirmation }; 