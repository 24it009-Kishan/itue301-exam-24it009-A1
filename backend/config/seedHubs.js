const Hub = require('../models/Hub');
const { hubCache, HUBS_CACHE_KEY } = require('./cache');

const DEFAULT_HUBS = [
  // Gujarat
  { name: 'Ahmedabad Central Hub', city: 'Ahmedabad', pincode: '380001', isOperational: true },
  { name: 'Anand Charotar Hub', city: 'Anand', pincode: '388001', isOperational: true },
  { name: 'Bhavnagar Port Hub', city: 'Bhavnagar', pincode: '364001', isOperational: true },
  { name: 'Gandhinagar Capital Hub', city: 'Gandhinagar', pincode: '382010', isOperational: true },
  { name: 'Jamnagar Brass City Hub', city: 'Jamnagar', pincode: '361001', isOperational: true },
  { name: 'Rajkot Maintenance Hub', city: 'Rajkot', pincode: '360001', isOperational: false },
  { name: 'Surat Diamond City Hub', city: 'Surat', pincode: '395003', isOperational: true },
  { name: 'Vadodara Express Hub', city: 'Vadodara', pincode: '390001', isOperational: true },

  // West & Central India
  { name: 'Bhopal Lake City Hub', city: 'Bhopal', pincode: '462001', isOperational: true },
  { name: 'Indore Malwa Hub', city: 'Indore', pincode: '452001', isOperational: true },
  { name: 'Mumbai Western Gateway Hub', city: 'Mumbai', pincode: '400001', isOperational: true },
  { name: 'Nagpur Zero Mile Hub', city: 'Nagpur', pincode: '440001', isOperational: true },
  { name: 'Nashik Wine City Hub', city: 'Nashik', pincode: '422001', isOperational: true },
  { name: 'Panaji Konkan Hub', city: 'Panaji', pincode: '403001', isOperational: true },
  { name: 'Pune Deccan Hub', city: 'Pune', pincode: '411001', isOperational: true },
  { name: 'Raipur Central Hub', city: 'Raipur', pincode: '492001', isOperational: true },
  { name: 'Thane Metro Hub', city: 'Thane', pincode: '400601', isOperational: true },

  // North India
  { name: 'Amritsar Golden Hub', city: 'Amritsar', pincode: '143001', isOperational: true },
  { name: 'Chandigarh Tricity Hub', city: 'Chandigarh', pincode: '160001', isOperational: true },
  { name: 'Dehradun Valley Hub', city: 'Dehradun', pincode: '248001', isOperational: true },
  { name: 'Gurugram Cyber Hub', city: 'Gurugram', pincode: '122001', isOperational: true },
  { name: 'Jaipur Pink City Hub', city: 'Jaipur', pincode: '302001', isOperational: true },
  { name: 'Jammu Northern Hub', city: 'Jammu', pincode: '180001', isOperational: true },
  { name: 'Jodhpur Marwar Hub', city: 'Jodhpur', pincode: '342001', isOperational: true },
  { name: 'Kanpur Industrial Hub', city: 'Kanpur', pincode: '208001', isOperational: true },
  { name: 'Lucknow Awadh Hub', city: 'Lucknow', pincode: '226001', isOperational: true },
  { name: 'Ludhiana Logistics Hub', city: 'Ludhiana', pincode: '141001', isOperational: true },
  { name: 'New Delhi NCR Hub', city: 'New Delhi', pincode: '110001', isOperational: true },
  { name: 'Noida Express Hub', city: 'Noida', pincode: '201301', isOperational: true },
  { name: 'Udaipur Mewar Hub', city: 'Udaipur', pincode: '313001', isOperational: true },
  { name: 'Varanasi Kashi Hub', city: 'Varanasi', pincode: '221001', isOperational: true },

  // South India
  { name: 'Bengaluru Silicon Hub', city: 'Bengaluru', pincode: '560001', isOperational: true },
  { name: 'Chennai Coastal Hub', city: 'Chennai', pincode: '600001', isOperational: true },
  { name: 'Coimbatore Textile Hub', city: 'Coimbatore', pincode: '641001', isOperational: true },
  { name: 'Hyderabad Hi-Tech Hub', city: 'Hyderabad', pincode: '500001', isOperational: true },
  { name: 'Kochi Harbour Hub', city: 'Kochi', pincode: '682001', isOperational: true },
  { name: 'Madurai Temple City Hub', city: 'Madurai', pincode: '625001', isOperational: true },
  { name: 'Mysuru Heritage Hub', city: 'Mysuru', pincode: '570001', isOperational: true },
  { name: 'Thiruvananthapuram South Hub', city: 'Thiruvananthapuram', pincode: '695001', isOperational: true },
  { name: 'Vijayawada Krishna Hub', city: 'Vijayawada', pincode: '520001', isOperational: true },
  { name: 'Visakhapatnam Vizag Hub', city: 'Visakhapatnam', pincode: '530001', isOperational: true },

  // East & Northeast India
  { name: 'Bhubaneswar Kalinga Hub', city: 'Bhubaneswar', pincode: '751001', isOperational: true },
  { name: 'Guwahati Northeast Hub', city: 'Guwahati', pincode: '781001', isOperational: true },
  { name: 'Kolkata Eastern Gateway Hub', city: 'Kolkata', pincode: '700001', isOperational: true },
  { name: 'Patna Magadh Hub', city: 'Patna', pincode: '800001', isOperational: true },
  { name: 'Ranchi Jharkhand Hub', city: 'Ranchi', pincode: '834001', isOperational: true },
];

/**
 * Seeds default pan-India hubs idempotently on server startup.
 * Inserts any missing hubs even if some hubs already exist, and keeps at least
 * one non-operational hub (Rajkot Maintenance Hub) for testing.
 */
const seedHubs = async () => {
  const existing = await Hub.find().select('name').lean();
  const existingNames = new Set(existing.map((h) => h.name));

  const missingHubs = DEFAULT_HUBS.filter((hub) => !existingNames.has(hub.name));

  if (missingHubs.length > 0) {
    await Hub.insertMany(missingHubs);
    hubCache.del(HUBS_CACHE_KEY);
    console.log(`[SEED] Inserted ${missingHubs.length} courier hubs (total pan-India network: ${existing.length + missingHubs.length}).`);
  }
};

module.exports = {
  seedHubs,
  DEFAULT_HUBS,
};
