import * as Location from 'expo-location';

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN;

export const getAccurateLocation = async (confirmedAddress) => {
  try {
    if (!confirmedAddress || !confirmedAddress.trim()) {
      throw new Error('Please provide your residential address.');
    }

    if (!MAPBOX_TOKEN) {
      throw new Error('Mapbox access token is missing.');
    }

    // 1. Geocode the user's confirmed address
    const query = encodeURIComponent(confirmedAddress.trim());

    const url =
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json` +
      `?access_token=${MAPBOX_TOKEN}` +
      `&country=US` +
      `&types=address` +
      `&limit=1`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Unable to verify your address with Mapbox.');
    }

    const result = await response.json();

    if (!result.features || result.features.length === 0) {
      throw new Error(
        'We could not find this address. Please check and try again.'
      );
    }

    const feature = result.features[0];

    // 2. Extract coordinates
    const [longitude, latitude] = feature.center;

    // 3. Extract address components
    const context = feature.context || [];

    const getContext = (type) => {
      const item = context.find((entry) =>
        entry.id.startsWith(type)
      );

      return item ? item.text : '';
    };

    const addressNumber = feature.address || '';
    const street = feature.text || '';

    const fullStreet = addressNumber
      ? `${addressNumber} ${street}`
      : street;

    // 4. Return verified address information
    return {
      latitude,
      longitude,

      address: feature.place_name || confirmedAddress.trim(),

      street: fullStreet,

      neighborhood:
        getContext('neighborhood') ||
        getContext('locality'),

      city:
        getContext('place') ||
        getContext('district'),

      region: getContext('region'),
      region_code: 'NJ',

      country: getContext('country') || 'United States',
      country_code: 'US',

      postal_code: getContext('postcode'),

      currency: 'USD',
      currency_symbol: '$',

      calling_code: '1',
      country_calling_code: '+1',

      timezone: 'America/New_York',
      language: 'en-US',

      address_source: 'user_confirmed_mapbox',
      geocoding_source: 'mapbox',
      location_accuracy: 'address_geocoded',
    };

  } catch (error) {
    console.error('Accurate location error:', error.message);
    throw error;
  }
};


// Obtain GPS independently.
// GPS must never silently overwrite the confirmed address.

export const getDeviceGPSLocation = async () => {
  try {
    const { status } =
      await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
      return null;
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Highest,
    });

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy,
      gps_source: 'expo-location',
    };

  } catch (error) {
    console.error('GPS location error:', error);
    return null;
  }
};