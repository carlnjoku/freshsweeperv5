import React, {
    useState,
    useEffect,
    useMemo,
    useRef,
    useContext,
  } from 'react';
  
  import { useNavigation } from '@react-navigation/native';
  
  import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Alert,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    Modal,
  } from 'react-native';
  
  import MapView, {
    Marker,
    Circle,
  } from 'react-native-maps';
  
  import * as Location from 'expo-location';
  
  import { AuthContext } from '../../../context/AuthContext';
  import userService from '../../../services/connection/userService';
  
  import { tSafe } from '../../../utils/tSafe';
  
  import { useTheme } from '../../../theme';
  
  const RADIUS_OPTIONS = [5, 10, 15, 20, 30];
  
  const DEFAULT_REGION = {
    latitude: 40.7282,
    longitude: -74.0776,
    latitudeDelta: 0.12,
    longitudeDelta: 0.12,
  };
  
  const DEFAULT_RADIUS = 10;
  
  const getAreaId = area => area.id || area._id;
  
  const normalizeAreas = input => {
    if (!Array.isArray(input)) return [];
  
    return input.map((area, index) => ({
      ...area,
  
      id: area.id || area._id || `area_${index}_${Date.now()}`,
  
      city: area.city || '',
      state: area.state || '',
      state_code: area.state_code || '',
      postal_code: area.postal_code || '',
      country: area.country || '',
      country_code: area.country_code || '',
  
      latitude: Number.isFinite(Number(area.latitude))
        ? Number(area.latitude)
        : DEFAULT_REGION.latitude,
  
      longitude: Number.isFinite(Number(area.longitude))
        ? Number(area.longitude)
        : DEFAULT_REGION.longitude,
  
      radius_miles: RADIUS_OPTIONS.includes(
        Number(area.radius_miles)
      )
        ? Number(area.radius_miles)
        : DEFAULT_RADIUS,
  
      is_active: area.is_active !== false,
  
      created_at: area.created_at || null,
      updated_at: area.updated_at || null,
    }));
  };
  

  const CleanerServiceArea = ({ onClose }) => {
  
    const navigation = useNavigation();
  
    const {
      currentUserId,
      updateUser,
    } = useContext(AuthContext);
  
    const { theme } = useTheme();
  
    const styles = useMemo(
      () => createStyles(theme),
      [theme]
    );
  
    const mapRef = useRef(null);
    const geocodeRequestRef = useRef(0);
    const mountedRef = useRef(true);
  
    // =====================================================
    // SERVICE AREA STATE
    // =====================================================
  
    const [areas, setAreas] = useState([]);
  
    const [loadingAreas, setLoadingAreas] = useState(true);
    const [saving, setSaving] = useState(false);
  
    // =====================================================
    // MODAL STATE
    // =====================================================
  
    const [modalVisible, setModalVisible] = useState(false);
    const [editingId, setEditingId] = useState(null);
  
    // =====================================================
    // FORM STATE
    // =====================================================
  
    const [city, setCity] = useState('');
    const [state, setState] = useState('');
    const [stateCode, setStateCode] = useState('');
    const [postalCode, setPostalCode] = useState('');
    const [country, setCountry] = useState('United States');
    const [countryCode, setCountryCode] = useState('US');
  
    const [latitude, setLatitude] = useState(
      DEFAULT_REGION.latitude
    );
  
    const [longitude, setLongitude] = useState(
      DEFAULT_REGION.longitude
    );
  
    const [radius, setRadius] = useState(DEFAULT_RADIUS);
    const [isActive, setIsActive] = useState(true);
  
    const [geocoding, setGeocoding] = useState(false);
  
    // =====================================================
    // LOAD SAVED SERVICE AREAS
    // =====================================================
  
    useEffect(() => {
  
      mountedRef.current = true;
  
      const loadServiceAreas = async () => {
  
        if (!currentUserId) {
          setLoadingAreas(false);
          return;
        }
  
        try {
  
          setLoadingAreas(true);
  
          const response = await userService.getUser(
            currentUserId
          );
  
          const user =
            response?.data?.user ||
            response?.data ||
            response?.user ||
            {};
  
          const savedAreas = Array.isArray(user.service_areas)
            ? user.service_areas
            : user.service_area
              ? [user.service_area]
              : [];
  
          if (mountedRef.current) {
            setAreas(normalizeAreas(savedAreas));
          }
  
        } catch (error) {
  
          console.error(
            'Load service areas error:',
            error?.response?.data || error.message
          );
  
          Alert.alert(
            tSafe('error', 'Error'),
            tSafe(
              'unable_to_load_service_areas',
              'Unable to load your saved service areas.'
            )
          );
  
        } finally {
  
          if (mountedRef.current) {
            setLoadingAreas(false);
          }
  
        }
      };
  
      loadServiceAreas();
  
      return () => {
        mountedRef.current = false;
      };
  
    }, [currentUserId]);
  
    // =====================================================
    // REVERSE GEOCODING
    // =====================================================
  
    const updatePlaceFromCoordinates = async (lat, lon) => {
  
      const requestId = ++geocodeRequestRef.current;
  
      try {
  
        setGeocoding(true);
  
        if (Platform.OS === 'android') {
  
          let permission =
            await Location.getForegroundPermissionsAsync();
  
          if (!permission.granted) {
            permission =
              await Location.requestForegroundPermissionsAsync();
          }
  
          if (!permission.granted) {
            throw new Error(
              tSafe(
                'location_permission_required',
                'Location permission is required to identify this location.'
              )
            );
          }
  
        }
  
        const result = await Location.reverseGeocodeAsync({
          latitude: Number(lat),
          longitude: Number(lon),
        });
  
        if (requestId !== geocodeRequestRef.current) return;
  
        if (!result?.length) {
          throw new Error(
            tSafe(
              'unable_to_identify_location',
              'Unable to identify this location.'
            )
          );
        }
  
        const address = result[0];
  
        setCity(
          address.city ||
          address.district ||
          address.subregion ||
          address.name ||
          ''
        );
  
        setState(address.region || '');
  
        setStateCode('');
  
        setPostalCode(address.postalCode || '');
  
        setCountry(address.country || '');
  
        setCountryCode(address.isoCountryCode || '');
  
      } catch (error) {
  
        console.error(
          'Reverse geocoding error:',
          error.message
        );
  
        if (requestId === geocodeRequestRef.current) {
          Alert.alert(
            tSafe('location_error_title', 'Location Error'),
            error.message ||
              tSafe(
                'unable_to_identify_location',
                'Unable to identify this location.'
              )
          );
        }
  
      } finally {
  
        if (requestId === geocodeRequestRef.current) {
          setGeocoding(false);
        }
  
      }
    };
  
    // =====================================================
    // CANCEL GEOCODING
    // =====================================================
  
    const cancelPendingGeocoding = () => {
  
      geocodeRequestRef.current += 1;
  
      setGeocoding(false);
  
    };
  
    // =====================================================
    // RESET FORM
    // =====================================================
  
    const resetForm = () => {
  
      cancelPendingGeocoding();
  
      setEditingId(null);
  
      setCity('');
      setState('');
      setStateCode('');
      setPostalCode('');
      setCountry('United States');
      setCountryCode('US');
  
      setLatitude(DEFAULT_REGION.latitude);
      setLongitude(DEFAULT_REGION.longitude);
  
      setRadius(DEFAULT_RADIUS);
  
      setIsActive(true);
  
    };
  
    // =====================================================
    // OPEN ADD MODAL
    // =====================================================
  
    const openAddModal = () => {
  
      resetForm();
  
      setModalVisible(true);
  
    };
  
    // =====================================================
    // OPEN EDIT MODAL
    // =====================================================
  
    const openEditModal = area => {
  
      cancelPendingGeocoding();
  
      setEditingId(getAreaId(area));
  
      setCity(area.city || '');
      setState(area.state || '');
      setStateCode(area.state_code || '');
      setPostalCode(area.postal_code || '');
      setCountry(area.country || '');
      setCountryCode(area.country_code || '');
  
      setLatitude(Number(area.latitude));
      setLongitude(Number(area.longitude));
  
      setRadius(
        RADIUS_OPTIONS.includes(Number(area.radius_miles))
          ? Number(area.radius_miles)
          : DEFAULT_RADIUS
      );
  
      setIsActive(area.is_active !== false);
  
      setModalVisible(true);
  
    };
  
    // =====================================================
    // MAP LOCATION SELECTION
    // =====================================================
  
    const handleMapPress = async event => {
  
      const coordinate = event.nativeEvent.coordinate;
  
      const lat = coordinate.latitude;
      const lon = coordinate.longitude;
  
      setLatitude(lat);
      setLongitude(lon);
  
      await updatePlaceFromCoordinates(lat, lon);
  
    };
  
    // =====================================================
    // MARKER DRAG
    // =====================================================
  
    const handleMarkerDrag = async event => {
  
      const coordinate = event.nativeEvent.coordinate;
  
      const lat = coordinate.latitude;
      const lon = coordinate.longitude;
  
      setLatitude(lat);
      setLongitude(lon);
  
      await updatePlaceFromCoordinates(lat, lon);
  
    };
  
    // =====================================================
    // MOVE MAP
    // =====================================================
  
    const moveMapToLocation = (lat, lon) => {
  
      mapRef.current?.animateToRegion(
        {
          latitude: lat,
          longitude: lon,
          latitudeDelta: 0.08,
          longitudeDelta: 0.08,
        },
        400
      );
  
    };
  
    // =====================================================
    // VALIDATE COORDINATES
    // =====================================================
  
    const isValidCoordinates = () => {
  
      return (
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
      );
  
    };
  
    // =====================================================
    // ADD / UPDATE SERVICE AREA
    // =====================================================
  
    const handleSaveArea = () => {
  
      if (geocoding) {
  
        Alert.alert(
          tSafe('please_wait_title', 'Please Wait'),
          tSafe(
            'still_identifying_location',
            'We are still identifying the selected location.'
          )
        );
  
        return;
      }
  
      if (!city.trim()) {
  
        Alert.alert(
          tSafe('missing_city_title', 'Missing City'),
          tSafe(
            'missing_city_message',
            'Please select a location on the map or enter the city.'
          )
        );
  
        return;
      }
  
      if (!state.trim()) {
  
        Alert.alert(
          tSafe('missing_state_title', 'Missing State'),
          tSafe(
            'missing_state_message',
            'Please enter the state or province.'
          )
        );
  
        return;
      }
  
      if (!country.trim()) {
  
        Alert.alert(
          tSafe('missing_country_title', 'Missing Country'),
          tSafe(
            'missing_country_message',
            'Please enter the country.'
          )
        );
  
        return;
      }
  
      if (!isValidCoordinates()) {
  
        Alert.alert(
          tSafe('invalid_location_title', 'Invalid Location'),
          tSafe(
            'invalid_location_message',
            'Please select a valid location on the map.'
          )
        );
  
        return;
      }
  
      const now = new Date().toISOString();
  
      const existingArea = editingId
        ? areas.find(
            item => getAreaId(item) === editingId
          )
        : null;
  
      const area = {
  
        id: editingId || `area_${Date.now()}`,
  
        city: city.trim(),
        state: state.trim(),
        state_code: stateCode,
        postal_code: postalCode.trim(),
        country: country.trim(),
        country_code: countryCode,
  
        latitude,
        longitude,
  
        radius_miles: radius,
  
        is_active: isActive,
  
        created_at: existingArea?.created_at || now,
  
        updated_at: now,
  
      };
  
      setAreas(previous => {
  
        if (editingId) {
  
          return previous.map(item =>
            getAreaId(item) === editingId
              ? { ...item, ...area }
              : item
          );
  
        }
  
        return [...previous, area];
  
      });
  
      setModalVisible(false);
  
      resetForm();
  
    };
  
    // =====================================================
    // ACTIVATE / DEACTIVATE
    // =====================================================
  
    const toggleArea = id => {
  
      setAreas(previous =>
        previous.map(area => {
  
          if (getAreaId(area) !== id) {
            return area;
          }
  
          return {
            ...area,
            is_active: !area.is_active,
            updated_at: new Date().toISOString(),
          };
  
        })
      );
  
    };
  
    // =====================================================
    // DELETE SERVICE AREA
    // =====================================================
  
    const deleteArea = id => {
  
      Alert.alert(
        tSafe('remove_service_area_title', 'Remove Service Area'),
        tSafe(
          'remove_service_area_message',
          'Are you sure you want to remove this service area?'
        ),
        [
          {
            text: tSafe('cancel', 'Cancel'),
            style: 'cancel',
          },
          {
            text: tSafe('remove', 'Remove'),
            style: 'destructive',
            onPress: () => {
  
              setAreas(previous =>
                previous.filter(
                  area => getAreaId(area) !== id
                )
              );
  
            },
          },
        ]
      );
  
    };
  
    // =====================================================
    // SAVE ALL SERVICE AREAS TO BACKEND
    // =====================================================
  
    const handleSaveChanges = async () => {
  
      if (saving) return;
  
      if (!currentUserId) {
        Alert.alert(
          tSafe('account_error_title', 'Account Error'),
          tSafe(
            'unable_to_identify_account',
            'Unable to identify your account. Please log in again.'
          )
        );
        return;
      }
  
      if (!areas.length) {
        Alert.alert(
          tSafe('no_service_areas_title', 'No Service Areas'),
          tSafe(
            'no_service_areas_message',
            'Please add at least one service area.'
          )
        );
        return;
      }
  
      try {
        setSaving(true);
  
        const now = new Date().toISOString();
  
        // Prepare every service area for MongoDB
        const serviceAreas = areas.map((area, index) => {
          const lat = Number(area.latitude);
          const lon = Number(area.longitude);
          const radius = Number(area.radius_miles);
  
          if (
            !Number.isFinite(lat) ||
            lat < -90 ||
            lat > 90 ||
            !Number.isFinite(lon) ||
            lon < -180 ||
            lon > 180
          ) {
            throw new Error(
              tSafe(
                'invalid_coordinates_for_area',
                'Invalid coordinates for service area {{index}}.'
              ).replace('{{index}}', String(index + 1))
            );
          }
  
          if (!RADIUS_OPTIONS.includes(radius)) {
            throw new Error(
              tSafe(
                'invalid_radius_for_area',
                'Invalid coverage radius for service area {{index}}.'
              ).replace('{{index}}', String(index + 1))
            );
          }
  
          return {
            id: String(area.id || `area_${Date.now()}_${index}`),
            city: (area.city || '').trim(),
            state: (area.state || '').trim(),
            state_code: area.state_code || '',
            postal_code: (area.postal_code || '').trim(),
            country: (area.country || '').trim(),
            country_code: area.country_code || '',
            latitude: lat,
            longitude: lon,
            radius_miles: radius,
            is_active: area.is_active !== false,
            created_at: area.created_at || now,
            updated_at: now,
          };
        });
  
        const payload = {
          userId: String(currentUserId),
          service_areas: serviceAreas,
        };
  
        console.log(
          'SAVING CLEANER SERVICE AREAS:',
          JSON.stringify(payload, null, 2)
        );
  
        // Send all service areas to FastAPI
        const response = await userService.verifyCleanerServiceArea(payload);
  
        const result = response?.data;
  
        console.log('SERVICE AREA RESPONSE STATUS:', response?.status);
        console.log(
          'SERVICE AREA RESPONSE:',
          JSON.stringify(result, null, 2)
        );
  
        if (!result || result.success !== true) {
          throw new Error(
            result?.message ||
            result?.detail ||
            tSafe(
              'service_areas_not_confirmed',
              'The server did not confirm that your service areas were saved.'
            )
          );
        }
  
        // Use the saved data returned by the backend
        const backendAreas =
          result.user?.service_areas ||
          result.service_areas ||
          serviceAreas;
  
        const savedAreas = normalizeAreas(backendAreas);
  
        setAreas(savedAreas);
  
        // Update authenticated user context
        if (typeof updateUser === 'function') {
          updateUser({
            service_areas: savedAreas,
            service_area:
              result.user?.service_area ||
              savedAreas.find(area => area.is_active) ||
              savedAreas[0] ||
              null,
            service_area_verified:
              result.user?.service_area_verified ?? true,
            service_area_verified_at:
              result.user?.service_area_verified_at || now,
          });
        }
  
        Alert.alert(
          tSafe('success_title', 'Success'),
          tSafe(
            'service_areas_saved',
            '{{count}} service area(s) saved successfully.'
          ).replace('{{count}}', String(savedAreas.length)),
          [
            {
              text: tSafe('ok', 'OK'),
              onPress: () => navigation.goBack(),
            },
          ],
          { cancelable: false }
        );
  
      } catch (error) {
        console.error('====================================');
        console.error('SERVICE AREA SAVE FAILED');
        console.error('MESSAGE:', error?.message);
        console.error('STATUS:', error?.response?.status);
        console.error(
          'BACKEND RESPONSE:',
          JSON.stringify(error?.response?.data, null, 2)
        );
        console.error('====================================');
  
        const backendMessage =
          error?.response?.data?.detail ||
          error?.response?.data?.message ||
          error?.message;
  
        Alert.alert(
          tSafe('save_failed_title', 'Save Failed'),
          backendMessage ||
            tSafe(
              'unable_to_save_service_areas',
              'Unable to save your service areas.'
            )
        );
  
      } finally {
        setSaving(false);
      }
    };
  
    // =====================================================
    // RENDER SERVICE AREA CARD
    // =====================================================
  
    const renderServiceArea = area => {
  
      const areaId = getAreaId(area);
  
      const active = area.is_active !== false;
  
      const locationName = [
        area.city,
        area.state,
        area.country,
      ]
        .filter(Boolean)
        .join(', ');
  
      return (
  
        <View
          key={areaId}
          style={styles.areaCard}
        >
  
          <View style={styles.cardHeader}>
  
            <View style={styles.areaInfo}>
  
              <Text style={styles.areaName}>
                {area.city ||
                  tSafe('unnamed_location', 'Unnamed Location')}
              </Text>
  
              <Text style={styles.areaAddress}>
                {locationName}
              </Text>
  
            </View>
  
            <View style={styles.statusContainer}>
  
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: active
                      ? theme.status.success
                      : theme.icon.muted,
                  },
                ]}
              />
  
              <Text
                style={[
                  styles.statusText,
                  {
                    color: active
                      ? theme.status.success
                      : theme.text.secondary,
                  },
                ]}
              >
                {active
                  ? tSafe('active', 'Active')
                  : tSafe('inactive', 'Inactive')}
              </Text>
  
            </View>
  
          </View>
  
          <View style={styles.radiusContainer}>
  
            <Text style={styles.radiusLabel}>
              {tSafe(
                'coverage_radius',
                'Coverage radius'
              )}
            </Text>
  
            <Text style={styles.radiusValue}>
              {tSafe(
                'radius_miles_value',
                '{{miles}} miles'
              ).replace(
                '{{miles}}',
                String(area.radius_miles || DEFAULT_RADIUS)
              )}
            </Text>
  
          </View>
  
          <View style={styles.cardDivider} />
  
          <View style={styles.cardActions}>
  
            <TouchableOpacity
              onPress={() => openEditModal(area)}
              style={styles.actionButton}
            >
              <Text style={styles.editButtonText}>
                {tSafe('edit', 'Edit')}
              </Text>
            </TouchableOpacity>
  
            <TouchableOpacity
              onPress={() => toggleArea(areaId)}
              style={styles.actionButton}
            >
              <Text style={styles.toggleButtonText}>
                {active
                  ? tSafe('deactivate', 'Deactivate')
                  : tSafe('activate', 'Activate')}
              </Text>
            </TouchableOpacity>
  
            <TouchableOpacity
              onPress={() => deleteArea(areaId)}
              style={styles.actionButton}
            >
              <Text style={styles.deleteButtonText}>
                {tSafe('remove', 'Remove')}
              </Text>
            </TouchableOpacity>
  
          </View>
  
        </View>
  
      );
  
    };
  
    // =====================================================
    // MAIN SCREEN
    // =====================================================
    const handleCloseScreen = () => {
      cancelPendingGeocoding();
    
      if (typeof onClose === 'function') {
        onClose();
      } else {
        navigation.goBack();
      }
    };
    return (
  
      <SafeAreaView style={styles.container}>
  
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
  
          {/* <View style={styles.header}>
  
            <Text style={styles.title}>
              {tSafe(
                'my_service_areas_title',
                'My Service Areas'
              )}
            </Text>
  
            <Text style={styles.subtitle}>
              {tSafe(
                'my_service_areas_subtitle',
                'Manage the locations where you are available to accept cleaning jobs.'
              )}
            </Text>
  
          </View> */}
          <View style={styles.header}>

            <View style={styles.headerTopRow}>
              <View style={styles.headerTextContainer}>
                <Text style={styles.title}>
                  {tSafe(
                    'my_service_areas_title',
                    'My Service Areas'
                  )}
                </Text>

                <Text style={styles.subtitle}>
                  {tSafe(
                    'my_service_areas_subtitle',
                    'Manage the locations where you are available to accept cleaning jobs.'
                  )}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.screenCloseButton}
                onPress={handleCloseScreen}
                activeOpacity={0.7}
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

          </View>
  
          <View style={styles.sectionHeader}>
  
            <Text style={styles.sectionTitle}>
              {tSafe(
                'your_locations',
                'Your Locations'
              )}
            </Text>
  
            <Text style={styles.areaCount}>
              {areas.length === 1
                ? tSafe('area_count_one', '{{count}} Area').replace(
                    '{{count}}',
                    String(areas.length)
                  )
                : tSafe('area_count_other', '{{count}} Areas').replace(
                    '{{count}}',
                    String(areas.length)
                  )}
            </Text>
  
          </View>
  
          {loadingAreas ? (
  
            <ActivityIndicator
              size="large"
              color={theme.brand.primary}
              style={{ marginVertical: 30 }}
            />
  
          ) : areas.length > 0 ? (
  
            areas.map(renderServiceArea)
  
          ) : (
  
            <View style={styles.emptyContainer}>
  
              <Text style={styles.emptyTitle}>
                {tSafe(
                  'no_service_areas_yet_title',
                  'No Service Areas Yet'
                )}
              </Text>
  
              <Text style={styles.emptyDescription}>
                {tSafe(
                  'no_service_areas_yet_description',
                  'Add locations where you are willing to accept cleaning jobs.'
                )}
              </Text>
  
            </View>
  
          )}
  
          <TouchableOpacity
            style={styles.addButton}
            onPress={openAddModal}
            activeOpacity={0.8}
          >
            <Text style={styles.addButtonText}>
              {tSafe(
                'add_service_area_button',
                '+ ADD SERVICE AREA'
              )}
            </Text>
          </TouchableOpacity>
  
          <TouchableOpacity
            style={[
              styles.saveButton,
              saving && styles.disabledButton,
            ]}
            onPress={handleSaveChanges}
            disabled={saving || loadingAreas}
            activeOpacity={0.8}
          >
  
            {saving ? (
  
              <ActivityIndicator
                color={theme.button.primaryText}
              />
  
            ) : (
  
              <Text style={styles.saveButtonText}>
                {tSafe(
                  'save_changes_button',
                  'SAVE CHANGES'
                )}
              </Text>
  
            )}
  
          </TouchableOpacity>
  
        </ScrollView>
  
        {/* =================================================
            ADD / EDIT MODAL
        ================================================= */}
  
        <Modal
          visible={modalVisible}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => {
            cancelPendingGeocoding();
            setModalVisible(false);
          }}
        >
  
          <SafeAreaView style={styles.modalContainer}>
  
            <KeyboardAvoidingView
              style={styles.modalContainer}
              behavior={
                Platform.OS === 'ios'
                  ? 'padding'
                  : undefined
              }
            >
  
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
  
                <View style={styles.modalHeader}>
  
                  <View>
  
                    <Text style={styles.modalTitle}>
                      {editingId
                        ? tSafe(
                            'edit_service_area_title',
                            'Edit Service Area'
                          )
                        : tSafe(
                            'add_service_area_title',
                            'Add Service Area'
                          )}
                    </Text>
  
                    <Text style={styles.modalSubtitle}>
                      {tSafe(
                        'service_area_modal_subtitle',
                        'Choose where you want to receive cleaning requests.'
                      )}
                    </Text>
  
                  </View>
  
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={() => {
                      cancelPendingGeocoding();
                      setModalVisible(false);
                    }}
                  >
                    <Text style={styles.closeButtonText}>
                      ✕
                    </Text>
                  </TouchableOpacity>
  
                </View>
  
                <Text style={styles.label}>
                  {tSafe(
                    'select_location',
                    'Select Location'
                  )}
                </Text>
  
                <Text style={styles.helperText}>
                  {tSafe(
                    'select_location_helper',
                    'Tap the map or drag the marker to select your service location. City, State and Country will be identified automatically.'
                  )}
                </Text>
  
                <View style={styles.mapContainer}>
  
                  <MapView
                    ref={mapRef}
                    style={styles.map}
                    initialRegion={{
                      latitude,
                      longitude,
                      latitudeDelta: 0.08,
                      longitudeDelta: 0.08,
                    }}
                    onPress={handleMapPress}
                  >
  
                    <Marker
                      coordinate={{
                        latitude,
                        longitude,
                      }}
                      draggable
                      pinColor={theme.brand.primary}
                      onDragEnd={handleMarkerDrag}
                    />
  
                    <Circle
                      center={{
                        latitude,
                        longitude,
                      }}
                      radius={radius * 1609.34}
                      strokeColor={theme.brand.primary}
                      fillColor={theme.surface.selected}
                      strokeWidth={2}
                    />
  
                  </MapView>
  
                </View>
  
                {geocoding && (
  
                  <View style={styles.geocodingContainer}>
  
                    <ActivityIndicator
                      size="small"
                      color={theme.brand.primary}
                    />
  
                    <Text style={styles.geocodingText}>
                      {tSafe(
                        'identifying_location',
                        'Identifying city, state and country...'
                      )}
                    </Text>
  
                  </View>
  
                )}
  
                <Text style={styles.label}>
                  {tSafe('city', 'City')}
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder={tSafe('city', 'City')}
                  placeholderTextColor={theme.input.placeholder}
                  value={city}
                  onChangeText={setCity}
                  editable={!geocoding}
                />
  
                <Text style={styles.label}>
                  {tSafe(
                    'state_province',
                    'State / Province'
                  )}
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder={tSafe(
                    'state_or_province_placeholder',
                    'State or Province'
                  )}
                  placeholderTextColor={theme.input.placeholder}
                  value={state}
                  onChangeText={setState}
                  editable={!geocoding}
                />
  
                <Text style={styles.label}>
                  {tSafe('country', 'Country')}
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder={tSafe('country', 'Country')}
                  placeholderTextColor={theme.input.placeholder}
                  value={country}
                  onChangeText={setCountry}
                  editable={!geocoding}
                />
  
                <View style={styles.coordinateContainer}>
  
                  <Text style={styles.coordinateText}>
                    {tSafe('latitude_label', 'Latitude')}: {latitude.toFixed(6)}
                  </Text>
  
                  <Text style={styles.coordinateText}>
                    {tSafe('longitude_label', 'Longitude')}: {longitude.toFixed(6)}
                  </Text>
  
                </View>
  
                <Text style={styles.label}>
                  {tSafe(
                    'coverage_radius',
                    'Coverage Radius'
                  )}
                </Text>
  
                <Text style={styles.helperText}>
                  {tSafe(
                    'coverage_radius_helper',
                    'Select how far you are willing to travel from this location.'
                  )}
                </Text>
  
                <View style={styles.radiusOptions}>
  
                  {RADIUS_OPTIONS.map(value => {
  
                    const selected = radius === value;
  
                    return (
  
                      <TouchableOpacity
                        key={value}
                        style={[
                          styles.radiusOption,
                          selected && styles.selectedRadius,
                        ]}
                        onPress={() => {
  
                          setRadius(value);
  
                          moveMapToLocation(
                            latitude,
                            longitude
                          );
  
                        }}
                        activeOpacity={0.8}
                      >
  
                        <Text
                          style={[
                            styles.radiusOptionText,
                            selected && styles.selectedRadiusText,
                          ]}
                        >
                          {value}
                        </Text>
  
                      </TouchableOpacity>
  
                    );
  
                  })}
  
                </View>
  
                <Text style={styles.milesLabel}>
                  {tSafe(
                    'selected_coverage',
                    'Selected coverage: {{miles}} miles'
                  ).replace('{{miles}}', String(radius))}
                </Text>
  
                <View style={styles.activeRow}>
  
                  <View style={styles.activeInfo}>
  
                    <Text style={styles.activeTitle}>
                      {tSafe(
                        'active_service_area',
                        'Active Service Area'
                      )}
                    </Text>
  
                    <Text style={styles.activeDescription}>
                      {tSafe(
                        'active_service_area_description',
                        'Allow cleaning requests from this location.'
                      )}
                    </Text>
  
                  </View>
  
                  <TouchableOpacity
                    style={[
                      styles.checkbox,
                      isActive && styles.checkboxSelected,
                    ]}
                    onPress={() => setIsActive(value => !value)}
                  >
                    {isActive && (
                      <Text style={styles.checkboxCheck}>
                        ✓
                      </Text>
                    )}
                  </TouchableOpacity>
  
                </View>
  
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    (geocoding || saving) && styles.disabledButton,
                  ]}
                  onPress={handleSaveArea}
                  disabled={geocoding || saving}
                  activeOpacity={0.8}
                >
                  <Text style={styles.saveButtonText}>
                    {editingId
                      ? tSafe(
                          'update_service_area_button',
                          'UPDATE SERVICE AREA'
                        )
                      : tSafe(
                          'add_service_area_button_modal',
                          'ADD SERVICE AREA'
                        )}
                  </Text>
                </TouchableOpacity>
  
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    cancelPendingGeocoding();
                    setModalVisible(false);
                  }}
                >
  
                  <Text style={styles.cancelButtonText}>
                    {tSafe('cancel', 'CANCEL')}
                  </Text>
  
                </TouchableOpacity>
  
              </ScrollView>
  
            </KeyboardAvoidingView>
  
          </SafeAreaView>
  
        </Modal>
  
      </SafeAreaView>
  
    );
  
  };
  
  export default CleanerServiceArea;
  
  // =====================================================
  // THEME-AWARE STYLES
  // =====================================================
  
  const createStyles = theme => StyleSheet.create({
  
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },
  
    content: {
      padding: 20,
      paddingBottom: 40,
    },
  
    header: {
      marginBottom: 28,
    },
  
    title: {
      fontSize: 25,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 8,
    },
  
    subtitle: {
      fontSize: 14,
      color: theme.text.secondary,
      lineHeight: 21,
    },
  
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 15,
    },
  
    sectionTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.primary,
    },
  
    areaCount: {
      fontSize: 13,
      color: theme.text.secondary,
    },
  
    areaCard: {
      backgroundColor: theme.card.background,
      borderRadius: 14,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: theme.card.border,
    },
  
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
  
    areaInfo: {
      flex: 1,
      paddingRight: 10,
    },
  
    areaName: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.primary,
    },
  
    areaAddress: {
      fontSize: 13,
      color: theme.text.secondary,
      marginTop: 5,
    },
  
    statusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
  
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
  
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },
  
    radiusContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 18,
      marginBottom: 15,
    },
  
    radiusLabel: {
      fontSize: 13,
      color: theme.text.secondary,
    },
  
    radiusValue: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.text.primary,
    },
  
    cardDivider: {
      height: 1,
      backgroundColor: theme.divider,
    },
  
    cardActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingTop: 15,
    },
  
    actionButton: {
      paddingVertical: 4,
    },
  
    editButtonText: {
      color: theme.brand.primary,
      fontWeight: '600',
      fontSize: 13,
    },
  
    toggleButtonText: {
      color: theme.status.success,
      fontWeight: '600',
      fontSize: 13,
    },
  
    deleteButtonText: {
      color: theme.status.error,
      fontWeight: '600',
      fontSize: 13,
    },
  
    emptyContainer: {
      backgroundColor: theme.surface.default,
      borderRadius: 12,
      padding: 25,
      alignItems: 'center',
      marginBottom: 15,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
  
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 8,
    },
  
    emptyDescription: {
      fontSize: 13,
      color: theme.text.secondary,
      textAlign: 'center',
      lineHeight: 20,
    },
  
    addButton: {
      borderWidth: 1,
      borderColor: theme.brand.primary,
      borderStyle: 'dashed',
      padding: 17,
      borderRadius: 12,
      alignItems: 'center',
      marginTop: 8,
      backgroundColor: theme.surface.default,
    },
  
    addButtonText: {
      color: theme.brand.primary,
      fontWeight: '700',
      fontSize: 14,
    },
  
    saveButton: {
      backgroundColor: theme.button.primaryBackground,
      padding: 17,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 22,
      minHeight: 54,
    },
  
    saveButtonText: {
      color: theme.button.primaryText,
      fontWeight: '700',
      fontSize: 14,
    },
  
    disabledButton: {
      opacity: 0.6,
    },
  
    modalContainer: {
      flex: 1,
      backgroundColor: theme.background.default,
      padding: 20,
    },
  
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 25,
    },
  
    modalTitle: {
      fontSize: 23,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 7,
    },
  
    modalSubtitle: {
      fontSize: 13,
      color: theme.text.secondary,
      lineHeight: 19,
      maxWidth: 280,
    },
  
    closeButton: {
      width: 35,
      height: 35,
      borderRadius: 18,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
    },
  
    closeButtonText: {
      color: theme.icon.default,
      fontSize: 16,
      fontWeight: '600',
    },
  
    label: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 9,
    },
  
    input: {
      backgroundColor: theme.input.background,
      borderWidth: 1,
      borderColor: theme.input.border,
      borderRadius: 10,
      padding: 14,
      marginBottom: 20,
      fontSize: 14,
      color: theme.input.text,
    },
  
    helperText: {
      color: theme.text.secondary,
      fontSize: 12,
      lineHeight: 18,
      marginBottom: 12,
    },
  
    geocodingContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 5,
      marginBottom: 15,
    },
  
    geocodingText: {
      marginLeft: 10,
      fontSize: 13,
      color: theme.text.secondary,
    },
  
    mapContainer: {
      height: 280,
      borderRadius: 12,
      overflow: 'hidden',
      marginBottom: 12,
      backgroundColor: theme.surface.default,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
  
    map: {
      flex: 1,
    },
  
    coordinateContainer: {
      backgroundColor: theme.background.sunken,
      padding: 12,
      borderRadius: 9,
      marginBottom: 22,
    },
  
    coordinateText: {
      fontSize: 11,
      color: theme.text.secondary,
      marginBottom: 4,
    },
  
    radiusOptions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 5,
      marginBottom: 12,
    },
  
    radiusOption: {
      width: 48,
      height: 45,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: theme.border.default,
      backgroundColor: theme.surface.default,
      justifyContent: 'center',
      alignItems: 'center',
    },
  
    selectedRadius: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
  
    radiusOptionText: {
      fontWeight: '600',
      color: theme.text.primary,
      fontSize: 14,
    },
  
    selectedRadiusText: {
      color: theme.text.inverse,
    },
  
    milesLabel: {
      color: theme.text.secondary,
      fontSize: 12,
      marginBottom: 22,
    },
  
    activeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 15,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.border.default,
    },
  
    activeInfo: {
      flex: 1,
      paddingRight: 15,
    },
  
    activeTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text.primary,
    },
  
    activeDescription: {
      fontSize: 12,
      color: theme.text.secondary,
      marginTop: 5,
    },
  
    checkbox: {
      width: 25,
      height: 25,
      borderWidth: 1.5,
      borderColor: theme.border.default,
      borderRadius: 5,
      alignItems: 'center',
      justifyContent: 'center',
    },
  
    checkboxSelected: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
  
    checkboxCheck: {
      color: theme.text.inverse,
      fontWeight: '700',
      fontSize: 16,
    },
  
    cancelButton: {
      padding: 16,
      alignItems: 'center',
      marginTop: 10,
      marginBottom: 20,
    },
  
    cancelButtonText: {
      color: theme.text.secondary,
      fontWeight: '700',
      fontSize: 13,
    },
    headerTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    
    headerTextContainer: {
      flex: 1,
      paddingRight: 12,
    },
    
    screenCloseButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
    },
  
  });


// import React, {
//     useState,
//     useContext,
//     useEffect,
//   } from 'react';
  
//   import {
//     View,
//     Text,
//     TextInput,
//     TouchableOpacity,
//     ScrollView,
//     ActivityIndicator,
//     Alert,
//     StyleSheet,
//     KeyboardAvoidingView,
//     Platform,
//   } from 'react-native';
  
//   import { MaterialCommunityIcons } from '@expo/vector-icons';
//   import * as Location from 'expo-location';
  
//   import { useNavigation } from '@react-navigation/native';
  
//   import { AuthContext } from '../../../context/AuthContext';
//   import userService from '../../../services/connection/userService';
  
//   import { useTheme } from '../../../theme';
//   import { AppText } from '../../../ui';
  
//   const SERVICE_RADII = [5, 10, 15, 20, 25, 30];
  
//   const CleanerServiceArea = () => {
//     const navigation = useNavigation();
  
//     const {
//       currentUserId,
//       updateUser,
//     } = useContext(AuthContext);
  
//     const { theme, isDark } = useTheme();
  
//     const styles = createStyles(theme, isDark);
  
//     const [city, setCity] = useState('');
//     const [state, setState] = useState('');
//     const [stateCode, setStateCode] = useState('');
//     const [postalCode, setPostalCode] = useState('');
//     const [country, setCountry] = useState('United States');
//     const [countryCode, setCountryCode] = useState('US');
  
//     const [latitude, setLatitude] = useState(null);
//     const [longitude, setLongitude] = useState(null);
  
//     const [radius, setRadius] = useState(15);
  
//     const [loadingLocation, setLoadingLocation] =
//       useState(false);
  
//     const [searchingLocation, setSearchingLocation] =
//       useState(false);
  
//     const [saving, setSaving] = useState(false);
  
//     const [locationConfirmed, setLocationConfirmed] =
//       useState(false);
  
//     // =========================================================
//     // Extract address information from geocoding result
//     // =========================================================
  
//     const applyAddress = address => {
//       if (!address) {
//         throw new Error(
//           'We could not identify this location. Please try another city or ZIP code.'
//         );
//       }
  
//       const resolvedCity =
//         address.city ||
//         address.district ||
//         address.subregion ||
//         address.name ||
//         '';
  
//       const resolvedState =
//         address.region || '';
  
//       const resolvedPostalCode =
//         address.postalCode || '';
  
//       const resolvedCountry =
//         address.country || '';
  
//       const resolvedCountryCode =
//         address.isoCountryCode || '';
  
//       if (!resolvedCity && !resolvedPostalCode) {
//         throw new Error(
//           'We could not identify the city or ZIP code for this location.'
//         );
//       }
  
//       setCity(resolvedCity);
//       setState(resolvedState);
//       setStateCode(resolvedCountryCode === 'US'
//         ? ''
//         : ''
//       );
  
//       setPostalCode(resolvedPostalCode);
//       setCountry(resolvedCountry);
//       setCountryCode(resolvedCountryCode);
  
//       return {
//         city: resolvedCity,
//         state: resolvedState,
//         postalCode: resolvedPostalCode,
//         country: resolvedCountry,
//         countryCode: resolvedCountryCode,
//       };
//     };
  
//     // =========================================================
//     // Get cleaner's current location
//     // =========================================================
  
//     const detectCurrentLocation = async () => {
//       try {
//         setLoadingLocation(true);
  
//         const permission =
//           await Location.requestForegroundPermissionsAsync();
  
//         if (!permission.granted) {
//           Alert.alert(
//             'Location Permission',
//             'Please allow location access to identify your service area. You can also enter your city or ZIP code manually.'
//           );
  
//           return;
//         }
  
//         const position =
//           await Location.getCurrentPositionAsync({
//             accuracy: Location.Accuracy.Balanced,
//           });
  
//         const lat =
//           position.coords.latitude;
  
//         const lng =
//           position.coords.longitude;
  
//         const addresses =
//           await Location.reverseGeocodeAsync({
//             latitude: lat,
//             longitude: lng,
//           });
  
//         if (!addresses || !addresses.length) {
//           throw new Error(
//             'Unable to identify your current city.'
//           );
//         }
  
//         const address = addresses[0];
  
//         const resolvedCity =
//           address.city ||
//           address.district ||
//           address.subregion ||
//           address.name ||
//           '';
  
//         const resolvedState =
//           address.region || '';
  
//         const resolvedPostalCode =
//           address.postalCode || '';
  
//         const resolvedCountry =
//           address.country || '';
  
//         const resolvedCountryCode =
//           address.isoCountryCode || '';
  
//         if (!resolvedCity && !resolvedPostalCode) {
//           throw new Error(
//             'Unable to identify your current city or ZIP code.'
//           );
//         }
  
//         setLatitude(lat);
//         setLongitude(lng);
  
//         setCity(resolvedCity);
//         setState(resolvedState);
//         setStateCode('');
//         setPostalCode(resolvedPostalCode);
//         setCountry(resolvedCountry);
//         setCountryCode(resolvedCountryCode);
  
//         setLocationConfirmed(false);
  
//       } catch (error) {
//         console.error(
//           'Location detection error:',
//           error
//         );
  
//         Alert.alert(
//           'Location Error',
//           error.message ||
//             'Unable to detect your location. Please enter your city or ZIP code manually.'
//         );
//       } finally {
//         setLoadingLocation(false);
//       }
//     };
  
//     // =========================================================
//     // Search for a city or ZIP code manually
//     // =========================================================
  
//     const searchLocation = async () => {
//       const searchValue = city.trim();
  
//       if (!searchValue) {
//         Alert.alert(
//           'Location Required',
//           'Please enter a city or ZIP code.'
//         );
  
//         return;
//       }
  
//       try {
//         setSearchingLocation(true);
  
//         const results =
//           await Location.geocodeAsync(searchValue);
  
//         if (!results || !results.length) {
//           Alert.alert(
//             'Location Not Found',
//             'We could not find that city or ZIP code. Please check your entry and try again.'
//           );
  
//           return;
//         }
  
//         const result = results[0];
  
//         const lat = result.latitude;
//         const lng = result.longitude;
  
//         const addresses =
//           await Location.reverseGeocodeAsync({
//             latitude: lat,
//             longitude: lng,
//           });
  
//         if (!addresses || !addresses.length) {
//           throw new Error(
//             'We could not retrieve the address details for this location.'
//           );
//         }
  
//         const address = addresses[0];
  
//         const resolvedCity =
//           address.city ||
//           address.district ||
//           address.subregion ||
//           address.name ||
//           '';
  
//         const resolvedState =
//           address.region || '';
  
//         const resolvedPostalCode =
//           address.postalCode || '';
  
//         const resolvedCountry =
//           address.country || '';
  
//         const resolvedCountryCode =
//           address.isoCountryCode || '';
  
//         if (!resolvedCity && !resolvedPostalCode) {
//           throw new Error(
//             'We could not identify the city or ZIP code.'
//           );
//         }
  
//         setLatitude(lat);
//         setLongitude(lng);
  
//         setCity(resolvedCity);
//         setState(resolvedState);
//         setStateCode('');
//         setPostalCode(resolvedPostalCode);
//         setCountry(resolvedCountry);
//         setCountryCode(resolvedCountryCode);
  
//         setLocationConfirmed(false);
  
//         Alert.alert(
//           'Location Found',
//           'Please review the location details and confirm your service area.'
//         );
  
//       } catch (error) {
//         console.error(
//           'Manual location search error:',
//           error
//         );
  
//         Alert.alert(
//           'Search Error',
//           error.message ||
//             'Unable to search for this location.'
//         );
//       } finally {
//         setSearchingLocation(false);
//       }
//     };
  
//     // =========================================================
//     // Confirm selected service area
//     // =========================================================
  
//     const confirmServiceArea = () => {
//       if (!city.trim()) {
//         Alert.alert(
//           'Location Required',
//           'Please select your service city first.'
//         );
  
//         return;
//       }
  
//       if (
//         latitude === null ||
//         longitude === null
//       ) {
//         Alert.alert(
//           'Location Not Verified',
//           'Please search for your city or ZIP code before continuing.'
//         );
  
//         return;
//       }
  
//       setLocationConfirmed(true);
//     };
  
//     // =========================================================
//     // Save service area
//     // =========================================================
  
//     const saveServiceArea = async () => {
//       if (!currentUserId) {
//         Alert.alert(
//           'Account Error',
//           'Unable to identify your account. Please log in again.'
//         );
  
//         return;
//       }
  
//       if (!locationConfirmed) {
//         Alert.alert(
//           'Confirmation Required',
//           'Please confirm your service area before saving.'
//         );
  
//         return;
//       }
  
//       if (
//         latitude === null ||
//         longitude === null
//       ) {
//         Alert.alert(
//           'Location Required',
//           'Please select a valid service location.'
//         );
  
//         return;
//       }
  
//       try {
//         setSaving(true);
  
//         const payload = {
//           userId: currentUserId,
  
//           service_area: {
//             city: city.trim(),
//             state: state.trim(),
//             state_code: stateCode,
//             postal_code: postalCode.trim(),
//             country: country.trim(),
//             country_code: countryCode,
  
//             latitude,
//             longitude,
  
//             radius_miles: radius,
//           },
//         };
        
//         const response =
//           await userService.verifyCleanerServiceArea(
//             payload
//           );
  
//         if (
//           response?.data?.status !== 'success' &&
//           response?.data?.success !== true
//         ) {
//           throw new Error(
//             response?.data?.message ||
//               'Unable to save your service area.'
//           );
//         }
  
//         // Refresh the user context with the latest backend data.
//         if (response.data.user) {
//           await updateUser(response.data.user);
//         }
  
//         Alert.alert(
//           'Service Area Verified',
//           'Your cleaning service area has been successfully saved.',
//           [
//             {
//               text: 'Continue',
//               onPress: () => {
//                 navigation.goBack();
//               },
//             },
//           ]
//         );
  
//       } catch (error) {
//         console.error(
//           'Save service area error:',
//           error?.response?.data || error
//         );
  
//         Alert.alert(
//           'Unable to Save',
//           error?.response?.data?.detail ||
//             error?.response?.data?.message ||
//             error.message ||
//             'Something went wrong while saving your service area.'
//         );
//       } finally {
//         setSaving(false);
//       }
//     };
  
//     // =========================================================
//     // Reset confirmation when location or radius changes
//     // =========================================================
  
//     useEffect(() => {
//       setLocationConfirmed(false);
//     }, [
//       radius,
//     ]);
  
//     // =========================================================
//     // UI
//     // =========================================================
  
//     return (
//       <KeyboardAvoidingView
//         style={styles.container}
//         behavior={
//           Platform.OS === 'ios'
//             ? 'padding'
//             : undefined
//         }
//       >
//         <ScrollView
//           contentContainerStyle={styles.scrollContent}
//           keyboardShouldPersistTaps="handled"
//           showsVerticalScrollIndicator={false}
//         >
  
//           {/* Header */}
  
//           <View style={styles.header}>
//             <TouchableOpacity
//               onPress={() => navigation.goBack()}
//               style={styles.backButton}
//             >
//               <MaterialCommunityIcons
//                 name="arrow-left"
//                 size={24}
//                 color={theme.text.primary}
//               />
//             </TouchableOpacity>
  
//             <AppText
//               variant="title"
//               style={styles.title}
//             >
//               Verify Your Service Area
//             </AppText>
  
//             <AppText
//               variant="body"
//               style={styles.subtitle}
//             >
//               Tell us where you provide cleaning services so we can connect you with nearby hosts.
//             </AppText>
//           </View>
  
//           {/* Location information */}
  
//           <View style={styles.infoCard}>
//             <MaterialCommunityIcons
//               name="map-marker-radius"
//               size={32}
//               color={theme.brand.primary}
//             />
  
//             <View style={styles.infoTextContainer}>
//               <AppText
//                 variant="body"
//                 style={styles.infoTitle}
//               >
//                 Your service area, your choice
//               </AppText>
  
//               <AppText
//                 variant="caption"
//                 style={styles.infoDescription}
//               >
//                 You do not need to provide your home address. Simply choose a city or ZIP code and how far you are willing to travel for cleaning jobs.
//               </AppText>
//             </View>
//           </View>
  
//           {/* GPS detection */}
  
//           <TouchableOpacity
//             style={styles.locationButton}
//             onPress={detectCurrentLocation}
//             disabled={loadingLocation}
//             activeOpacity={0.8}
//           >
//             {loadingLocation ? (
//               <ActivityIndicator
//                 color="#FFFFFF"
//               />
//             ) : (
//               <MaterialCommunityIcons
//                 name="crosshairs-gps"
//                 size={21}
//                 color="#FFFFFF"
//               />
//             )}
  
//             <Text style={styles.locationButtonText}>
//               {loadingLocation
//                 ? 'Detecting Location...'
//                 : 'Use My Current Location'}
//             </Text>
//           </TouchableOpacity>
  
//           {/* Manual city / ZIP search */}
  
//           <View style={styles.section}>
//             <AppText
//               variant="body"
//               style={styles.sectionTitle}
//             >
//               Service Location
//             </AppText>
  
//             <TextInput
//               style={styles.input}
//               placeholder="Enter city or ZIP code"
//               placeholderTextColor={theme.text.muted}
//               value={city}
//               onChangeText={value => {
//                 setCity(value);
//                 setLocationConfirmed(false);
//                 setLatitude(null);
//                 setLongitude(null);
//               }}
//               editable={!saving}
//             />
  
//             <TouchableOpacity
//               style={styles.searchButton}
//               onPress={searchLocation}
//               disabled={
//                 searchingLocation ||
//                 saving
//               }
//             >
//               {searchingLocation ? (
//                 <ActivityIndicator
//                   color="#FFFFFF"
//                 />
//               ) : (
//                 <Text style={styles.searchButtonText}>
//                   Search Location
//                 </Text>
//               )}
//             </TouchableOpacity>
//           </View>
  
//           {/* Selected location */}
  
//           {latitude !== null && longitude !== null && (
//             <View style={styles.locationCard}>
//               <View style={styles.locationCardHeader}>
//                 <MaterialCommunityIcons
//                   name="map-marker-check"
//                   size={24}
//                   color={theme.status.success}
//                 />
  
//                 <AppText
//                   variant="body"
//                   style={styles.locationCardTitle}
//                 >
//                   Selected Location
//                 </AppText>
//               </View>
  
//               <AppText
//                 variant="body"
//                 style={styles.locationValue}
//               >
//                 {city}
//                 {state ? `, ${state}` : ''}
//               </AppText>
  
//               {!!postalCode && (
//                 <AppText
//                   variant="caption"
//                   style={styles.locationDetails}
//                 >
//                   ZIP Code: {postalCode}
//                 </AppText>
//               )}
  
//               {!!country && (
//                 <AppText
//                   variant="caption"
//                   style={styles.locationDetails}
//                 >
//                   {country}
//                 </AppText>
//               )}
//             </View>
//           )}
  
//           {/* Radius selection */}
  
//           <View style={styles.section}>
//             <AppText
//               variant="body"
//               style={styles.sectionTitle}
//             >
//               How Far Are You Willing to Travel?
//             </AppText>
  
//             <AppText
//               variant="caption"
//               style={styles.radiusDescription}
//             >
//               Select the maximum distance you are comfortable traveling for a cleaning job.
//             </AppText>
  
//             <View style={styles.radiusContainer}>
//               {SERVICE_RADII.map(item => {
//                 const selected =
//                   radius === item;
  
//                 return (
//                   <TouchableOpacity
//                     key={item}
//                     style={[
//                       styles.radiusOption,
//                       selected &&
//                         styles.radiusOptionSelected,
//                     ]}
//                     onPress={() => {
//                       setRadius(item);
//                       setLocationConfirmed(false);
//                     }}
//                     disabled={saving}
//                   >
//                     <AppText
//                       variant="body"
//                       style={[
//                         styles.radiusText,
//                         selected &&
//                           styles.radiusTextSelected,
//                       ]}
//                     >
//                       {item}
//                     </AppText>
  
//                     <AppText
//                       variant="caption"
//                       style={[
//                         styles.radiusMiles,
//                         selected &&
//                           styles.radiusTextSelected,
//                       ]}
//                     >
//                       miles
//                     </AppText>
//                   </TouchableOpacity>
//                 );
//               })}
//             </View>
//           </View>
  
//           {/* Confirmation */}
  
//           {latitude !== null &&
//             longitude !== null && (
//               <TouchableOpacity
//                 style={[
//                   styles.confirmButton,
//                   locationConfirmed &&
//                     styles.confirmedButton,
//                 ]}
//                 onPress={confirmServiceArea}
//                 disabled={saving}
//               >
//                 <MaterialCommunityIcons
//                   name={
//                     locationConfirmed
//                       ? 'check-circle'
//                       : 'check-circle-outline'
//                   }
//                   size={22}
//                   color="#FFFFFF"
//                 />
  
//                 <Text style={styles.confirmButtonText}>
//                   {locationConfirmed
//                     ? 'Service Area Confirmed'
//                     : 'Confirm My Service Area'}
//                 </Text>
//               </TouchableOpacity>
//             )}
  
//           {/* Save */}
  
//           <TouchableOpacity
//             style={[
//               styles.saveButton,
//               (!locationConfirmed || saving) &&
//                 styles.disabledButton,
//             ]}
//             onPress={saveServiceArea}
//             disabled={
//               !locationConfirmed ||
//               saving
//             }
//             activeOpacity={0.8}
//           >
//             {saving ? (
//               <ActivityIndicator
//                 color="#FFFFFF"
//               />
//             ) : (
//               <Text style={styles.saveButtonText}>
//                 Save & Continue
//               </Text>
//             )}
//           </TouchableOpacity>
  
//           <AppText
//             variant="caption"
//             style={styles.footerText}
//           >
//             You can update your service area later from your profile settings.
//           </AppText>
  
//         </ScrollView>
//       </KeyboardAvoidingView>
//     );
//   };
  
//   export default CleanerServiceArea;
  
//   // =============================================================
//   // STYLES
//   // =============================================================
  
//   const createStyles = (theme, isDark) =>
//     StyleSheet.create({
  
//       container: {
//         flex: 1,
//         backgroundColor: theme.background.default,
//       },
  
//       scrollContent: {
//         paddingHorizontal: 20,
//         paddingBottom: 40,
//       },
  
//       header: {
//         paddingTop: 25,
//         paddingBottom: 22,
//       },
  
//       backButton: {
//         marginBottom: 20,
//         width: 42,
//         height: 42,
//         borderRadius: 21,
//         justifyContent: 'center',
//         alignItems: 'center',
//         backgroundColor: theme.surface.selected,
//       },
  
//       title: {
//         fontSize: 24,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 10,
//       },
  
//       subtitle: {
//         fontSize: 14,
//         lineHeight: 22,
//         color: theme.text.secondary,
//       },
  
//       infoCard: {
//         flexDirection: 'row',
//         alignItems: 'flex-start',
//         padding: 16,
//         borderRadius: 14,
//         backgroundColor: theme.surface.selected,
//         marginBottom: 20,
//       },
  
//       infoTextContainer: {
//         flex: 1,
//         marginLeft: 12,
//       },
  
//       infoTitle: {
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 5,
//       },
  
//       infoDescription: {
//         color: theme.text.secondary,
//         lineHeight: 19,
//       },
  
//       locationButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         padding: 15,
//         borderRadius: 12,
//         backgroundColor: theme.brand.primary,
//         marginBottom: 25,
//       },
  
//       locationButtonText: {
//         color: '#FFFFFF',
//         fontSize: 15,
//         fontWeight: '700',
//         marginLeft: 9,
//       },
  
//       section: {
//         marginBottom: 24,
//       },
  
//       sectionTitle: {
//         fontSize: 16,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 10,
//       },
  
//       input: {
//         height: 52,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//         borderRadius: 10,
//         paddingHorizontal: 14,
//         fontSize: 15,
//         color: theme.text.primary,
//         backgroundColor: theme.surface.elevated,
//       },
  
//       searchButton: {
//         marginTop: 10,
//         height: 48,
//         justifyContent: 'center',
//         alignItems: 'center',
//         backgroundColor: theme.surface.selected,
//         borderRadius: 10,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//       },
  
//       searchButtonText: {
//         color: theme.brand.primary,
//         fontWeight: '700',
//         fontSize: 14,
//       },
  
//       locationCard: {
//         padding: 16,
//         borderRadius: 12,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//         backgroundColor: theme.surface.elevated,
//         marginBottom: 25,
//       },
  
//       locationCardHeader: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         marginBottom: 10,
//       },
  
//       locationCardTitle: {
//         marginLeft: 9,
//         fontWeight: '700',
//         color: theme.text.primary,
//       },
  
//       locationValue: {
//         fontWeight: '700',
//         color: theme.text.primary,
//         fontSize: 16,
//       },
  
//       locationDetails: {
//         color: theme.text.secondary,
//         marginTop: 5,
//       },
  
//       radiusDescription: {
//         color: theme.text.secondary,
//         lineHeight: 20,
//         marginBottom: 15,
//       },
  
//       radiusContainer: {
//         flexDirection: 'row',
//         flexWrap: 'wrap',
//         justifyContent: 'space-between',
//       },
  
//       radiusOption: {
//         width: '31%',
//         paddingVertical: 14,
//         alignItems: 'center',
//         justifyContent: 'center',
//         borderRadius: 10,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//         backgroundColor: theme.surface.elevated,
//         marginBottom: 12,
//       },
  
//       radiusOptionSelected: {
//         backgroundColor: theme.brand.primary,
//         borderColor: theme.brand.primary,
//       },
  
//       radiusText: {
//         fontSize: 18,
//         fontWeight: '700',
//         color: theme.text.primary,
//       },
  
//       radiusMiles: {
//         fontSize: 11,
//         color: theme.text.secondary,
//       },
  
//       radiusTextSelected: {
//         color: '#FFFFFF',
//       },
  
//       confirmButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         backgroundColor: theme.status.success,
//         borderRadius: 12,
//         padding: 15,
//         marginBottom: 15,
//       },
  
//       confirmedButton: {
//         backgroundColor: theme.status.success,
//       },
  
//       confirmButtonText: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '700',
//         marginLeft: 8,
//       },
  
//       saveButton: {
//         height: 54,
//         borderRadius: 12,
//         alignItems: 'center',
//         justifyContent: 'center',
//         backgroundColor: theme.brand.primary,
//         marginTop: 5,
//       },
  
//       disabledButton: {
//         opacity: 0.4,
//       },
  
//       saveButtonText: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '700',
//       },
  
//       footerText: {
//         textAlign: 'center',
//         marginTop: 18,
//         color: theme.text.secondary,
//         lineHeight: 19,
//       },
  
//     });