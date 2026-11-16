import React from 'react';

import {
  View,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

import { tSafe } from '../../utils/tSafe';
import { useTheme } from '../../theme';
import AppText from '../../ui/AppText';

export default function ServiceAreasDisplay({
  serviceAreas = [],
  onEdit,
}) {
  const { theme } = useTheme();

  const styles = createStyles(theme);

  // Ensure serviceAreas is always an array.
  const areas = Array.isArray(serviceAreas)
    ? serviceAreas
    : [];

  const totalAreas = areas.length;

  const activeAreas = areas.filter(
    area => area.is_active !== false
  ).length;

  return (
    <View style={styles.serviceAreaCard}>

      {/* Header */}
      <View style={styles.serviceAreaHeader}>
        <View style={styles.serviceAreaIcon}>
          <MaterialCommunityIcons
            name="map-marker-radius-outline"
            size={22}
            color={theme.brand.primary}
          />
        </View>

        <View style={styles.serviceAreaHeading}>
          <AppText style={styles.serviceAreaTitle}>
            {tSafe('service_areas', 'Service Areas')}
          </AppText>

          <AppText style={styles.serviceAreaSubtitle}>
            {tSafe(
              'service_areas_description',
              'Manage the locations where you offer cleaning services.'
            )}
          </AppText>
        </View>
      </View>

      {/* Statistics */}
      <View style={styles.serviceAreaStats}>
        <View style={styles.serviceAreaStatItem}>
          <AppText style={styles.serviceAreaCount}>
            {totalAreas}
          </AppText>

          <AppText style={styles.serviceAreaLabel}>
            {tSafe('total_areas', 'Total Areas')}
          </AppText>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.serviceAreaStatItem}>
          <AppText style={styles.serviceAreaCount}>
            {activeAreas}
          </AppText>

          <AppText style={styles.serviceAreaLabel}>
            {tSafe('active_areas', 'Active Areas')}
          </AppText>
        </View>
      </View>

      {/* Service Area List */}
      {areas.length > 0 ? (
        <View style={styles.serviceAreaList}>
          {areas.map((area, index) => {
            const isActive = area.is_active !== false;

            const location = [
              area.city,
              area.state || area.state_code,
            ]
              .filter(Boolean)
              .join(', ');

            return (
              <View
                key={area.id || area._id || index}
                style={styles.serviceAreaItem}
              >
                <View style={styles.areaLocationIcon}>
                  <MaterialCommunityIcons
                    name="map-marker-outline"
                    size={19}
                    color={theme.icon.muted}
                  />
                </View>

                <View style={styles.serviceAreaDetails}>
                  <AppText style={styles.serviceAreaCity}>
                    {location || area.postal_code || 'Location not specified'}
                  </AppText>

                  <AppText style={styles.serviceAreaRadius}>
                    {area.radius_miles
                      ? `${area.radius_miles} miles coverage`
                      : 'Coverage radius not specified'}
                  </AppText>
                </View>

                <View
                  style={[
                    styles.serviceAreaStatus,
                    isActive
                      ? styles.activeStatus
                      : styles.inactiveStatus,
                  ]}
                >
                  <AppText
                    style={[
                      styles.serviceAreaStatusText,
                      {
                        color: isActive
                          ? theme.status.success
                          : theme.text.secondary,
                      },
                    ]}
                  >
                    {isActive
                      ? tSafe('active', 'Active')
                      : tSafe('inactive', 'Inactive')}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons
            name="map-marker-off-outline"
            size={30}
            color={theme.icon.muted}
          />

          <AppText style={styles.emptyStateTitle}>
            {tSafe(
              'no_service_areas',
              'No service areas added'
            )}
          </AppText>

          <AppText style={styles.emptyStateDescription}>
            {tSafe(
              'add_service_area_description',
              'Add locations where you are available to provide cleaning services.'
            )}
          </AppText>
        </View>
      )}

      {/* Edit Button */}
      <TouchableOpacity
        style={styles.editServiceAreaButton}
        onPress={onEdit}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons
          name="pencil-outline"
          size={17}
          color={theme.button.primaryText}
        />

        <AppText style={styles.editServiceAreaButtonText}>
          {tSafe('edit_service_areas', 'Edit Service Areas')}
        </AppText>
      </TouchableOpacity>

    </View>
  );
}

// =====================================================
// Styles
// =====================================================

const createStyles = (theme) =>
  StyleSheet.create({

    serviceAreaCard: {
      backgroundColor: theme.card.background,
      borderRadius: 16,
      padding: 18,
      marginTop: 16,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.card.border,
      elevation: 2,
    },

    serviceAreaHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 18,
    },

    serviceAreaIcon: {
      width: 44,
      height: 44,
      borderRadius: 13,
      backgroundColor: theme.background.default,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    serviceAreaHeading: {
      flex: 1,
    },

    serviceAreaTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text.primary,
    },

    serviceAreaSubtitle: {
      fontSize: 12,
      color: theme.text.secondary,
      marginTop: 4,
      lineHeight: 18,
    },

    serviceAreaStats: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      alignItems: 'center',
      paddingVertical: 15,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: theme.card.border,
    },

    serviceAreaStatItem: {
      flex: 1,
      alignItems: 'center',
    },

    serviceAreaCount: {
      fontSize: 23,
      fontWeight: '800',
      color: theme.text.primary,
    },

    serviceAreaLabel: {
      fontSize: 12,
      color: theme.text.secondary,
      marginTop: 4,
    },

    statDivider: {
      width: 1,
      height: 35,
      backgroundColor: theme.divider,
    },

    serviceAreaList: {
      marginTop: 10,
    },

    serviceAreaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: theme.card.border,
    },

    areaLocationIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.background.default,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 10,
    },

    serviceAreaDetails: {
      flex: 1,
    },

    serviceAreaCity: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
    },

    serviceAreaRadius: {
      fontSize: 12,
      color: theme.text.secondary,
      marginTop: 4,
    },

    serviceAreaStatus: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 20,
    },

    activeStatus: {
      backgroundColor: theme.background.default,
    },

    inactiveStatus: {
      backgroundColor: theme.background.default,
    },

    serviceAreaStatusText: {
      fontSize: 11,
      fontWeight: '600',
    },

    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 25,
    },

    emptyStateTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
      marginTop: 10,
    },

    emptyStateDescription: {
      fontSize: 12,
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: 5,
      lineHeight: 18,
      paddingHorizontal: 10,
    },

    editServiceAreaButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.brand.primary,
      borderRadius: 12,
      paddingVertical: 13,
      marginTop: 16,
      gap: 9,
    },

    editServiceAreaButtonText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.button.primaryText,
    },

  });