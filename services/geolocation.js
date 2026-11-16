import axios from 'axios';
import * as Location from 'expo-location';

import { MAP_BOX_SECRET_KEY } from '../env';

// Replace with your newly rotated IPData API key.
// Do not reuse the key previously exposed in the chat.
const IPDATA_API_KEY = 'YOUR_NEW_IPDATA_API_KEY';

const MAPBOX_TOKEN = MAP_BOX_SECRET_KEY;

// --------------------------------------------------
// CURRENCY SYMBOLS
// --------------------------------------------------

const currencySymbols = {
  USD: '$',
  CAD: '$',
  GBP: '£',
  EUR: '€',
  NGN: '₦',
  INR: '₹',
  CNY: '¥',
  JPY: '¥',
  AUD: '$',
  BRL: 'R$',
  MXN: '$',
  ZAR: 'R',
};

const getCurrencySymbol = (code) => {
  if (!code) return null;

  return currencySymbols[code.toUpperCase()] || code;
};

// --------------------------------------------------
// COUNTRY CALLING CODE
// --------------------------------------------------

const normalizeCallingCode = (code) => {
  if (!code) return null;

  const digits = String(code).replace(/\D/g, '');

  return digits || null;
};

const getCountryCallingCode = (code) => {
  const digits = normalizeCallingCode(code);

  return digits ? `+${digits}` : null;
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

const validCoordinate = (latitude, longitude) => {
  return (
    latitude !== null &&
    longitude !== null &&
    latitude !== undefined &&
    longitude !== undefined &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    Number(latitude) >= -90 &&
    Number(latitude) <= 90 &&
    Number(longitude) >= -180 &&
    Number(longitude) <= 180
  );
};

const emptyLocation = () => ({
  ip: null,

  latitude: null,
  longitude: null,

  address: null,
  street: null,
  neighborhood: null,

  city: null,
  region: null,
  region_code: null,

  country: null,
  country_code: null,

  postal_code: null,

  currency: null,
  currency_symbol: null,

  calling_code: null,
  country_calling_code: null,

  timezone: null,
  language: null,

  isp: null,

  is_proxy: false,
  is_vpn: false,

  gps_source: null,
  address_source: null,
  ip_source: null,

  location_accuracy: null,

  gps_permission_granted: false,

  raw: null,
});

// --------------------------------------------------
// 1. DEVICE GPS LOCATION
// --------------------------------------------------

const getDeviceLocation = async () => {
  try {
    const permission =
      await Location.requestForegroundPermissionsAsync();

    if (permission.status !== 'granted') {
      console.log('Location permission denied');

      return null;
    }

    // Try cached location first.
    let position = await Location.getLastKnownPositionAsync({
      maxAge: 60000,
      requiredAccuracy: 1000,
    });

    // Obtain fresh location if no suitable cached location.
    if (!position) {
      position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    }

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    if (!validCoordinate(latitude, longitude)) {
      throw new Error('Invalid GPS coordinates');
    }

    return {
      latitude,
      longitude,
      gps_source: 'expo-location',
      gps_permission_granted: true,
      location_accuracy: 'gps',
    };

  } catch (error) {
    console.log('GPS location failed:', error.message);

    return null;
  }
};

// --------------------------------------------------
// 2. IP GEOLOCATION PROVIDERS
// --------------------------------------------------

const ipProviders = [
  {
    name: 'ipdata',

    url: `https://api.ipdata.co?api-key=${IPDATA_API_KEY}`,

    parser: (data) => {
      const currency = data.currency?.code || null;

      return {
        ip: data.ip || null,

        city: data.city || null,
        region: data.region || null,
        region_code: data.region_code || null,

        country: data.country_name || null,
        country_code: data.country_code || null,

        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,

        postal_code: data.postal || null,

        timezone: data.time_zone?.name || null,

        isp: data.asn?.name || null,

        currency,

        calling_code: normalizeCallingCode(data.calling_code),

        country_calling_code: getCountryCallingCode(
          data.calling_code
),

        currency_symbol:
          data.currency?.symbol ||
          getCurrencySymbol(currency),

        language: data.languages?.[0]?.code || null,

        is_proxy: data.threat?.is_proxy || false,

        is_vpn:
          data.threat?.is_tor ||
          data.threat?.is_icloud_relay ||
          false,

        provider: 'ipdata',

        raw: data,
      };
    },
  },

  {
    name: 'ipapi',

    url: 'https://ipapi.co/json/',

    parser: (data) => {
      const currency = data.currency || null;

      return {
        ip: data.ip || null,

        city: data.city || null,
        region: data.region || null,
        region_code: data.region_code || null,

        country: data.country_name || null,
        country_code: data.country_code || null,

        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,

        postal_code: data.postal || null,

        timezone: data.timezone || null,

        isp: data.org || null,

        currency,

        calling_code: normalizeCallingCode(
          data.country_calling_code
        ),
        
        country_calling_code: getCountryCallingCode(
          data.country_calling_code
        ),

        currency_symbol: getCurrencySymbol(currency),

        language: data.languages
          ? data.languages.split(',')[0]
          : null,

        is_proxy: false,
        is_vpn: false,

        provider: 'ipapi',

        raw: data,
      };
    },
  },

  {
    name: 'ipwhois',

    url: 'https://ipwho.is/',

    parser: (data) => {
      if (data.success === false) {
        throw new Error(data.message || 'IP lookup failed');
      }

      const currency = data.currency?.code || null;

      return {
        ip: data.ip || null,

        city: data.city || null,
        region: data.region || null,
        region_code: data.region_code || null,

        country: data.country || null,
        country_code: data.country_code || null,

        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,

        postal_code: data.postal || null,

        timezone: data.timezone?.id || null,

        isp: data.connection?.isp || null,

        currency,

        calling_code: normalizeCallingCode(
          data.calling_code
        ),
        
        country_calling_code: getCountryCallingCode(
          data.calling_code
        ),

        currency_symbol:
          data.currency?.symbol ||
          getCurrencySymbol(currency),

        language: data.languages?.[0]?.code || null,

        is_proxy: false,
        is_vpn: false,

        provider: 'ipwhois',

        raw: data,
      };
    },
  },
];

const fetchIPGeolocation = async () => {
  for (const provider of ipProviders) {
    try {
      console.log(`Trying IP provider: ${provider.name}`);

      const response = await axios.get(provider.url, {
        timeout: 7000,
      });

      const result = provider.parser(response.data);

      // A provider can still be useful without coordinates.
      if (result.ip || result.country_code || result.country) {
        console.log(`IP provider success: ${provider.name}`);

        return result;
      }

    } catch (error) {
      console.log(
        `${provider.name} failed:`,
        error.message
      );
    }
  }

  console.log('All IP geolocation providers failed');

  return null;
};

// --------------------------------------------------
// 3. MAPBOX REVERSE GEOCODING
// --------------------------------------------------

// const getMapboxAddress = async (latitude, longitude) => {
export const getMapboxAddress = async (latitude, longitude) => {
  try {
    if (!MAPBOX_TOKEN) {
      throw new Error('Mapbox token missing');
    }

    if (!validCoordinate(latitude, longitude)) {
      throw new Error('Invalid coordinates supplied to Mapbox');
    }

    const response = await axios.get(
      'https://api.mapbox.com/search/geocode/v6/reverse',
      {
        params: {
          longitude,
          latitude,
          access_token: MAPBOX_TOKEN,
          language: 'en',
        },
        timeout: 10000,
      }
    );

    const feature = response.data?.features?.[0];

    if (!feature) {
      throw new Error('No Mapbox address found');
    }

    const properties = feature.properties || {};
    const context = properties.context || {};

    const getContext = (...keys) => {
      for (const key of keys) {
        if (context[key]) {
          return context[key];
        }
      }

      return null;
    };

    const country = getContext('country');
    const region = getContext('region');
    const place = getContext('place');
    const locality = getContext('locality');

    const neighborhood = getContext('neighborhood');

    const address =
      properties.full_address ||
      [
        properties.name,
        properties.place_formatted,
      ]
        .filter(Boolean)
        .join(', ');

    return {
      address: address || null,

      street: properties.name || null,

      neighborhood:
        neighborhood?.name || null,

      city:
        place?.name ||
        locality?.name ||
        null,

      region: region?.name || null,

      // region_code: region?.region_code || null,

      region_code:
        country?.country_code === 'US'
          ? (region?.region_code || '').replace(/^US-/, '') || null
          : region?.region_code || null,

      country: country?.name || null,

      country_code: country?.country_code || null,

      postal_code:
        getContext('postcode')?.name || null,

      address_source: 'mapbox',
    };

  } catch (error) {
    console.log(
      'Mapbox reverse geocoding failed:',
      error.response?.data || error.message
    );

    return null;
  }
};

// --------------------------------------------------
// 4. EXPO REVERSE GEOCODING FALLBACK
// --------------------------------------------------

const getExpoAddress = async (latitude, longitude) => {
  try {
    if (!validCoordinate(latitude, longitude)) {
      return null;
    }

    const results = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });

    if (!results?.length) {
      return null;
    }

    const result = results[0];

    const address = [
      result.name,
      result.street,
      result.city,
      result.region,
      result.postalCode,
      result.country,
    ]
      .filter(Boolean)
      .join(', ');

    return {
      address: address || null,

      street: result.street || result.name || null,

      neighborhood: result.district || null,

      city: result.city || null,

      region: result.region || null,

      country: result.country || null,

      country_code: result.isoCountryCode || null,

      postal_code: result.postalCode || null,

      address_source: 'expo-location',
    };

  } catch (error) {
    console.log(
      'Expo reverse geocoding failed:',
      error.message
    );

    return null;
  }
};

// --------------------------------------------------
// 5. COMPLETE USER LOCATION
// --------------------------------------------------

export const getCompleteUserLocation = async () => {
  const result = emptyLocation();

  console.log('Starting complete location detection...');

  // Run GPS and IP lookup simultaneously.
  const [gpsResult, ipResult] = await Promise.all([
    getDeviceLocation(),
    fetchIPGeolocation(),
  ]);

  // -----------------------------------------------
  // IP INFORMATION
  // -----------------------------------------------

  if (ipResult) {
    Object.assign(result, {
      ip: ipResult.ip,

      isp: ipResult.isp,

      currency: ipResult.currency,

      currency_symbol: ipResult.currency_symbol,
      
      calling_code: ipResult?.calling_code || null,

      country_calling_code:
        ipResult?.country_calling_code || null,

      timezone: ipResult.timezone,

      language: ipResult.language,

      is_proxy: ipResult.is_proxy,

      is_vpn: ipResult.is_vpn,

      ip_source: ipResult.provider,
    });
  }

  // -----------------------------------------------
  // GPS LOCATION
  // -----------------------------------------------

  if (gpsResult) {
    Object.assign(result, gpsResult);

  } else if (
    ipResult &&
    validCoordinate(
      ipResult.latitude,
      ipResult.longitude
    )
  ) {
    // IP location is approximate, not actual GPS.
    result.latitude = Number(ipResult.latitude);
    result.longitude = Number(ipResult.longitude);

    result.gps_source = 'ip-geolocation';

    result.location_accuracy = 'approximate';
  }

  // -----------------------------------------------
  // ADDRESS LOOKUP
  // -----------------------------------------------

  if (validCoordinate(result.latitude, result.longitude)) {
    let addressResult = await getMapboxAddress(
      result.latitude,
      result.longitude
    );

    if (!addressResult) {
      addressResult = await getExpoAddress(
        result.latitude,
        result.longitude
      );
    }

    if (addressResult) {
      Object.assign(result, addressResult);
    }
  }

  // -----------------------------------------------
  // FILL MISSING LOCATION DATA FROM IP
  // -----------------------------------------------

  if (ipResult) {
    result.city = result.city || ipResult.city;

    result.region = result.region || ipResult.region;

    result.region_code =
      result.region_code || ipResult.region_code;

    result.country = result.country || ipResult.country;

    result.country_code =
      result.country_code || ipResult.country_code;

    result.postal_code =
      result.postal_code || ipResult.postal_code;
  }

  // -----------------------------------------------
  // DEVICE TIMEZONE FALLBACK
  // -----------------------------------------------

  if (!result.timezone) {
    result.timezone =
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      null;
  }

  console.log('Complete location result:', result);

  return result;
};

// --------------------------------------------------
// BACKWARD COMPATIBILITY
// --------------------------------------------------

export default fetchIPGeolocation;




// import axios from 'axios';

// const fetchIPGeolocation = async () => {
//   try {
//     const response = await axios.get('https://api.ipdata.co?api-key=e06531431e4db6191aa06f006e20767e607e189182d563f2ea54795c')
//     console.log("MyGeo", response.data)
//     return response.data
//   } catch (error) {
//     console.log('Error fetching IP geolocation:', error);
//     return null;
//   }
// };

// export default fetchIPGeolocation;


// import axios from 'axios';

// const fetchIPGeolocation = async () => {
//   const providers = [
//     {
//       name: 'ipdata',
//       url: 'https://api.ipdata.co?api-key=e06531431e4db6191aa06f006e20767e607e189182d563f2ea54795c',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         country: data.country_name,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipdata',
//       }),
//     },

//     {
//       name: 'ipapi',
//       url: 'https://ipapi.co/json/',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         country: data.country_name,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipapi',
//       }),
//     },

//     {
//       name: 'ipwhois',
//       url: 'https://ipwho.is/',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         country: data.country,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipwhois',
//       }),
//     },
//   ];

//   for (const provider of providers) {
//     try {
//       console.log(`Trying ${provider.name}...`);

//       const response = await axios.get(provider.url, {
//         timeout: 5000,
//       });

//       if (response.data) {
//         const parsedData = provider.parser(response.data);

//         console.log('✅ Geolocation success:', parsedData);

//         return parsedData;
//       }
//     } catch (error) {
//       console.log(`❌ ${provider.name} failed:`, error.message);
//     }
//   }

//   console.log('❌ All geolocation providers failed');

//   return null;
// };

// export default fetchIPGeolocation;

// import axios from 'axios';

// const fetchIPGeolocation = async () => {
//   const providers = [
//     {
//       name: 'ipdata',
//       url: 'https://api.ipdata.co?api-key=YOUR_API_KEY',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         region_code: data.region_code,
//         country: data.country_name,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipdata',
//       }),
//     },

//     {
//       name: 'ipapi',
//       url: 'https://ipapi.co/json/',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         region_code: data.region_code,
//         country: data.country_name,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipapi',
//       }),
//     },

//     {
//       name: 'ipwhois',
//       url: 'https://ipwho.is/',
//       parser: (data) => ({
//         city: data.city,
//         region: data.region,
//         region_code: data.region_code,
//         country: data.country,
//         latitude: data.latitude,
//         longitude: data.longitude,
//         ip: data.ip,
//         provider: 'ipwhois',
//       }),
//     },
//   ];

//   for (const provider of providers) {
//     try {
//       console.log(`Trying ${provider.name}...`);

//       const response = await axios.get(provider.url, {
//         timeout: 5000,
//       });

//       const parsedData = provider.parser(response.data);

//       // VALIDATE REQUIRED FIELDS
//       const isValid =
//         parsedData.city &&
//         parsedData.region &&
//         parsedData.region_code &&
//         parsedData.country;

//       if (isValid) {
//         console.log('✅ Valid geolocation:', parsedData);
//         return parsedData;
//       }

//       console.log(`⚠️ ${provider.name} missing required fields`);

//     } catch (error) {
//       console.log(`❌ ${provider.name} failed:`, error.message);
//     }
//   }

//   console.log('❌ All providers failed');

//   return null;
// };

// export default fetchIPGeolocation;


// import axios from 'axios';

// const fetchIPGeolocation = async () => {
//   const providers = [
//     {
//       name: 'ipdata',
//       url: 'https://api.ipdata.co?api-key=YOUR_API_KEY',

//       parser: (data) => ({
//         ip: data.ip || null,

//         city: data.city || null,
//         region: data.region || null,
//         region_code: data.region_code || null,

//         country: data.country_name || null,
//         country_code: data.country_code || null,

//         latitude: data.latitude || null,
//         longitude: data.longitude || null,

//         postal_code: data.postal || null,

//         timezone: data.time_zone?.name || null,

//         isp: data.asn?.name || null,

//         currency: data.currency?.code || null,

//         language: data.languages?.[0]?.code || null,

//         is_proxy: data.threat?.is_proxy || false,
//         is_vpn:
//           data.threat?.is_tor ||
//           data.threat?.is_icloud_relay ||
//           false,

//         provider: 'ipdata',

//         raw: data,
//       }),
//     },

//     {
//       name: 'ipapi',
//       url: 'https://ipapi.co/json/',

//       parser: (data) => ({
//         ip: data.ip || null,

//         city: data.city || null,
//         region: data.region || null,
//         region_code: data.region_code || null,

//         country: data.country_name || null,
//         country_code: data.country_code || null,

//         latitude: data.latitude || null,
//         longitude: data.longitude || null,

//         postal_code: data.postal || null,

//         timezone: data.timezone || null,

//         isp: data.org || null,

//         currency: data.currency || null,

//         language: data.languages
//           ? data.languages.split(',')[0]
//           : null,

//         is_proxy: false,
//         is_vpn: false,

//         provider: 'ipapi',

//         raw: data,
//       }),
//     },

//     {
//       name: 'ipwhois',
//       url: 'https://ipwho.is/',

//       parser: (data) => ({
//         ip: data.ip || null,
//         city: data.city || null,
//         region: data.region || null,
//         region_code: data.region_code || null,
//         country: data.country || null,
//         country_code: data.country_code || null,
//         latitude: data.latitude || null,
//         longitude: data.longitude || null,
//         postal_code: data.postal || null,
//         timezone: data.timezone?.id || null,
//         isp: data.connection?.isp || null,
//         currency: data.currency?.code || null,
//         language: data.languages?.[0]?.code || null,
//         is_proxy: false,
//         is_vpn: false,
//         provider: 'ipwhois',
//         raw: data,
//       }),
//     },
//   ];

//   for (const provider of providers) {
//     try {
//       console.log(`🌍 Trying ${provider.name}...`);

//       const response = await axios.get(provider.url, {
//         timeout: 5000,
//       });

//       const parsedData = provider.parser(response.data);

//       // FLEXIBLE VALIDATION
//       const isValid =
//         parsedData.country &&
//         parsedData.country_code &&
//         parsedData.latitude &&
//         parsedData.longitude &&
//         parsedData.currency

//       if (isValid) {
//         console.log(
//           `✅ ${provider.name} success`,
//           parsedData
//         );

//         return parsedData;
//       }

//       console.log(
//         `⚠️ ${provider.name} returned incomplete data`
//       );

//     } catch (error) {
//       console.log(
//         `❌ ${provider.name} failed:`,
//         error.message
//       );
//     }
//   }

//   console.log('❌ All geolocation providers failed');

//   return {
//     ip: null,

//     city: null,
//     region: null,
//     region_code: null,

//     country: null,
//     country_code: null,

//     latitude: null,
//     longitude: null,

//     postal_code: null,

//     timezone: null,

//     isp: null,

//     currency: null,

//     language: null,

//     is_proxy: false,
//     is_vpn: false,

//     provider: null,

//     raw: null,
//   };
// };

// export default fetchIPGeolocation;



// import axios from 'axios';

// // FALLBACK CURRENCY SYMBOLS
// const currencySymbols = {
//   USD: '$',   // United States
//   CAD: '$',   // Canada
//   GBP: '£',   // United Kingdom
//   EUR: '€',   // Europe
//   NGN: '₦',   // Nigeria
//   INR: '₹',   // India
//   CNY: '¥',   // China
//   JPY: '¥',   // Japan
//   AUD: '$',   // Australia
//   BRL: 'R$',  // Brazil
//   MXN: '$',   // Mexico
//   ZAR: 'R',   // South Africa
// };

// const API_KEY ='8608836aa29e2352890739179612edbf6bf884ba5471ceb8a89038bf'

// // GET CURRENCY SYMBOL
// const getCurrencySymbol = (currencyCode) => {
//   if (!currencyCode) return null;

//   return currencySymbols[currencyCode.toUpperCase()] || currencyCode;
// };

// const fetchIPGeolocation = async () => {
//   const providers = [
//     {
//       name: 'ipdata',
//       url: `https://api.ipdata.co?api-key=${API_KEY}`,

//       parser: (data) => {
//         const currencyCode = data.currency?.code || null;

//         return {
//           ip: data.ip || null,
//           city: data.city || null,
//           region: data.region || null,
//           region_code: data.region_code || null,
//           country: data.country_name || null,
//           country_code: data.country_code || null,
//           latitude: data.latitude || null,
//           longitude: data.longitude || null,
//           postal_code: data.postal || null,
//           timezone: data.time_zone?.name || null,
//           isp: data.asn?.name || null,
//           currency: currencyCode,
//           currency_symbol:
//             data.currency?.symbol ||
//             getCurrencySymbol(currencyCode),
//           language: data.languages?.[0]?.code || null,
//           is_proxy: data.threat?.is_proxy || false,
//           is_vpn:
//             data.threat?.is_tor ||
//             data.threat?.is_icloud_relay ||
//             false,
//           provider: 'ipdata',
//           raw: data,
//         };
//       },
//     },

//     {
//       name: 'ipapi',
//       url: 'https://ipapi.co/json/',

//       parser: (data) => {
//         const currencyCode = data.currency || null;

//         return {
//           ip: data.ip || null,

//           city: data.city || null,
//           region: data.region || null,
//           region_code: data.region_code || null,

//           country: data.country_name || null,
//           country_code: data.country_code || null,

//           latitude: data.latitude || null,
//           longitude: data.longitude || null,

//           postal_code: data.postal || null,

//           timezone: data.timezone || null,

//           isp: data.org || null,

//           currency: currencyCode,

//           currency_symbol:
//             getCurrencySymbol(currencyCode),

//           language: data.languages
//             ? data.languages.split(',')[0]
//             : null,

//           is_proxy: false,
//           is_vpn: false,

//           provider: 'ipapi',

//           raw: data,
//         };
//       },
//     },

//     {
//       name: 'ipwhois',
//       url: 'https://ipwho.is/',

//       parser: (data) => {
//         const currencyCode =
//           data.currency?.code || null;

//         return {
//           ip: data.ip || null,
//           city: data.city || null,
//           region: data.region || null,
//           region_code: data.region_code || null,
//           country: data.country || null,
//           country_code: data.country_code || null,
//           latitude: data.latitude || null,
//           longitude: data.longitude || null,
//           postal_code: data.postal || null,
//           timezone: data.timezone?.id || null,
//           isp: data.connection?.isp || null,
//           currency: currencyCode,
//           currency_symbol:
//             data.currency?.symbol ||
//             getCurrencySymbol(currencyCode),
//           language: data.languages?.[0]?.code || null,
//           is_proxy: false,
//           is_vpn: false,
//           provider: 'ipwhois',
//           raw: data,
//         };
//       },
//     },
//   ];

//   for (const provider of providers) {
//     try {
//       console.log(`🌍 Trying ${provider.name}...`);

//       const response = await axios.get(provider.url, {
//         timeout: 5000,
//       });

//       const parsedData = provider.parser(response.data);

//       // FLEXIBLE VALIDATION
//       const isValid =
//         parsedData.country &&
//         parsedData.country_code &&
//         parsedData.latitude &&
//         parsedData.longitude &&
//         parsedData.currency &&
//         parsedData.currency_symbol;

//       if (isValid) {
//         console.log(
//           `✅ ${provider.name} success`,
//           parsedData
//         );

//         return parsedData;
//       }

//       console.log(
//         `⚠️ ${provider.name} returned incomplete data`
//       );

//     } catch (error) {
//       console.log(
//         `❌ ${provider.name} failed:`,
//         error.message
//       );
//     }
//   }

//   console.log('❌ All geolocation providers failed');

//   return {
//     ip: null,
//     city: null,
//     region: null,
//     region_code: null,
//     country: null,
//     country_code: null,
//     latitude: null,
//     longitude: null,
//     postal_code: null,
//     timezone: null,
//     isp: null,
//     currency: null,
//     currency_symbol: null,
//     language: null,
//     is_proxy: false,
//     is_vpn: false,
//     provider: null,
//     raw: null,
//   };
// };

// export default fetchIPGeolocation;


