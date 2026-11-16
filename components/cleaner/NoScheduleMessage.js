import React, { useMemo } from 'react';

import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useTheme } from '../../theme';
import { tSafe } from '../../utils/tSafe';

const NoScheduleMessage = ({ onUpdateProfile }) => {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const tips = [
    {
      icon: 'account-edit-outline',
      title: tSafe('tip_update_profile_title', 'Complete Your Profile'),
      description: tSafe(
        'tip_update_profile',
        'Showcase your experience, skills, and services to attract more hosts.'
      ),
    },
    {
      icon: 'bell-ring-outline',
      title: tSafe('tip_notifications_title', 'Stay Notified'),
      description: tSafe(
        'tip_turn_on_notifications',
        'Enable notifications so you never miss a new cleaning opportunity.'
      ),
    },
    {
      icon: 'map-marker-radius-outline',
      title: tSafe('tip_service_area_title', 'Expand Your Reach'),
      description: tSafe(
        'tip_expand_service_area',
        'Add more service areas to increase your chances of receiving requests.'
      ),
    },
    {
      icon: 'star-outline',
      title: tSafe('tip_ratings_title', 'Build Your Reputation'),
      description: tSafe(
        'tip_deliver_great_service',
        'Great service leads to better ratings, stronger trust, and more bookings.'
      ),
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        {/* Illustration */}
        <View style={styles.illustrationContainer}>
          <View style={styles.illustrationCircle}>
            <MaterialCommunityIcons
              name="calendar-blank-outline"
              size={55}
              color={theme.brand.primary}
            />

            <View style={styles.notificationBadge}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={17}
                color={theme.button.primaryText}
              />
            </View>
          </View>

          <View style={styles.decorativeCircleOne} />
          <View style={styles.decorativeCircleTwo} />
        </View>

        {/* Heading */}
        <Text style={styles.title}>
          {tSafe(
            'no_schedule_requests_title_1',
            'Your Next Opportunity Is Around the Corner!'
          )}
        </Text>

        <Text style={styles.description}>
          {tSafe(
            'no_schedule_requests_description_1',
            'You don’t have any cleaning requests just yet. While you wait, take a few moments to make your profile stand out and get ready for your next booking.'
          )}
        </Text>

        {/* Status */}
        <View style={styles.statusBadge}>
          <View style={styles.statusDot} />

          <Text style={styles.statusText}>
            {tSafe(
              'waiting_for_requests',
              'Waiting for new requests'
            )}
          </Text>
        </View>

        {/* Tips Heading */}
        <View style={styles.tipsHeader}>
          <Text style={styles.tipsTitle}>
            {tSafe(
              'get_more_requests',
              'Get Ready for More Requests'
            )}
          </Text>

          <Text style={styles.tipsSubtitle}>
            {tSafe(
              'improve_visibility',
              'A few simple steps can improve your visibility.'
            )}
          </Text>
        </View>

        {/* Tips */}
        <View style={styles.tipsContainer}>
          {tips.map((tip, index) => (
            <View key={index} style={styles.tipCard}>
              <View style={styles.tipIconContainer}>
                <MaterialCommunityIcons
                  name={tip.icon}
                  size={23}
                  color={theme.brand.primary}
                />
              </View>

              <View style={styles.tipContent}>
                <Text style={styles.tipTitle}>
                  {tip.title}
                </Text>

                <Text style={styles.tipDescription}>
                  {tip.description}
                </Text>
              </View>

              <MaterialCommunityIcons
                name="check-circle-outline"
                size={19}
                color={theme.icon.secondary}
              />
            </View>
          ))}
        </View>

        {/* Update Profile Button */}
        <TouchableOpacity
          style={styles.button}
          onPress={onUpdateProfile}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons
            name="account-edit-outline"
            size={21}
            color={theme.button.primaryText}
          />

          <Text style={styles.buttonText}>
            {tSafe(
              'update_profile_button',
              'Update My Profile'
            )}
          </Text>

          <MaterialCommunityIcons
            name="arrow-right"
            size={20}
            color={theme.button.primaryText}
          />
        </TouchableOpacity>

        {/* Footer */}
        <Text style={styles.footerText}>
          {tSafe(
            'no_requests_footer',
            'Keep your profile updated. Your next cleaning opportunity could be just around the corner.'
          )}
        </Text>
      </View>
    </View>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      width: '100%',
      paddingHorizontal: 15,
      paddingVertical: 20,
      backgroundColor: theme.background.default,
    },

    card: {
      width: '100%',
      backgroundColor: theme.surface.elevated,
      borderRadius: 24,
      paddingHorizontal: 20,
      paddingTop: 25,
      paddingBottom: 22,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    illustrationContainer: {
      width: 130,
      height: 130,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 20,
    },

    illustrationCircle: {
      width: 105,
      height: 105,
      borderRadius: 53,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },

    notificationBadge: {
      position: 'absolute',
      right: -2,
      bottom: 2,
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: theme.surface.elevated,
    },

    decorativeCircleOne: {
      position: 'absolute',
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: theme.brand.primary,
      opacity: 0.35,
      top: 8,
      right: 12,
    },

    decorativeCircleTwo: {
      position: 'absolute',
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.brand.primary,
      opacity: 0.55,
      bottom: 12,
      left: 12,
    },

    title: {
      fontSize: 23,
      fontWeight: '800',
      color: theme.text.primary,
      textAlign: 'center',
      lineHeight: 31,
      marginBottom: 12,
    },

    description: {
      fontSize: 14,
      lineHeight: 22,
      color: theme.text.secondary,
      textAlign: 'center',
      paddingHorizontal: 3,
      marginBottom: 17,
    },

    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 20,
      marginBottom: 27,
    },

    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.status.success,
      marginRight: 8,
    },

    statusText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.text.secondary,
    },

    tipsHeader: {
      width: '100%',
      marginBottom: 14,
    },

    tipsTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.text.primary,
      marginBottom: 5,
    },

    tipsSubtitle: {
      fontSize: 12,
      color: theme.text.secondary,
      lineHeight: 18,
    },

    tipsContainer: {
      width: '100%',
      gap: 11,
    },

    tipCard: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
      backgroundColor: theme.card.background,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    tipIconContainer: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    tipContent: {
      flex: 1,
      paddingRight: 7,
    },

    tipTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 4,
    },

    tipDescription: {
      fontSize: 11,
      lineHeight: 17,
      color: theme.text.secondary,
    },

    button: {
      width: '100%',
      minHeight: 53,
      backgroundColor: theme.brand.primary,
      borderRadius: 15,
      marginTop: 25,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 17,
      gap: 10,
    },

    buttonText: {
      flex: 1,
      color: theme.button.primaryText,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },

    footerText: {
      fontSize: 11,
      lineHeight: 18,
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: 17,
      paddingHorizontal: 5,
    },
  });

export default NoScheduleMessage;