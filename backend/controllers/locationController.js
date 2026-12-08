/**
 * Location lookup controller using public India Post Pincode API and OpenStreetMap Nominatim.
 * Enables customers to search any Indian pincode, city, area, or town dynamically.
 */

const fetchJsonWithTimeout = async (url, options = {}, timeoutMs = 4500) => {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(`Upstream status ${response.status}`);
  }
  return response.json();
};

const normalizeIndiaPost = (postOffices = []) => {
  return postOffices.slice(0, 8).map((po, idx) => {
    const city = po.District || po.Division || po.Block || po.Name || '';
    const area = po.Name || '';
    const state = po.State || '';
    const pincode = po.Pincode || '';

    return {
      id: `ip-${pincode}-${area}-${idx}`,
      label: area && area !== city ? `${area}, ${city}` : city,
      area,
      city,
      state,
      pincode,
      displayAddress: [area, city, state, pincode].filter(Boolean).join(', '),
      source: 'IndiaPost',
    };
  });
};

const normalizeNominatim = (places = []) => {
  return places.map((place, idx) => {
    const addr = place.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      place.name ||
      '';
    const area =
      addr.suburb || addr.neighbourhood || addr.road || addr.locality || '';
    const state = addr.state || '';
    const pincode = /^\d{6}$/.test(String(addr.postcode || '')) ? addr.postcode : '';

    return {
      id: `osm-${place.place_id || idx}`,
      label: area && area !== city ? `${area}, ${city}` : city || place.name,
      area,
      city,
      state,
      pincode,
      displayAddress: place.display_name,
      source: 'OpenStreetMap',
    };
  });
};

/**
 * GET /api/v1/locations/search?q=<city|area|pincode>
 */
const searchLocations = async (req, res) => {
  const query = String(req.query.q || '').trim();

  if (query.length < 2) {
    return res.status(200).json({
      success: true,
      locations: [],
    });
  }

  const isPincode = /^\d{6}$/.test(query);
  const results = [];

  try {
    if (isPincode) {
      const data = await fetchJsonWithTimeout(
        `https://api.postalpincode.in/pincode/${query}`
      );
      if (Array.isArray(data) && data[0]?.Status === 'Success') {
        results.push(...normalizeIndiaPost(data[0].PostOffice));
      }
    } else {
      const [postOfficeRes, nominatimRes] = await Promise.allSettled([
        fetchJsonWithTimeout(
          `https://api.postalpincode.in/postoffice/${encodeURIComponent(query)}`
        ),
        fetchJsonWithTimeout(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(
            query
          )}`,
          {
            headers: {
              'User-Agent': 'SwiftParcelCourierApp/1.0',
            },
          }
        ),
      ]);

      if (
        postOfficeRes.status === 'fulfilled' &&
        Array.isArray(postOfficeRes.value) &&
        postOfficeRes.value[0]?.Status === 'Success'
      ) {
        results.push(...normalizeIndiaPost(postOfficeRes.value[0].PostOffice));
      }

      if (
        nominatimRes.status === 'fulfilled' &&
        Array.isArray(nominatimRes.value)
      ) {
        results.push(...normalizeNominatim(nominatimRes.value));
      }
    }
  } catch (error) {
    // Graceful fallback: return empty list so user can still enter custom address manually
  }

  // Deduplicate by displayAddress
  const seen = new Set();
  const uniqueLocations = results.filter((item) => {
    const key = `${item.city}|${item.area}|${item.pincode}`.toLowerCase();
    if (!item.city || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return res.status(200).json({
    success: true,
    locations: uniqueLocations.slice(0, 10),
  });
};

module.exports = {
  searchLocations,
};
