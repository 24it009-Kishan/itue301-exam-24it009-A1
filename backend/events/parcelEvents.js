const EventEmitter = require('events');

class ParcelEventEmitter extends EventEmitter {}

// Shared singleton EventEmitter instance across the application
const parcelEvents = new ParcelEventEmitter();

module.exports = parcelEvents;
