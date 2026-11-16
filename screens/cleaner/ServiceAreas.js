import React, {
    useState,
    useEffect,
    useMemo,
    useRef,
  } from 'react';
  
  import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    Modal,
    Alert,
    Switch,
    SafeAreaView,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
  } from 'react-native';
  
  import MapView, {
    Marker,
    Circle,
  } from 'react-native-maps';
  
  import * as Location from 'expo-location';
  
  import { useTheme } from '../../theme';
  
  // ==================================================
  // CONSTANTS
  // ==================================================
  
  const RADIUS_OPTIONS = [5, 10, 15, 20, 30];
  
  const DEFAULT_REGION = {
    latitude: 40.7282,
    longitude: -74.0776,
    latitudeDelta: 0.12,
    longitudeDelta: 0.12,
  };
  
  const DEFAULT_RADIUS = 10;
  
  const EMPTY_AREAS = [];
  
  // ==================================================
  // HELPERS
  // ==================================================
  
  const getAreaId = (area) => {
    return area.id || area._id;
  };
  
  
  const normalizeAreas = (input) => {
    if (!Array.isArray(input)) {
      return [];
    }
  
    return input.map((area, index) => ({
      ...area,
  
      id: area.id || area._id || `area_${index}_${Date.now()}`,
  
      city: area.city || '',
  
      state: area.state || '',
  
      country: area.country || '',
  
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
  
  
  // ==================================================
  // COMPONENT
  // ==================================================
  
  const ServiceAreas = ({
    initialAreas = EMPTY_AREAS,
    onSave,
  }) => {
  
    const { theme } = useTheme();
  
    const styles = useMemo(
      () => createStyles(theme),
      [theme]
    );
  
    const mapRef = useRef(null);
  
    const geocodeRequestRef = useRef(0);
  
    // --------------------------------------------------
    // SERVICE AREA STATE
    // --------------------------------------------------
  
    const [areas, setAreas] = useState(
      () => normalizeAreas(initialAreas)
    );
  
    const [modalVisible, setModalVisible] = useState(false);
  
    const [editingId, setEditingId] = useState(null);
  
    // --------------------------------------------------
    // FORM STATE
    // --------------------------------------------------
  
    const [city, setCity] = useState('');
  
    const [state, setState] = useState('');
  
    const [country, setCountry] = useState('');
  
    const [latitude, setLatitude] = useState(
      DEFAULT_REGION.latitude
    );
  
    const [longitude, setLongitude] = useState(
      DEFAULT_REGION.longitude
    );
  
    const [radius, setRadius] = useState(DEFAULT_RADIUS);
  
    const [isActive, setIsActive] = useState(true);
  
    const [saving, setSaving] = useState(false);
  
    const [geocoding, setGeocoding] = useState(false);
  
  
    // ==================================================
    // INITIAL DATA SYNCHRONIZATION
    // ==================================================
  
    const initialAreasSignature = JSON.stringify(
      normalizeAreas(initialAreas)
    );
  
    const lastInitialSignatureRef = useRef(
      initialAreasSignature
    );
  
    useEffect(() => {
  
      if (
        lastInitialSignatureRef.current ===
        initialAreasSignature
      ) {
        return;
      }
  
      lastInitialSignatureRef.current =
        initialAreasSignature;
  
      try {
  
        setAreas(
          JSON.parse(initialAreasSignature)
        );
  
      } catch (error) {
  
        console.error(
          'Unable to synchronize service areas:',
          error
        );
  
      }
  
    }, [initialAreasSignature]);
  
  
    // ==================================================
    // REVERSE GEOCODING
    // ==================================================
  
    const updatePlaceFromCoordinates = async (latitude, longitude) => {
        try {
          if (
            !Number.isFinite(Number(latitude)) ||
            !Number.isFinite(Number(longitude))
          ) {
            throw new Error('Invalid latitude or longitude');
          }
      
          // Android requires foreground location permission
          if (Platform.OS === 'android') {
            let permission = await Location.getForegroundPermissionsAsync();
      
            if (!permission.granted) {
              permission = await Location.requestForegroundPermissionsAsync();
            }
      
            if (!permission.granted) {
              throw new Error(
                'Location permission is required for reverse geocoding on Android.'
              );
            }
          }
      
          setGeocoding(true);
      
          const result = await Location.reverseGeocodeAsync({
            latitude: Number(latitude),
            longitude: Number(longitude),
          });
      
          if (result && result.length > 0) {
            const address = result[0];
      
            setCity(address.city || address.district || '');
            setState(address.region || address.subregion || '');
            setCountry(address.country || '');
          } else {
            console.log('No address found for these coordinates.');
          }
      
        } catch (error) {
          console.error('Reverse geocoding error:', {
            message: error?.message,
            code: error?.code,
            stack: error?.stack,
          });
        } finally {
          setGeocoding(false);
        }
      };
  
  
    // ==================================================
    // CANCEL PENDING GEOCODING
    // ==================================================
  
    const cancelPendingGeocoding = () => {
  
      geocodeRequestRef.current += 1;
  
      setGeocoding(false);
  
    };
  
  
    // ==================================================
    // RESET FORM
    // ==================================================
  
    const resetForm = () => {
  
      cancelPendingGeocoding();
  
      setEditingId(null);
  
      setCity('');
  
      setState('');
  
      setCountry('');
  
      setLatitude(DEFAULT_REGION.latitude);
  
      setLongitude(DEFAULT_REGION.longitude);
  
      setRadius(DEFAULT_RADIUS);
  
      setIsActive(true);
  
    };
  
  
    // ==================================================
    // OPEN ADD MODAL
    // ==================================================
  
    const openAddModal = () => {
  
      resetForm();
  
      setModalVisible(true);
  
    };
  
  
    // ==================================================
    // OPEN EDIT MODAL
    // ==================================================
  
    const openEditModal = (area) => {
  
      cancelPendingGeocoding();
  
      setEditingId(getAreaId(area));
  
      setCity(area.city || '');
  
      setState(area.state || '');
  
      setCountry(area.country || '');
  
      setLatitude(
        Number.isFinite(Number(area.latitude))
          ? Number(area.latitude)
          : DEFAULT_REGION.latitude
      );
  
      setLongitude(
        Number.isFinite(Number(area.longitude))
          ? Number(area.longitude)
          : DEFAULT_REGION.longitude
      );
  
      setRadius(
        RADIUS_OPTIONS.includes(
          Number(area.radius_miles)
        )
          ? Number(area.radius_miles)
          : DEFAULT_RADIUS
      );
  
      setIsActive(area.is_active !== false);
  
      setModalVisible(true);
  
    };
  
  
    // ==================================================
    // MAP LOCATION SELECTION
    // ==================================================
  
    const handleMapPress = async (event) => {
  
      const coordinate =
        event.nativeEvent.coordinate;
  
      const lat = coordinate.latitude;
  
      const lon = coordinate.longitude;
  
      // Update coordinates immediately.
      setLatitude(lat);
  
      setLongitude(lon);
  
      // Automatically identify the location.
      await updatePlaceFromCoordinates(
        lat,
        lon
      );
  
    };
  
  
    // ==================================================
    // MARKER DRAG
    // ==================================================
  
    const handleMarkerDrag = async (event) => {
  
      const coordinate =
        event.nativeEvent.coordinate;
  
      const lat = coordinate.latitude;
  
      const lon = coordinate.longitude;
  
      setLatitude(lat);
  
      setLongitude(lon);
  
      await updatePlaceFromCoordinates(
        lat,
        lon
      );
  
    };
  
  
    // ==================================================
    // MOVE MAP
    // ==================================================
  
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
  
  
    // ==================================================
    // VALIDATE COORDINATES
    // ==================================================
  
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
  
  
    // ==================================================
    // ADD / UPDATE SERVICE AREA
    // ==================================================
  
    const handleSaveArea = () => {
  
      if (geocoding) {
  
        Alert.alert(
          'Please Wait',
          'We are still identifying the selected location.'
        );
  
        return;
  
      }
  
      if (!city.trim()) {
  
        Alert.alert(
          'Missing City',
          'Please select a location on the map or enter the city.'
        );
  
        return;
  
      }
  
      if (!state.trim()) {
  
        Alert.alert(
          'Missing State',
          'Please enter the state or province.'
        );
  
        return;
  
      }
  
      if (!country.trim()) {
  
        Alert.alert(
          'Missing Country',
          'Please enter the country.'
        );
  
        return;
  
      }
  
      if (!isValidCoordinates()) {
  
        Alert.alert(
          'Invalid Location',
          'Please select a valid location on the map.'
        );
  
        return;
  
      }
  
      const now = new Date().toISOString();
  
      const existingArea = editingId
        ? areas.find(
            (item) => getAreaId(item) === editingId
          )
        : null;
  
      const area = {
  
        id: editingId || `area_${Date.now()}`,
  
        city: city.trim(),
  
        state: state.trim(),
  
        country: country.trim(),
  
        latitude,
  
        longitude,
  
        radius_miles: radius,
  
        is_active: isActive,
  
        created_at:
          existingArea?.created_at || now,
  
        updated_at: now,
  
      };
  
  
      setAreas((previous) => {
  
        if (editingId) {
  
          return previous.map((item) => {
  
            return getAreaId(item) === editingId
              ? {
                  ...item,
                  ...area,
                }
              : item;
  
          });
  
        }
  
        return [
          ...previous,
          area,
        ];
  
      });
  
  
      setModalVisible(false);
  
      resetForm();
  
    };
  
  
    // ==================================================
    // ACTIVATE / DEACTIVATE SERVICE AREA
    // ==================================================
  
    const toggleArea = (id) => {
  
      setAreas((previous) => {
  
        return previous.map((area) => {
  
          if (getAreaId(area) !== id) {
            return area;
          }
  
          return {
            ...area,
  
            is_active: !area.is_active,
  
            updated_at: new Date().toISOString(),
  
          };
  
        });
  
      });
  
    };
  
  
    // ==================================================
    // DELETE SERVICE AREA
    // ==================================================
  
    const deleteArea = (id) => {
  
      Alert.alert(
        'Remove Service Area',
  
        'Are you sure you want to remove this service area?',
  
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
  
          {
            text: 'Remove',
            style: 'destructive',
  
            onPress: () => {
  
              setAreas((previous) => {
  
                return previous.filter(
                  (area) => getAreaId(area) !== id
                );
  
              });
  
            },
          },
  
        ]
  
      );
  
    };
  
  
    // ==================================================
    // SAVE ALL SERVICE AREAS
    // ==================================================
  
    const handleSaveChanges = async () => {
  
      if (areas.length === 0) {
  
        Alert.alert(
          'No Service Areas',
          'Please add at least one service area.'
        );
  
        return;
  
      }
  
      try {
  
        setSaving(true);
  
        if (onSave) {
  
          await onSave(areas);
  
        } else {
  
          console.warn(
            'ServiceAreas: onSave callback has not been connected.'
          );
  
        }
  
        Alert.alert(
          'Success',
          'Your service areas have been saved.'
        );
  
      } catch (error) {
  
        console.error(
          'Service area save error:',
          error
        );
  
        Alert.alert(
          'Error',
          'Unable to save your service areas. Please try again.'
        );
  
      } finally {
  
        setSaving(false);
  
      }
  
    };
  
  
    // ==================================================
    // RENDER SERVICE AREA CARD
    // ==================================================
  
    const renderServiceArea = (area) => {
  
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
  
          {/* CARD HEADER */}
  
          <View style={styles.cardHeader}>
  
            <View style={styles.areaInfo}>
  
              <Text style={styles.areaName}>
                {area.city || 'Unnamed Location'}
              </Text>
  
              <Text style={styles.areaAddress}>
                {locationName || 'Location details unavailable'}
              </Text>
  
            </View>
  
  
            {/* ACTIVE STATUS */}
  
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
                {active ? 'Active' : 'Inactive'}
              </Text>
  
            </View>
  
          </View>
  
  
          {/* COVERAGE RADIUS */}
  
          <View style={styles.radiusContainer}>
  
            <Text style={styles.radiusLabel}>
              Coverage radius
            </Text>
  
            <Text style={styles.radiusValue}>
              {area.radius_miles || DEFAULT_RADIUS} miles
            </Text>
  
          </View>
  
  
          {/* CARD DIVIDER */}
  
          <View style={styles.cardDivider} />
  
  
          {/* CARD ACTIONS */}
  
          <View style={styles.cardActions}>
  
            <TouchableOpacity
              onPress={() => openEditModal(area)}
              style={styles.actionButton}
            >
  
              <Text style={styles.editButtonText}>
                Edit
              </Text>
  
            </TouchableOpacity>
  
  
            <TouchableOpacity
              onPress={() => toggleArea(areaId)}
              style={styles.actionButton}
            >
  
              <Text style={styles.toggleButtonText}>
                {active ? 'Deactivate' : 'Activate'}
              </Text>
  
            </TouchableOpacity>
  
  
            <TouchableOpacity
              onPress={() => deleteArea(areaId)}
              style={styles.actionButton}
            >
  
              <Text style={styles.deleteButtonText}>
                Remove
              </Text>
  
            </TouchableOpacity>
  
          </View>
  
        </View>
  
      );
  
    };
  
  
    // ==================================================
    // MAIN SCREEN
    // ==================================================
  
    return (
  
      <SafeAreaView style={styles.container}>
  
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
  
          {/* HEADER */}
  
          <View style={styles.header}>
  
            <Text style={styles.title}>
              My Service Areas
            </Text>
  
            <Text style={styles.subtitle}>
              Manage the locations where you are available
              to accept cleaning jobs.
            </Text>
  
          </View>
  
  
          {/* SERVICE AREA LIST */}
  
          <View style={styles.sectionHeader}>
  
            <Text style={styles.sectionTitle}>
              Your Locations
            </Text>
  
            <Text style={styles.areaCount}>
              {areas.length} {areas.length === 1 ? 'Area' : 'Areas'}
            </Text>
  
          </View>
  
  
          {areas.length > 0 ? (
  
            areas.map(renderServiceArea)
  
          ) : (
  
            <View style={styles.emptyContainer}>
  
              <Text style={styles.emptyTitle}>
                No Service Areas Yet
              </Text>
  
              <Text style={styles.emptyDescription}>
                Add locations where you are willing to
                accept cleaning jobs.
              </Text>
  
            </View>
  
          )}
  
  
          {/* ADD SERVICE AREA */}
  
          <TouchableOpacity
            style={styles.addButton}
            onPress={openAddModal}
            activeOpacity={0.8}
          >
  
            <Text style={styles.addButtonText}>
              + ADD SERVICE AREA
            </Text>
  
          </TouchableOpacity>
  
  
          {/* SAVE CHANGES */}
  
          <TouchableOpacity
            style={[
              styles.saveButton,
              saving && styles.disabledButton,
            ]}
            onPress={handleSaveChanges}
            disabled={saving}
            activeOpacity={0.8}
          >
  
            {saving ? (
  
              <ActivityIndicator
                color={theme.button.primaryText}
              />
  
            ) : (
  
              <Text style={styles.saveButtonText}>
                SAVE CHANGES
              </Text>
  
            )}
  
          </TouchableOpacity>
  
        </ScrollView>
  
  
        {/* ==================================================
            ADD / EDIT MODAL
        ================================================== */}
  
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
  
                {/* MODAL HEADER */}
  
                <View style={styles.modalHeader}>
  
                  <View>
  
                    <Text style={styles.modalTitle}>
                      {editingId
                        ? 'Edit Service Area'
                        : 'Add Service Area'}
                    </Text>
  
                    <Text style={styles.modalSubtitle}>
                      Choose where you want to receive cleaning requests.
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
  
  
                {/* LOCATION INSTRUCTIONS */}
  
                <Text style={styles.label}>
                  Select Location
                </Text>
  
                <Text style={styles.helperText}>
                  Tap the map or drag the marker to select your service location.
                  City, State and Country will be identified automatically.
                </Text>
  
  
                {/* MAP */}
  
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
  
  
                {/* GEOCODING STATUS */}
  
                {geocoding && (
  
                  <View style={styles.geocodingContainer}>
  
                    <ActivityIndicator
                      size="small"
                      color={theme.brand.primary}
                    />
  
                    <Text style={styles.geocodingText}>
                      Identifying city, state and country...
                    </Text>
  
                  </View>
  
                )}
  
  
                {/* CITY */}
  
                <Text style={styles.label}>
                  City
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder="City"
                  placeholderTextColor={theme.input.placeholder}
                  value={city}
                  onChangeText={setCity}
                  editable={!geocoding}
                />
  
  
                {/* STATE */}
  
                <Text style={styles.label}>
                  State / Province
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder="State or Province"
                  placeholderTextColor={theme.input.placeholder}
                  value={state}
                  onChangeText={setState}
                  editable={!geocoding}
                />
  
  
                {/* COUNTRY */}
  
                <Text style={styles.label}>
                  Country
                </Text>
  
                <TextInput
                  style={styles.input}
                  placeholder="Country"
                  placeholderTextColor={theme.input.placeholder}
                  value={country}
                  onChangeText={setCountry}
                  editable={!geocoding}
                />
  
  
                {/* COORDINATES */}
  
                <View style={styles.coordinateContainer}>
  
                  <Text style={styles.coordinateText}>
                    Latitude: {latitude.toFixed(6)}
                  </Text>
  
                  <Text style={styles.coordinateText}>
                    Longitude: {longitude.toFixed(6)}
                  </Text>
  
                </View>
  
  
                {/* COVERAGE RADIUS */}
  
                <Text style={styles.label}>
                  Coverage Radius
                </Text>
  
                <Text style={styles.helperText}>
                  Select how far you are willing to travel
                  from this location.
                </Text>
  
  
                <View style={styles.radiusOptions}>
  
                  {RADIUS_OPTIONS.map((value) => {
  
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
                  Selected coverage: {radius} miles
                </Text>
  
  
                {/* ACTIVE STATUS */}
  
                <View style={styles.activeRow}>
  
                  <View style={styles.activeInfo}>
  
                    <Text style={styles.activeTitle}>
                      Active Service Area
                    </Text>
  
                    <Text style={styles.activeDescription}>
                      Allow cleaning requests from this location.
                    </Text>
  
                  </View>
  
  
                  <Switch
                    value={isActive}
                    onValueChange={setIsActive}
                    trackColor={{
                      true: theme.brand.primary,
                      false: theme.border.default,
                    }}
                    thumbColor={theme.surface.default}
                  />
  
                </View>
  
  
                {/* SAVE AREA */}
  
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    geocoding && styles.disabledButton,
                  ]}
                  onPress={handleSaveArea}
                  disabled={geocoding}
                  activeOpacity={0.8}
                >
  
                  <Text style={styles.saveButtonText}>
                    {editingId
                      ? 'UPDATE SERVICE AREA'
                      : 'ADD SERVICE AREA'}
                  </Text>
  
                </TouchableOpacity>
  
  
                {/* CANCEL */}
  
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    cancelPendingGeocoding();
                    setModalVisible(false);
                  }}
                >
  
                  <Text style={styles.cancelButtonText}>
                    CANCEL
                  </Text>
  
                </TouchableOpacity>
  
              </ScrollView>
  
            </KeyboardAvoidingView>
  
          </SafeAreaView>
  
        </Modal>
  
      </SafeAreaView>
  
    );
  
  };
  
  
  export default ServiceAreas;
  
  
  // ==================================================
  // THEME-AWARE STYLES
  // ==================================================
  
  const createStyles = (theme) => StyleSheet.create({
  
    // MAIN SCREEN
  
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },
  
    content: {
      padding: 20,
      paddingBottom: 40,
    },
  
  
    // HEADER
  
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
  
  
    // SECTION HEADER
  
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
  
  
    // AREA CARD
  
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
  
  
    // RADIUS
  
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
  
  
    // CARD ACTIONS
  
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
  
  
    // EMPTY STATE
  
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
  
  
    // ADD BUTTON
  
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
  
  
    // SAVE BUTTON
  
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
  
  
    // MODAL
  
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
  
  
    // FORM
  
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
  
  
    // GEOCODING STATUS
  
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
  
  
    // MAP
  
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
  
  
    // RADIUS SELECTOR
  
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
  
  
    // ACTIVE STATUS
  
    activeRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.divider,
    },
  
    activeInfo: {
      flex: 1,
      paddingRight: 12,
    },
  
    activeTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 5,
    },
  
    activeDescription: {
      fontSize: 12,
      color: theme.text.secondary,
      lineHeight: 18,
    },
  
  
    // CANCEL BUTTON
  
    cancelButton: {
      alignItems: 'center',
      padding: 16,
      marginBottom: 25,
    },
  
    cancelButtonText: {
      color: theme.text.secondary,
      fontWeight: '700',
      fontSize: 13,
    },
  
  });


// import React, {
//     useState,
//     useEffect,
//     useMemo,
//     useRef,
//   } from 'react';
  
//   import {
//     View,
//     Text,
//     StyleSheet,
//     ScrollView,
//     TouchableOpacity,
//     TextInput,
//     Modal,
//     Alert,
//     Switch,
//     SafeAreaView,
//     ActivityIndicator,
//     KeyboardAvoidingView,
//     Platform,
//   } from 'react-native';
  
//   import MapView, {
//     Marker,
//     Circle,
//   } from 'react-native-maps';
  
//   import { useTheme } from '../../theme';
  
//   const EMPTY_AREAS = [];
  
//   const RADIUS_OPTIONS = [5, 10, 15, 20, 30];
  
//   const DEFAULT_REGION = {
//     latitude: 40.7282,
//     longitude: -74.0776,
//     latitudeDelta: 0.12,
//     longitudeDelta: 0.12,
//   };
  
//   // --------------------------------------------------
//   // NORMALIZE SERVICE AREAS
//   // --------------------------------------------------
  
//   const normalizeAreas = (items) => {
//     if (!Array.isArray(items)) return [];
  
//     return items.map((area, index) => ({
//       id: area.id || area._id || `area_${index}`,
//       ...(area._id ? { _id: area._id } : {}),
  
//       // Support older records that used name.
//       city: area.city || area.name || '',
//       state: area.state || '',
//       country: area.country || '',
  
//       latitude: Number.isFinite(Number(area.latitude))
//         ? Number(area.latitude)
//         : DEFAULT_REGION.latitude,
  
//       longitude: Number.isFinite(Number(area.longitude))
//         ? Number(area.longitude)
//         : DEFAULT_REGION.longitude,
  
//       radius_miles: RADIUS_OPTIONS.includes(
//         Number(area.radius_miles)
//       )
//         ? Number(area.radius_miles)
//         : 10,
  
//       is_active: area.is_active !== false,
  
//       ...(area.created_at
//         ? { created_at: area.created_at }
//         : {}),
  
//       ...(area.updated_at
//         ? { updated_at: area.updated_at }
//         : {}),
//     }));
//   };
  
//   const getAreaId = (area) => area.id || area._id;
  
//   // --------------------------------------------------
//   // COMPONENT
//   // --------------------------------------------------
  
//   const ServiceAreas = ({
//     initialAreas = EMPTY_AREAS,
//     onSave,
//   }) => {
//     const { theme } = useTheme();
  
//     const styles = useMemo(
//       () => createStyles(theme),
//       [theme]
//     );
  
//     const mapRef = useRef(null);
//     const lastInitialSignatureRef = useRef(null);
  
//     const initialAreasSignature = JSON.stringify(
//       normalizeAreas(initialAreas)
//     );
  
//     const [areas, setAreas] = useState(
//       () => normalizeAreas(initialAreas)
//     );
  
//     const [modalVisible, setModalVisible] = useState(false);
  
//     const [editingId, setEditingId] = useState(null);
  
//     // Location information
//     const [city, setCity] = useState('');
//     const [state, setState] = useState('');
//     const [country, setCountry] = useState('');
  
//     // Map coordinates
//     const [latitude, setLatitude] = useState(
//       DEFAULT_REGION.latitude
//     );
  
//     const [longitude, setLongitude] = useState(
//       DEFAULT_REGION.longitude
//     );
  
//     // Coverage
//     const [radius, setRadius] = useState(10);
  
//     const [isActive, setIsActive] = useState(true);
  
//     const [saving, setSaving] = useState(false);
  
//     // --------------------------------------------------
//     // INITIAL DATA SYNCHRONIZATION
//     // --------------------------------------------------
  
//     useEffect(() => {
//       if (
//         lastInitialSignatureRef.current ===
//         initialAreasSignature
//       ) {
//         return;
//       }
  
//       lastInitialSignatureRef.current =
//         initialAreasSignature;
  
//       try {
//         setAreas(
//           JSON.parse(initialAreasSignature)
//         );
//       } catch (error) {
//         console.error(
//           'Unable to synchronize service areas:',
//           error
//         );
//       }
//     }, [initialAreasSignature]);
  
//     // --------------------------------------------------
//     // RESET FORM
//     // --------------------------------------------------
  
//     const resetForm = () => {
//       setEditingId(null);
  
//       setCity('');
//       setState('');
//       setCountry('');
  
//       setLatitude(DEFAULT_REGION.latitude);
//       setLongitude(DEFAULT_REGION.longitude);
  
//       setRadius(10);
//       setIsActive(true);
//     };
  
//     // --------------------------------------------------
//     // CLOSE MODAL
//     // --------------------------------------------------
  
//     const closeModal = () => {
//       setModalVisible(false);
//       resetForm();
//     };
  
//     // --------------------------------------------------
//     // OPEN ADD MODAL
//     // --------------------------------------------------
  
//     const openAddModal = () => {
//       resetForm();
//       setModalVisible(true);
//     };
  
//     // --------------------------------------------------
//     // OPEN EDIT MODAL
//     // --------------------------------------------------
  
//     const openEditModal = (area) => {
//       setEditingId(getAreaId(area));
  
//       setCity(area.city || '');
//       setState(area.state || '');
//       setCountry(area.country || '');
  
//       setLatitude(
//         Number.isFinite(Number(area.latitude))
//           ? Number(area.latitude)
//           : DEFAULT_REGION.latitude
//       );
  
//       setLongitude(
//         Number.isFinite(Number(area.longitude))
//           ? Number(area.longitude)
//           : DEFAULT_REGION.longitude
//       );
  
//       setRadius(
//         RADIUS_OPTIONS.includes(
//           Number(area.radius_miles)
//         )
//           ? Number(area.radius_miles)
//           : 10
//       );
  
//       setIsActive(area.is_active !== false);
  
//       setModalVisible(true);
//     };
  
//     // --------------------------------------------------
//     // MAP LOCATION SELECTION
//     // --------------------------------------------------
  
//     const handleMapPress = (event) => {
//       const coordinate =
//         event?.nativeEvent?.coordinate;
  
//       if (!coordinate) return;
  
//       setLatitude(coordinate.latitude);
//       setLongitude(coordinate.longitude);
//     };
  
//     const handleMarkerDrag = (event) => {
//       const coordinate =
//         event?.nativeEvent?.coordinate;
  
//       if (!coordinate) return;
  
//       setLatitude(coordinate.latitude);
//       setLongitude(coordinate.longitude);
//     };
  
//     const moveMapToLocation = (lat, lon) => {
//       mapRef.current?.animateToRegion(
//         {
//           latitude: lat,
//           longitude: lon,
//           latitudeDelta: 0.08,
//           longitudeDelta: 0.08,
//         },
//         400
//       );
//     };
  
//     // --------------------------------------------------
//     // ADD / UPDATE SERVICE AREA
//     // --------------------------------------------------
  
//     const handleSaveArea = () => {
//       if (!city.trim()) {
//         Alert.alert(
//           'Missing City',
//           'Please enter the city for this service area.'
//         );
//         return;
//       }
  
//       if (!state.trim()) {
//         Alert.alert(
//           'Missing State',
//           'Please enter the state or province.'
//         );
//         return;
//       }
  
//       if (!country.trim()) {
//         Alert.alert(
//           'Missing Country',
//           'Please enter the country.'
//         );
//         return;
//       }
  
//       if (
//         !Number.isFinite(latitude) ||
//         !Number.isFinite(longitude) ||
//         latitude < -90 ||
//         latitude > 90 ||
//         longitude < -180 ||
//         longitude > 180
//       ) {
//         Alert.alert(
//           'Invalid Location',
//           'Please select a valid location on the map.'
//         );
//         return;
//       }
  
//       const area = {
//         id: editingId || `area_${Date.now()}`,
  
//         city: city.trim(),
//         state: state.trim(),
//         country: country.trim(),
  
//         latitude,
//         longitude,
  
//         radius_miles: radius,
  
//         is_active: isActive,
//       };
  
//       setAreas((previous) => {
//         if (editingId) {
//           return previous.map((item) => {
//             const itemId = getAreaId(item);
  
//             if (itemId !== editingId) {
//               return item;
//             }
  
//             return {
//               ...item,
//               ...area,
  
//               // Do not retain the old address/name fields.
//               name: undefined,
//               address: undefined,
//             };
//           });
//         }
  
//         return [...previous, area];
//       });
  
//       closeModal();
//     };
  
//     // --------------------------------------------------
//     // ACTIVATE / DEACTIVATE SERVICE AREA
//     // --------------------------------------------------
  
//     const toggleArea = (id) => {
//       setAreas((previous) =>
//         previous.map((area) => {
//           if (getAreaId(area) !== id) {
//             return area;
//           }
  
//           return {
//             ...area,
//             is_active: area.is_active === false,
//           };
//         })
//       );
//     };
  
//     // --------------------------------------------------
//     // DELETE SERVICE AREA
//     // --------------------------------------------------
  
//     const deleteArea = (id) => {
//       Alert.alert(
//         'Remove Service Area',
//         'Are you sure you want to remove this service area?',
//         [
//           {
//             text: 'Cancel',
//             style: 'cancel',
//           },
//           {
//             text: 'Remove',
//             style: 'destructive',
//             onPress: () => {
//               setAreas((previous) =>
//                 previous.filter(
//                   (area) => getAreaId(area) !== id
//                 )
//               );
//             },
//           },
//         ]
//       );
//     };
  
//     // --------------------------------------------------
//     // SAVE ALL SERVICE AREAS
//     // --------------------------------------------------
  
//     const handleSaveChanges = async () => {
//       if (!onSave) {
//         Alert.alert(
//           'Save Not Connected',
//           'The service-area save function has not been connected.'
//         );
//         return;
//       }
  
//       if (areas.length === 0) {
//         Alert.alert(
//           'No Service Areas',
//           'Please add at least one service area.'
//         );
//         return;
//       }
  
//       try {
//         setSaving(true);
  
//         // Send only the new service-area structure.
//         const payload = areas.map((area) => ({
//           ...(area._id ? { _id: area._id } : {}),
//           id: area.id,
  
//           city: area.city,
//           state: area.state,
//           country: area.country,
  
//           latitude: area.latitude,
//           longitude: area.longitude,
  
//           radius_miles: area.radius_miles,
  
//           is_active: area.is_active,
//         }));
  
//         await onSave(payload);
  
//         Alert.alert(
//           'Success',
//           'Your service areas have been saved.'
//         );
//       } catch (error) {
//         console.error(
//           'Service area save error:',
//           error
//         );
  
//         Alert.alert(
//           'Error',
//           'Unable to save your service areas. Please try again.'
//         );
//       } finally {
//         setSaving(false);
//       }
//     };
  
//     // --------------------------------------------------
//     // RENDER SERVICE AREA CARD
//     // --------------------------------------------------
  
//     const renderServiceArea = (area) => {
//       const areaId = getAreaId(area);
  
//       const active = area.is_active !== false;
  
//       return (
//         <View
//           key={areaId}
//           style={styles.areaCard}
//         >
//           <View style={styles.cardHeader}>
//             <View style={styles.areaInfo}>
//               <Text style={styles.areaName}>
//                 {area.city}
//               </Text>
  
//               <Text style={styles.areaAddress}>
//                 {area.state}, {area.country}
//               </Text>
//             </View>
  
//             <View style={styles.statusContainer}>
//               <View
//                 style={[
//                   styles.statusDot,
//                   {
//                     backgroundColor: active
//                       ? theme.status.success
//                       : theme.icon.muted,
//                   },
//                 ]}
//               />
  
//               <Text
//                 style={[
//                   styles.statusText,
//                   {
//                     color: active
//                       ? theme.status.success
//                       : theme.text.secondary,
//                   },
//                 ]}
//               >
//                 {active ? 'Active' : 'Inactive'}
//               </Text>
//             </View>
//           </View>
  
//           <View style={styles.radiusContainer}>
//             <Text style={styles.radiusLabel}>
//               Coverage radius
//             </Text>
  
//             <Text style={styles.radiusValue}>
//               {area.radius_miles || 10} miles
//             </Text>
//           </View>
  
//           <View style={styles.cardDivider} />
  
//           <View style={styles.cardActions}>
//             <TouchableOpacity
//               onPress={() => openEditModal(area)}
//               style={styles.actionButton}
//             >
//               <Text style={styles.editButtonText}>
//                 Edit
//               </Text>
//             </TouchableOpacity>
  
//             <TouchableOpacity
//               onPress={() => toggleArea(areaId)}
//               style={styles.actionButton}
//             >
//               <Text style={styles.toggleButtonText}>
//                 {active ? 'Deactivate' : 'Activate'}
//               </Text>
//             </TouchableOpacity>
  
//             <TouchableOpacity
//               onPress={() => deleteArea(areaId)}
//               style={styles.actionButton}
//             >
//               <Text style={styles.deleteButtonText}>
//                 Remove
//               </Text>
//             </TouchableOpacity>
//           </View>
//         </View>
//       );
//     };
  
//     // --------------------------------------------------
//     // MAIN SCREEN
//     // --------------------------------------------------
  
//     return (
//       <SafeAreaView style={styles.container}>
//         <ScrollView
//           contentContainerStyle={styles.content}
//           showsVerticalScrollIndicator={false}
//         >
//           <View style={styles.header}>
//             <Text style={styles.title}>
//               My Service Areas
//             </Text>
  
//             <Text style={styles.subtitle}>
//               Manage the cities and locations where you
//               are available to accept cleaning jobs.
//             </Text>
//           </View>
  
//           <View style={styles.sectionHeader}>
//             <Text style={styles.sectionTitle}>
//               Your Locations
//             </Text>
  
//             <Text style={styles.areaCount}>
//               {areas.length}{' '}
//               {areas.length === 1 ? 'Area' : 'Areas'}
//             </Text>
//           </View>
  
//           {areas.length > 0 ? (
//             areas.map(renderServiceArea)
//           ) : (
//             <View style={styles.emptyContainer}>
//               <Text style={styles.emptyTitle}>
//                 No Service Areas Yet
//               </Text>
  
//               <Text style={styles.emptyDescription}>
//                 Add cities where you are willing to
//                 accept cleaning jobs.
//               </Text>
//             </View>
//           )}
  
//           <TouchableOpacity
//             style={styles.addButton}
//             onPress={openAddModal}
//             activeOpacity={0.8}
//           >
//             <Text style={styles.addButtonText}>
//               + ADD SERVICE AREA
//             </Text>
//           </TouchableOpacity>
  
//           <TouchableOpacity
//             style={[
//               styles.saveButton,
//               saving && styles.disabledButton,
//             ]}
//             onPress={handleSaveChanges}
//             disabled={saving}
//             activeOpacity={0.8}
//           >
//             {saving ? (
//               <ActivityIndicator
//                 color={theme.button.primaryText}
//               />
//             ) : (
//               <Text style={styles.saveButtonText}>
//                 SAVE CHANGES
//               </Text>
//             )}
//           </TouchableOpacity>
//         </ScrollView>
  
//         {/* ------------------------------------------ */}
//         {/* ADD / EDIT MODAL */}
//         {/* ------------------------------------------ */}
  
//         <Modal
//           visible={modalVisible}
//           animationType="slide"
//           presentationStyle="fullScreen"
//           onRequestClose={closeModal}
//         >
//           <SafeAreaView style={styles.modalContainer}>
//             <KeyboardAvoidingView
//               style={styles.modalContainer}
//               behavior={
//                 Platform.OS === 'ios'
//                   ? 'padding'
//                   : undefined
//               }
//             >
//               <ScrollView
//                 showsVerticalScrollIndicator={false}
//                 keyboardShouldPersistTaps="handled"
//               >
//                 <View style={styles.modalHeader}>
//                   <View>
//                     <Text style={styles.modalTitle}>
//                       {editingId
//                         ? 'Edit Service Area'
//                         : 'Add Service Area'}
//                     </Text>
  
//                     <Text style={styles.modalSubtitle}>
//                       Select the city and coverage area where
//                       you want to receive cleaning requests.
//                     </Text>
//                   </View>
  
//                   <TouchableOpacity
//                     style={styles.closeButton}
//                     onPress={closeModal}
//                   >
//                     <Text style={styles.closeButtonText}>
//                       ✕
//                     </Text>
//                   </TouchableOpacity>
//                 </View>
  
//                 {/* CITY */}
  
//                 <Text style={styles.label}>
//                   City
//                 </Text>
  
//                 <TextInput
//                   style={styles.input}
//                   placeholder="e.g. Jersey City"
//                   placeholderTextColor={
//                     theme.input.placeholder
//                   }
//                   value={city}
//                   onChangeText={setCity}
//                   autoCapitalize="words"
//                 />
  
//                 {/* STATE */}
  
//                 <Text style={styles.label}>
//                   State / Province
//                 </Text>
  
//                 <TextInput
//                   style={styles.input}
//                   placeholder="e.g. New Jersey"
//                   placeholderTextColor={
//                     theme.input.placeholder
//                   }
//                   value={state}
//                   onChangeText={setState}
//                   autoCapitalize="words"
//                 />
  
//                 {/* COUNTRY */}
  
//                 <Text style={styles.label}>
//                   Country
//                 </Text>
  
//                 <TextInput
//                   style={styles.input}
//                   placeholder="e.g. USA"
//                   placeholderTextColor={
//                     theme.input.placeholder
//                   }
//                   value={country}
//                   onChangeText={setCountry}
//                   autoCapitalize="words"
//                 />
  
//                 {/* MAP */}
  
//                 <Text style={styles.label}>
//                   Select Location
//                 </Text>
  
//                 <Text style={styles.helperText}>
//                   Tap the map or drag the marker to select
//                   the center of your service area.
//                 </Text>
  
//                 <View style={styles.mapContainer}>
//                   <MapView
//                     ref={mapRef}
//                     style={styles.map}
//                     initialRegion={{
//                       latitude,
//                       longitude,
//                       latitudeDelta: 0.08,
//                       longitudeDelta: 0.08,
//                     }}
//                     onPress={handleMapPress}
//                   >
//                     <Marker
//                       coordinate={{
//                         latitude,
//                         longitude,
//                       }}
//                       draggable
//                       pinColor={theme.brand.primary}
//                       onDragEnd={handleMarkerDrag}
//                     />
  
//                     <Circle
//                       center={{
//                         latitude,
//                         longitude,
//                       }}
//                       radius={radius * 1609.34}
//                       strokeColor={theme.brand.primary}
//                       fillColor={theme.surface.selected}
//                       strokeWidth={2}
//                     />
//                   </MapView>
//                 </View>
  
//                 {/* COORDINATES */}
  
//                 <View style={styles.coordinateContainer}>
//                   <Text style={styles.coordinateText}>
//                     Latitude: {latitude.toFixed(6)}
//                   </Text>
  
//                   <Text style={styles.coordinateText}>
//                     Longitude: {longitude.toFixed(6)}
//                   </Text>
//                 </View>
  
//                 {/* RADIUS */}
  
//                 <Text style={styles.label}>
//                   Coverage Radius
//                 </Text>
  
//                 <Text style={styles.helperText}>
//                   Select how far you are willing to travel
//                   from this location.
//                 </Text>
  
//                 <View style={styles.radiusOptions}>
//                   {RADIUS_OPTIONS.map((value) => {
//                     const selected = radius === value;
  
//                     return (
//                       <TouchableOpacity
//                         key={value}
//                         style={[
//                           styles.radiusOption,
//                           selected && styles.selectedRadius,
//                         ]}
//                         onPress={() => {
//                           setRadius(value);
  
//                           moveMapToLocation(
//                             latitude,
//                             longitude
//                           );
//                         }}
//                         activeOpacity={0.8}
//                       >
//                         <Text
//                           style={[
//                             styles.radiusOptionText,
//                             selected &&
//                               styles.selectedRadiusText,
//                           ]}
//                         >
//                           {value}
//                         </Text>
//                       </TouchableOpacity>
//                     );
//                   })}
//                 </View>
  
//                 <Text style={styles.milesLabel}>
//                   Selected coverage: {radius} miles
//                 </Text>
  
//                 {/* ACTIVE STATUS */}
  
//                 <View style={styles.activeRow}>
//                   <View style={styles.activeInfo}>
//                     <Text style={styles.activeTitle}>
//                       Active Service Area
//                     </Text>
  
//                     <Text style={styles.activeDescription}>
//                       Allow cleaning requests from this location.
//                     </Text>
//                   </View>
  
//                   <Switch
//                     value={isActive}
//                     onValueChange={setIsActive}
//                     trackColor={{
//                       true: theme.brand.primary,
//                       false: theme.border.default,
//                     }}
//                     thumbColor={theme.surface.default}
//                   />
//                 </View>
  
//                 {/* SAVE AREA */}
  
//                 <TouchableOpacity
//                   style={styles.saveButton}
//                   onPress={handleSaveArea}
//                   activeOpacity={0.8}
//                 >
//                   <Text style={styles.saveButtonText}>
//                     {editingId
//                       ? 'UPDATE SERVICE AREA'
//                       : 'ADD SERVICE AREA'}
//                   </Text>
//                 </TouchableOpacity>
  
//                 {/* CANCEL */}
  
//                 <TouchableOpacity
//                   style={styles.cancelButton}
//                   onPress={closeModal}
//                 >
//                   <Text style={styles.cancelButtonText}>
//                     CANCEL
//                   </Text>
//                 </TouchableOpacity>
//               </ScrollView>
//             </KeyboardAvoidingView>
//           </SafeAreaView>
//         </Modal>
//       </SafeAreaView>
//     );
//   };
  
//   export default ServiceAreas;
  
//   // ==================================================
//   // THEME-AWARE STYLES
//   // ==================================================
  
//   const createStyles = (theme) =>
//     StyleSheet.create({
//       container: {
//         flex: 1,
//         backgroundColor: theme.background.default,
//       },
  
//       content: {
//         padding: 20,
//         paddingBottom: 40,
//       },
  
//       header: {
//         marginBottom: 28,
//       },
  
//       title: {
//         fontSize: 25,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 8,
//       },
  
//       subtitle: {
//         fontSize: 14,
//         color: theme.text.secondary,
//         lineHeight: 21,
//       },
  
//       sectionHeader: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'center',
//         marginBottom: 15,
//       },
  
//       sectionTitle: {
//         fontSize: 17,
//         fontWeight: '700',
//         color: theme.text.primary,
//       },
  
//       areaCount: {
//         fontSize: 13,
//         color: theme.text.secondary,
//       },
  
//       areaCard: {
//         backgroundColor: theme.card.background,
//         borderRadius: 14,
//         padding: 16,
//         marginBottom: 14,
//         borderWidth: 1,
//         borderColor: theme.card.border,
//       },
  
//       cardHeader: {
//         flexDirection: 'row',
//         alignItems: 'center',
//       },
  
//       areaInfo: {
//         flex: 1,
//         paddingRight: 10,
//       },
  
//       areaName: {
//         fontSize: 17,
//         fontWeight: '700',
//         color: theme.text.primary,
//       },
  
//       areaAddress: {
//         fontSize: 13,
//         color: theme.text.secondary,
//         marginTop: 5,
//       },
  
//       statusContainer: {
//         flexDirection: 'row',
//         alignItems: 'center',
//       },
  
//       statusDot: {
//         width: 8,
//         height: 8,
//         borderRadius: 4,
//         marginRight: 6,
//       },
  
//       statusText: {
//         fontSize: 12,
//         fontWeight: '600',
//       },
  
//       radiusContainer: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         marginTop: 18,
//         marginBottom: 15,
//       },
  
//       radiusLabel: {
//         fontSize: 13,
//         color: theme.text.secondary,
//       },
  
//       radiusValue: {
//         fontSize: 13,
//         fontWeight: '700',
//         color: theme.text.primary,
//       },
  
//       cardDivider: {
//         height: 1,
//         backgroundColor: theme.divider,
//       },
  
//       cardActions: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         paddingTop: 15,
//       },
  
//       actionButton: {
//         paddingVertical: 4,
//       },
  
//       editButtonText: {
//         color: theme.brand.primary,
//         fontWeight: '600',
//         fontSize: 13,
//       },
  
//       toggleButtonText: {
//         color: theme.status.success,
//         fontWeight: '600',
//         fontSize: 13,
//       },
  
//       deleteButtonText: {
//         color: theme.status.error,
//         fontWeight: '600',
//         fontSize: 13,
//       },
  
//       emptyContainer: {
//         backgroundColor: theme.surface.default,
//         borderRadius: 12,
//         padding: 25,
//         alignItems: 'center',
//         marginBottom: 15,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//       },
  
//       emptyTitle: {
//         fontSize: 16,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 8,
//       },
  
//       emptyDescription: {
//         fontSize: 13,
//         color: theme.text.secondary,
//         textAlign: 'center',
//         lineHeight: 20,
//       },
  
//       addButton: {
//         borderWidth: 1,
//         borderColor: theme.brand.primary,
//         borderStyle: 'dashed',
//         padding: 17,
//         borderRadius: 12,
//         alignItems: 'center',
//         marginTop: 8,
//         backgroundColor: theme.surface.default,
//       },
  
//       addButtonText: {
//         color: theme.brand.primary,
//         fontWeight: '700',
//         fontSize: 14,
//       },
  
//       saveButton: {
//         backgroundColor: theme.button.primaryBackground,
//         padding: 17,
//         borderRadius: 12,
//         alignItems: 'center',
//         justifyContent: 'center',
//         marginTop: 22,
//         minHeight: 54,
//       },
  
//       saveButtonText: {
//         color: theme.button.primaryText,
//         fontWeight: '700',
//         fontSize: 14,
//       },
  
//       disabledButton: {
//         opacity: 0.6,
//       },
  
//       modalContainer: {
//         flex: 1,
//         backgroundColor: theme.background.default,
//         padding: 20,
//       },
  
//       modalHeader: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'flex-start',
//         marginBottom: 25,
//       },
  
//       modalTitle: {
//         fontSize: 23,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 7,
//       },
  
//       modalSubtitle: {
//         fontSize: 13,
//         color: theme.text.secondary,
//         lineHeight: 19,
//         maxWidth: 280,
//       },
  
//       closeButton: {
//         width: 35,
//         height: 35,
//         borderRadius: 18,
//         backgroundColor: theme.surface.selected,
//         justifyContent: 'center',
//         alignItems: 'center',
//       },
  
//       closeButtonText: {
//         color: theme.icon.default,
//         fontSize: 16,
//         fontWeight: '600',
//       },
  
//       label: {
//         fontSize: 14,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 9,
//       },
  
//       input: {
//         backgroundColor: theme.input.background,
//         borderWidth: 1,
//         borderColor: theme.input.border,
//         borderRadius: 10,
//         padding: 14,
//         marginBottom: 20,
//         fontSize: 14,
//         color: theme.input.text,
//       },
  
//       helperText: {
//         color: theme.text.secondary,
//         fontSize: 12,
//         lineHeight: 18,
//         marginBottom: 12,
//       },
  
//       mapContainer: {
//         height: 280,
//         borderRadius: 12,
//         overflow: 'hidden',
//         marginBottom: 12,
//         backgroundColor: theme.surface.default,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//       },
  
//       map: {
//         flex: 1,
//       },
  
//       coordinateContainer: {
//         backgroundColor: theme.background.sunken,
//         padding: 12,
//         borderRadius: 9,
//         marginBottom: 22,
//       },
  
//       coordinateText: {
//         fontSize: 11,
//         color: theme.text.secondary,
//         marginBottom: 4,
//       },
  
//       radiusOptions: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         marginTop: 5,
//         marginBottom: 12,
//       },
  
//       radiusOption: {
//         width: 48,
//         height: 45,
//         borderRadius: 9,
//         borderWidth: 1,
//         borderColor: theme.border.default,
//         backgroundColor: theme.surface.default,
//         justifyContent: 'center',
//         alignItems: 'center',
//       },
  
//       selectedRadius: {
//         backgroundColor: theme.brand.primary,
//         borderColor: theme.brand.primary,
//       },
  
//       radiusOptionText: {
//         fontWeight: '600',
//         color: theme.text.primary,
//         fontSize: 14,
//       },
  
//       selectedRadiusText: {
//         color: theme.text.inverse,
//       },
  
//       milesLabel: {
//         color: theme.text.secondary,
//         fontSize: 12,
//         marginBottom: 22,
//       },
  
//       activeRow: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'center',
//         paddingVertical: 16,
//         borderTopWidth: 1,
//         borderBottomWidth: 1,
//         borderColor: theme.divider,
//       },
  
//       activeInfo: {
//         flex: 1,
//         paddingRight: 12,
//       },
  
//       activeTitle: {
//         fontSize: 14,
//         fontWeight: '700',
//         color: theme.text.primary,
//         marginBottom: 5,
//       },
  
//       activeDescription: {
//         fontSize: 12,
//         color: theme.text.secondary,
//         lineHeight: 18,
//       },
  
//       cancelButton: {
//         alignItems: 'center',
//         padding: 16,
//         marginBottom: 25,
//       },
  
//       cancelButtonText: {
//         color: theme.text.secondary,
//         fontWeight: '700',
//         fontSize: 13,
//       },
//     });