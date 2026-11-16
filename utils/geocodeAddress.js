// // geocoding.js
// // import { GOOGLE_MAPS_API_KEY } from "../secret";
// import * as Location from 'expo-location';
// import { Alert, Platform } from 'react-native'; // optional for user feedback
// const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;
// const apiKey = GOOGLE_MAPS_API_KEY;

// // Helper to request location permission (only called when needed)
// const requestLocationPermission = async () => {
//   const { status: existingStatus } = await Location.getForegroundPermissionsAsync();
//   if (existingStatus === 'granted') return true;

//   const { status } = await Location.requestForegroundPermissionsAsync();
//   if (status !== 'granted') {
//     throw new Error('Location permission is required to use the fallback geocoding service.');
//   }
//   return true;
// };

// const parseGoogleComponents = (addressComponents) => {
//   let cityLong = '', cityShort = '', stateLong = '', stateShort = '';
//   let countryLong = '', countryShort = '', postalCode = '';

//   addressComponents.forEach(component => {
//     if (component.types.includes('locality')) {
//       cityLong = component.long_name;
//       cityShort = component.short_name;
//     }
//     if (component.types.includes('administrative_area_level_1')) {
//       stateLong = component.long_name;
//       stateShort = component.short_name;
//     }
//     if (component.types.includes('country')) {
//       countryLong = component.long_name;
//       countryShort = component.short_name;
//     }
//     if (component.types.includes('postal_code')) {
//       postalCode = component.long_name;
//     }
//   });

//   return { cityLong, cityShort, stateLong, stateShort, countryLong, countryShort, postalCode };
// };

// const parseExpoComponents = (expoResult) => ({
//   cityLong: expoResult.city || '',
//   cityShort: expoResult.city || '',
//   stateLong: expoResult.region || '',
//   stateShort: expoResult.region || '',
//   countryLong: expoResult.country || '',
//   countryShort: expoResult.country || '',
//   postalCode: expoResult.postalCode || ''
// });

// export const geocodeAddress = async (address) => {
//   // First try Google Geocoding API (no permissions needed)
//   try {
//     const googleResponse = await fetch(
//       `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`
//     );
//     const googleData = await googleResponse.json();

//     if (googleData.status === 'OK' && googleData.results.length > 0) {
//       const location = googleData.results[0].geometry.location;
//       const components = parseGoogleComponents(googleData.results[0].address_components);
//       return {
//         ...location,
//         ...components,
//         source: 'google'
//       };
//     }
//     throw new Error(`Google Geocoding failed: ${googleData.status}`);
//   } catch (googleError) {
//     console.log('Google geocoding error, falling back to Expo Location:', googleError.message);
//   }

//   // Fallback to Expo Location – may require permission
//   try {
//     // Request permission before using Expo Location (only on Android, but safe on iOS)
//     await requestLocationPermission();

//     const expoResults = await Location.geocodeAsync(address);
//     if (expoResults.length === 0) {
//       throw new Error('No results from Expo Location');
//     }

//     const { latitude, longitude } = expoResults[0];
//     const reverseGeocode = await Location.reverseGeocodeAsync({ latitude, longitude });
//     if (reverseGeocode.length === 0) {
//       throw new Error('Reverse geocoding failed');
//     }

//     return {
//       latitude,
//       longitude,
//       ...parseExpoComponents(reverseGeocode[0]),
//       source: 'expo'
//     };
//   } catch (expoError) {
//     // Permission denied or other error
//     console.error('Expo fallback failed:', expoError.message);
//     // Optionally show an alert for debugging (remove in production)
//     if (__DEV__) {
//       Alert.alert('Geocoding Error', expoError.message);
//     }
//     throw new Error('Address lookup failed using both Google and Expo methods');
//   }
// };

// // Optional: export a standalone permission request function for components that need it
// export const ensureLocationPermission = requestLocationPermission;



// // Add this to geocoding.js
// export const testGooglePlacesApiKey = async () => {
//   try {
//     // Simple test request to Places Autocomplete API
//     const response = await fetch(
//       `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=test&key=${GOOGLE_MAPS_API_KEY}`
//     );
//     const data = await response.json();
//     // If status is OK or ZERO_RESULTS, the key is valid.
//     // If status is REQUEST_DENIED, the key is invalid/restricted.
//     return data.status !== 'REQUEST_DENIED';
//   } catch (error) {
//     console.error('Places API test failed:', error);
//     return false;
//   }
// };




import * as Location from 'expo-location';
import { Alert } from 'react-native';
import { MAP_BOX_SECRET_KEY } from '../env';

const MAPBOX_ACCESS_TOKEN = MAP_BOX_SECRET_KEY;


// Request location permission for Expo fallback
const requestLocationPermission = async () => {
  const { status: existingStatus } =
    await Location.getForegroundPermissionsAsync();

  if (existingStatus === 'granted') return true;

  const { status } =
    await Location.requestForegroundPermissionsAsync();

  if (status !== 'granted') {
    throw new Error('Location permission is required for Expo geocoding.');
  }

  return true;
};

// Extract address components from Mapbox response
const parseMapboxComponents = (properties = {}) => {
  const context = properties.context || {};

  const city =
    context.place?.name ||
    context.locality?.name ||
    '';

  const state =
    context.region?.name || '';

  const country =
    context.country?.name || '';

  const postalCode =
    context.postcode?.name || '';

  return {
    cityLong: city,
    cityShort: city,
    stateLong: state,
    stateShort: state,
    countryLong: country,
    countryShort: context.country?.country_code || country,
    postalCode,
  };
};

// Extract address and coordinates from Mapbox feature
const parseMapboxFeature = (feature) => {
  const properties = feature.properties || {};

  const longitude =
    feature.geometry?.coordinates?.[0] ??
    properties.coordinates?.longitude;

  const latitude =
    feature.geometry?.coordinates?.[1] ??
    properties.coordinates?.latitude;

  const address =
    properties.full_address ||
    [
      properties.name,
      properties.place_formatted,
    ].filter(Boolean).join(', ');

  if (
    !address ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    throw new Error('Invalid address information returned by Mapbox.');
  }

  return {
    address,
    latitude,
    longitude,
    ...parseMapboxComponents(properties),
    source: 'mapbox',
  };
};

// Mapbox forward geocoding
export const geocodeAddress = async (address) => {
  if (!address || !address.trim()) {
    throw new Error('Please provide an address.');
  }

  // First attempt: Mapbox permanent geocoding.
  // Permanent results can be saved in MongoDB.
  try {
    if (!MAPBOX_ACCESS_TOKEN) {
      throw new Error('Mapbox access token is missing.');
    }

    const params = new URLSearchParams({
      q: address.trim(),
      access_token: MAPBOX_ACCESS_TOKEN,
      autocomplete: 'false',
      permanent: 'true',
      limit: '1',
      types: 'address',
      language: 'en',
    });

    const response = await fetch(
      `https://api.mapbox.com/search/geocode/v6/forward?${params}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || `Mapbox request failed: ${response.status}`
      );
    }

    if (!data.features || data.features.length === 0) {
      throw new Error('No matching address found.');
    }

    return parseMapboxFeature(data.features[0]);

  } catch (mapboxError) {
    console.log(
      'Mapbox geocoding failed:',
      mapboxError.message
    );
  }

  // Second attempt: Expo Location fallback
  try {
    await requestLocationPermission();

    const expoResults = await Location.geocodeAsync(address);

    if (!expoResults.length) {
      throw new Error('No results from Expo Location.');
    }

    const { latitude, longitude } = expoResults[0];

    const reverseResults =
      await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

    const result = reverseResults[0] || {};

    return {
      address,
      latitude,
      longitude,

      cityLong: result.city || '',
      cityShort: result.city || '',

      stateLong: result.region || '',
      stateShort: result.region || '',

      countryLong: result.country || '',
      countryShort: result.isoCountryCode || '',

      postalCode: result.postalCode || '',

      source: 'expo',
    };

  } catch (expoError) {
    console.error(
      'Expo geocoding fallback failed:',
      expoError.message
    );

    if (__DEV__) {
      Alert.alert(
        'Geocoding Error',
        expoError.message
      );
    }

    throw new Error(
      'Address lookup failed using Mapbox and Expo Location.'
    );
  }
};

// Optional permission helper
export const ensureLocationPermission =
  requestLocationPermission;