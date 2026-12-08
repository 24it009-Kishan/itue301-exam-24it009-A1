const parcelEvents = require('../events/parcelEvents');

let isRegistered = false;

const registerNotificationListeners = () => {
  if (isRegistered) return;
  isRegistered = true;

  parcelEvents.on('parcel-booked', async (payload) => {
    try {
      const { trackingId, destinationCity, customerEmail } = payload || {};
      const startTime = new Date().toISOString();
      console.log(
        `[NOTIFY] start | ${startTime} | Sending SMS/Email alert for ${trackingId} -> ${destinationCity} (${customerEmail})`
      );

      // Simulate async SMS gateway delay (2 seconds) without blocking HTTP response
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const doneTime = new Date().toISOString();
      console.log(
        `[NOTIFY] done  | ${doneTime} | Notification delivered for ${trackingId} (${customerEmail})`
      );
    } catch (error) {
      console.error(
        `[NOTIFY] error | ${new Date().toISOString()} | Failed to send notification:`,
        error.message
      );
    }
  });
};

module.exports = {
  registerNotificationListeners,
};
