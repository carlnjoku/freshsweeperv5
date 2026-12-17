import React, {
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import ImageViewer from 'react-native-image-zoom-viewer';
import Modal from 'react-native-modal';
import { Image } from 'expo-image';

import { AuthContext } from '../../../context/AuthContext';
import userService from '../../../services/connection/userService';
import formatRoomTitle from '../../../utils/formatRoomTitle';
import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import {
  AppText,
  AppCard,
  AppButton,
} from '../../../ui';

const STATUS_CONFIG = {
  completed: {
    label: 'Completed',
    icon: 'check-circle-outline',
    color: 'success',
  },
  in_progress: {
    label: 'In Progress',
    icon: 'progress-clock',
    color: 'info',
  },
  pending: {
    label: 'Pending',
    icon: 'clock-outline',
    color: 'pending',
  },
};

const normalizeArray = (value) =>
  Array.isArray(value) ? value : [];

const getPhotoUrl = (photo) => {
  if (typeof photo === 'string') {
    return photo.trim();
  }

  if (typeof photo?.img_url === 'string') {
    return photo.img_url.trim();
  }

  if (typeof photo?.url === 'string') {
    return photo.url.trim();
  }

  return '';
};

const getCleanerId = (cleaner, index = 0) =>
  String(
    cleaner?.cleanerId ||
    cleaner?.cleaner_id ||
    cleaner?._id ||
    `cleaner-${index}`
  );

const getCleanerName = (cleaner) => {
  const name = [
    cleaner?.firstname,
    cleaner?.lastname,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  return (
    name ||
    cleaner?.name ||
    tSafe('cleaner', 'Cleaner')
  );
};

const formatGroupLabel = (group) => {
  if (!group || group === 'all') {
    return tSafe('all_groups', 'All Groups');
  }

  const normalized = String(group)
    .replace(/^group[_\s-]*/i, '')
    .trim();

  if (!normalized) {
    return tSafe('group', 'Group');
  }

  return `${tSafe('group', 'Group')} ${normalized.toUpperCase()}`;
};

const getStatusConfig = (status) => {
  const normalized = String(status || '')
    .trim()
    .toLowerCase();

  if (STATUS_CONFIG[normalized]) {
    return {
      ...STATUS_CONFIG[normalized],
      label: tSafe(
        `status_${normalized}`,
        STATUS_CONFIG[normalized].label
      ),
    };
  }

  const fallbackLabel = normalized
    ? normalized
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    : tSafe('status_unknown', 'Unknown');

  return {
    label: fallbackLabel,
    icon: 'information-outline',
    color: 'pending',
  };
};

const getRoomPhotoEntries = (cleaner) => {
  const beforePhotos = cleaner?.before_photos;

  if (
    !beforePhotos ||
    typeof beforePhotos !== 'object' ||
    Array.isArray(beforePhotos)
  ) {
    return [];
  }

  return Object.entries(beforePhotos)
    .map(([roomName, roomData]) => {
      const photos = normalizeArray(roomData?.photos)
        .map((photo) => ({
          ...(
            typeof photo === 'object' && photo !== null
              ? photo
              : {}
          ),
          img_url: getPhotoUrl(photo),
        }))
        .filter((photo) => Boolean(photo.img_url));

      return [
        roomName,
        {
          ...(roomData || {}),
          photos,
        },
      ];
    })
    .filter(([, roomData]) => roomData.photos.length > 0);
};

const getTotalPhotosForCleaner = (cleaner) =>
  getRoomPhotoEntries(cleaner).reduce(
    (total, [, roomData]) =>
      total + roomData.photos.length,
    0
  );

export default function BeforePhoto({
  scheduleId,
  schedule,
  onScroll,
}) {
  const { currentUserId } = useContext(AuthContext);
  const { theme, isDark } = useTheme();

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [assignedCleaners, setAssignedCleaners] = useState([]);

  const [isBeforeModalVisible, setBeforeModalVisible] =
    useState(false);

  const [currentImageIndex, setCurrentImageIndex] =
    useState(0);

  const [currentImages, setCurrentImages] = useState([]);

  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedRoom, setSelectedRoom] = useState('all');

  const styles = useMemo(
    () => createStyles(theme),
    [theme]
  );

  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (!scheduleId) {
        setAssignedCleaners([]);
        setLoadError(
          tSafe(
            'schedule_unavailable',
            'The cleaning schedule could not be identified.'
          )
        );
        setIsLoading(false);
        setRefreshing(false);
        return;
      }

      if (!silent) {
        setIsLoading(true);
      }

      setLoadError('');

      try {
        const response =
          await userService.getUpdatedImageUrls(scheduleId);

        const payload =
          response?.data?.data ??
          response?.data;

        const cleaners = normalizeArray(
          payload?.assignedTo
        );

        setAssignedCleaners(cleaners);
      } catch (error) {
        console.error(
          'Error fetching before photos:',
          error?.response?.data ||
            error?.message ||
            error
        );

        setLoadError(
          tSafe(
            'before_photos_load_error',
            'Unable to load before photos. Please try again.'
          )
        );
      } finally {
        setIsLoading(false);
        setRefreshing(false);
      }
    },
    [scheduleId]
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        if (!active) {
          return;
        }

        await fetchData();
      };

      load();

      return () => {
        active = false;
      };
    }, [fetchData])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData({ silent: true });
  }, [fetchData]);

  const groups = useMemo(() => {
    const uniqueGroups = [
      ...new Set(
        assignedCleaners
          .map((cleaner) => cleaner?.group)
          .filter(Boolean)
      ),
    ];

    return ['all', ...uniqueGroups];
  }, [assignedCleaners]);

  const filteredCleaners = useMemo(() => {
    if (selectedGroup === 'all') {
      return assignedCleaners;
    }

    return assignedCleaners.filter(
      (cleaner) => cleaner?.group === selectedGroup
    );
  }, [assignedCleaners, selectedGroup]);

  const getTotalPhotosForGroup = useCallback(
    (group) => {
      const cleaners =
        group === 'all'
          ? assignedCleaners
          : assignedCleaners.filter(
              (cleaner) => cleaner?.group === group
            );

      return cleaners.reduce(
        (total, cleaner) =>
          total + getTotalPhotosForCleaner(cleaner),
        0
      );
    },
    [assignedCleaners]
  );

  const rooms = useMemo(() => {
    const uniqueRooms = new Set();

    filteredCleaners.forEach((cleaner) => {
      getRoomPhotoEntries(cleaner).forEach(
        ([roomName]) => uniqueRooms.add(roomName)
      );
    });

    return ['all', ...Array.from(uniqueRooms)];
  }, [filteredCleaners]);

  const openImageViewer = useCallback(
    (photos, index) => {
      const validImages = normalizeArray(photos)
        .map((photo) => ({
          url: getPhotoUrl(photo),
        }))
        .filter((photo) => Boolean(photo.url));

      if (validImages.length === 0) {
        return;
      }

      const safeIndex = Math.min(
        Math.max(index, 0),
        validImages.length - 1
      );

      setCurrentImages(validImages);
      setCurrentImageIndex(safeIndex);
      setBeforeModalVisible(true);
    },
    []
  );

  const closeImageViewer = useCallback(() => {
    setBeforeModalVisible(false);
  }, []);

  const getRoomsToShow = useCallback(
    (cleaner) => {
      const entries = getRoomPhotoEntries(cleaner);

      if (selectedRoom === 'all') {
        return entries;
      }

      return entries.filter(
        ([roomName]) => roomName === selectedRoom
      );
    },
    [selectedRoom]
  );

  const hasPhotos = filteredCleaners.some((cleaner) => {
    return getRoomsToShow(cleaner).some(
      ([, roomData]) => roomData.photos.length > 0
    );
  });

  const getThemeStatusColor = useCallback(
    (colorName) => {
      switch (colorName) {
        case 'success':
          return theme.status.success;
        case 'info':
          return theme.status.info;
        case 'warning':
          return theme.status.warning;
        case 'error':
          return theme.status.error;
        default:
          return theme.status.pending;
      }
    },
    [theme]
  );

  const renderGroupTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.groupTabsContent}
      style={styles.groupTabsContainer}
    >
      {groups.map((group) => {
        const photoCount = getTotalPhotosForGroup(group);

        if (group !== 'all' && photoCount === 0) {
          return null;
        }

        const isActive = selectedGroup === group;

        return (
          <TouchableOpacity
            key={group}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              setSelectedGroup(group);
              setSelectedRoom('all');
            }}
            style={[
              styles.groupTab,
              isActive && styles.groupTabActive,
            ]}
          >
            <AppText
              variant="label"
              color={
                isActive
                  ? theme.button.primaryText
                  : theme.text.secondary
              }
            >
              {formatGroupLabel(group)}
            </AppText>

            <View
              style={[
                styles.groupBadge,
                isActive && styles.groupBadgeActive,
              ]}
            >
              <AppText
                variant="caption"
                color={
                  isActive
                    ? theme.button.primaryText
                    : theme.text.secondary
                }
              >
                {photoCount}
              </AppText>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  const renderRoomFilter = () => {
    if (rooms.length <= 1) {
      return null;
    }

    return (
      <View style={styles.roomFilterSection}>
        <AppText
          variant="label"
          color={theme.text.primary}
          style={styles.roomFilterTitle}
        >
          {tSafe('filter_by_room', 'Filter by room')}
        </AppText>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.roomFilterContent}
        >
          {rooms.map((room) => {
            const isActive = selectedRoom === room;

            return (
              <TouchableOpacity
                key={room}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                onPress={() => setSelectedRoom(room)}
                style={[
                  styles.roomFilterTab,
                  isActive && styles.roomFilterTabActive,
                ]}
              >
                <AppText
                  variant="caption"
                  color={
                    isActive
                      ? theme.button.primaryText
                      : theme.text.secondary
                  }
                  weight="600"
                >
                  {room === 'all'
                    ? tSafe('all_rooms', 'All rooms')
                    : formatRoomTitle(room)}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderRoomSection = (roomName, roomData) => {
    const photos = normalizeArray(roomData?.photos);

    if (photos.length === 0) {
      return null;
    }

    const photoLabel =
      photos.length === 1
        ? tSafe('photo', 'photo')
        : tSafe('photos', 'photos');

    return (
      <View key={roomName} style={styles.roomSection}>
        <View style={styles.roomHeader}>
          <View style={styles.roomTitleContainer}>
            <View style={styles.roomIconContainer}>
              <MaterialCommunityIcons
                name="door-open"
                size={17}
                color={theme.brand.primary}
              />
            </View>

            <AppText
              variant="subtitle"
              color={theme.text.primary}
            >
              {formatRoomTitle(roomName)}
            </AppText>
          </View>

          <View style={styles.roomPhotoCountBadge}>
            <AppText
              variant="caption"
              color={theme.text.secondary}
            >
              {photos.length} {photoLabel}
            </AppText>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photosScrollContent}
        >
          {photos.map((photo, photoIndex) => (
            <TouchableOpacity
              key={`${roomName}-${photoIndex}-${getPhotoUrl(photo)}`}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`${formatRoomTitle(roomName)} ${tSafe(
                'photo',
                'photo'
              )} ${photoIndex + 1}`}
              onPress={() =>
                openImageViewer(photos, photoIndex)
              }
              style={styles.photoCard}
            >
              <Image
                source={{ uri: getPhotoUrl(photo) }}
                style={styles.photoImage}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />

              <View style={styles.photoOverlay}>
                <View style={styles.zoomIcon}>
                  <MaterialCommunityIcons
                    name="magnify-plus-outline"
                    size={20}
                    color="#FFFFFF"
                  />
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderCleanerCard = (cleaner, index) => {
    const roomsToShow = getRoomsToShow(cleaner);

    const totalPhotos = roomsToShow.reduce(
      (total, [, roomData]) =>
        total + roomData.photos.length,
      0
    );

    if (totalPhotos === 0) {
      return null;
    }

    const cleanerName = getCleanerName(cleaner);
    const cleanerId = getCleanerId(cleaner, index);
    const status = getStatusConfig(cleaner.status);
    const statusColor = getThemeStatusColor(status.color);

    const groupLabel = cleaner?.group
      ? formatGroupLabel(cleaner.group)
      : tSafe('group_not_assigned', 'No group assigned');

    const avatarUrl =
      typeof cleaner?.avatar === 'string'
        ? cleaner.avatar.trim()
        : '';

    return (
      <Animatable.View
        key={cleanerId}
        animation="fadeInUp"
        duration={350}
        delay={Math.min(index * 70, 280)}
        useNativeDriver
      >
        <AppCard
          bordered
          padding="medium"
          radius="large"
          style={styles.cleanerCard}
        >
          <View style={styles.cleanerHeader}>
            <View style={styles.cleanerInfo}>
              <View style={styles.avatarContainer}>
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={styles.cleanerAvatar}
                    contentFit="cover"
                    transition={150}
                  />
                ) : (
                  <View style={styles.avatarFallback}>
                    <MaterialCommunityIcons
                      name="account"
                      size={26}
                      color={theme.icon.muted}
                    />
                  </View>
                )}
              </View>

              <View style={styles.cleanerDetails}>
                <AppText
                  variant="subtitle"
                  color={theme.text.primary}
                  numberOfLines={2}
                >
                  {cleanerName}
                </AppText>

                <AppText
                  variant="caption"
                  color={theme.text.secondary}
                  style={styles.cleanerGroup}
                  numberOfLines={1}
                >
                  {groupLabel}
                </AppText>
              </View>
            </View>

            <View style={styles.photoCountBadge}>
              <MaterialCommunityIcons
                name="camera-outline"
                size={16}
                color={theme.button.primaryText}
              />

              <AppText
                variant="label"
                color={theme.button.primaryText}
              >
                {totalPhotos}
              </AppText>
            </View>
          </View>

          <View style={styles.cleanerStatusRow}>
            <View
              style={[
                styles.statusIndicator,
                { backgroundColor: statusColor },
              ]}
            />

            <MaterialCommunityIcons
              name={status.icon}
              size={16}
              color={statusColor}
            />

            <AppText
              variant="caption"
              color={statusColor}
              weight="600"
            >
              {status.label}
            </AppText>
          </View>

          <View style={styles.cardDivider} />

          <View style={styles.roomsContainer}>
            {roomsToShow.map(([roomName, roomData]) =>
              renderRoomSection(roomName, roomData)
            )}
          </View>
        </AppCard>
      </Animatable.View>
    );
  };

  const renderEmptyState = () => {
    let icon = 'camera-off-outline';
    let title = tSafe(
      'no_before_photos_title',
      'No before photos yet'
    );
    let message = tSafe(
      'no_before_photos_message',
      'Before photos will appear here when cleaners document the property before cleaning.'
    );

    if (loadError) {
      icon = 'cloud-alert';
      title = tSafe(
        'before_photos_unavailable',
        'Photos unavailable'
      );
      message = loadError;
    } else if (selectedGroup !== 'all' && !hasPhotos) {
      icon = 'account-group-outline';
      title = tSafe(
        'no_photos_in_group_title',
        'No photos in this group'
      );
      message = tSafe(
        'no_photos_in_group_message',
        'This group has no before photos available yet.'
      );
    } else if (selectedRoom !== 'all' && !hasPhotos) {
      icon = 'door-closed';
      title = tSafe(
        'no_photos_in_room_title',
        'No photos in this room'
      );
      message = tSafe(
        'no_photos_in_room_message',
        'No before photos are available for the selected room.'
      );
    }

    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIconContainer}>
          <MaterialCommunityIcons
            name={icon}
            size={42}
            color={
              loadError
                ? theme.status.error
                : theme.brand.primary
            }
          />
        </View>

        <AppText
          variant="heading"
          color={theme.text.primary}
          align="center"
          style={styles.emptyStateTitle}
        >
          {title}
        </AppText>

        <AppText
          variant="body"
          color={theme.text.secondary}
          align="center"
          style={styles.emptyStateText}
        >
          {message}
        </AppText>

        {loadError ? (
          <AppButton
            title={tSafe('try_again', 'Try again')}
            onPress={() => fetchData()}
            icon="refresh"
            style={styles.retryButton}
          />
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={theme.background.default}
        barStyle={isDark ? 'light-content' : 'dark-content'}
      />

      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <AppText
              variant="display"
              color={theme.text.primary}
            >
              {tSafe('before_cleaning', 'Before cleaning')}
            </AppText>

            <AppText
              variant="body"
              color={theme.text.secondary}
              style={styles.headerSubtitle}
            >
              {tSafe(
                'before_cleaning_subtitle',
                'Review photos taken before cleaning begins.'
              )}
            </AppText>
          </View>

          <View style={styles.summaryBadge}>
            <MaterialCommunityIcons
              name="account-group-outline"
              size={18}
              color={theme.brand.primary}
            />

            <AppText
              variant="bodyMedium"
              color={theme.brand.primary}
              weight="600"
            >
              {assignedCleaners.length}
            </AppText>
          </View>
        </View>

        <View style={styles.summaryTextRow}>
          <View style={styles.summaryDot} />

          <AppText
            variant="caption"
            color={theme.text.secondary}
          >
            {assignedCleaners.length === 1
              ? tSafe('cleaner_assigned', '1 cleaner assigned')
              : tSafe(
                  'cleaners_assigned_count',
                  `${assignedCleaners.length} cleaners assigned`
                )}
          </AppText>
        </View>

        {groups.length > 1 && renderGroupTabs()}

        {renderRoomFilter()}

        <View style={styles.mainContentArea}>
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator
                size="large"
                color={theme.brand.primary}
              />

              <AppText
                variant="body"
                color={theme.text.secondary}
                style={styles.loadingText}
              >
                {tSafe(
                  'loading_before_photos',
                  'Loading before photos...'
                )}
              </AppText>
            </View>
          ) : (
            <ScrollView
              style={styles.cleanersScrollView}
              contentContainerStyle={styles.cleanersList}
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor={theme.brand.primary}
                  colors={[theme.brand.primary]}
                  progressBackgroundColor={theme.surface.elevated}
                />
              }
            >
              {hasPhotos ? (
                <View style={styles.cleanersContent}>
                  {filteredCleaners.map(
                    (cleaner, index) =>
                      renderCleanerCard(cleaner, index)
                  )}
                </View>
              ) : (
                renderEmptyState()
              )}
            </ScrollView>
          )}
        </View>
      </View>

      <Modal
        isVisible={isBeforeModalVisible}
        style={styles.modal}
        onBackdropPress={closeImageViewer}
        onBackButtonPress={closeImageViewer}
        onSwipeComplete={closeImageViewer}
        swipeDirection={['down']}
        animationIn="fadeIn"
        animationOut="fadeOut"
        backdropOpacity={0.95}
        useNativeDriver
        hideModalContentWhileAnimating
      >
        <View style={styles.modalContainer}>
          <ImageViewer
            imageUrls={currentImages}
            index={currentImageIndex}
            backgroundColor="#000000"
            enableSwipeDown
            enableImageZoom
            saveToLocalByLongPress={false}
            onChange={(index) => {
              if (typeof index === 'number') {
                setCurrentImageIndex(index);
              }
            }}
            onCancel={closeImageViewer}
            renderHeader={(currentIndex = currentImageIndex) => (
              <View style={styles.modalHeader}>
                <View style={styles.modalCounterContainer}>
                  <MaterialCommunityIcons
                    name="image-multiple-outline"
                    size={17}
                    color="#FFFFFF"
                  />

                  <AppText
                    variant="bodyMedium"
                    color="#FFFFFF"
                  >
                    {Math.max(
                      0,
                      Number(currentIndex) || 0
                    ) + 1}{' '}
                    / {currentImages.length}
                  </AppText>
                </View>

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={tSafe(
                    'close_image_viewer',
                    'Close image viewer'
                  )}
                  onPress={closeImageViewer}
                  style={styles.closeButton}
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={23}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              </View>
            )}
            renderImage={(props) => (
              <Image
                source={props?.source}
                style={styles.fullSizeImage}
                contentFit="contain"
                transition={150}
              />
            )}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    content: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 18,
      paddingBottom: 10,
    },

    headerTextContainer: {
      flex: 1,
      paddingRight: 12,
    },

    headerSubtitle: {
      marginTop: 5,
      lineHeight: 20,
    },

    summaryBadge: {
      minWidth: 58,
      minHeight: 44,
      paddingHorizontal: 12,
      borderRadius: 15,
      backgroundColor: theme.surface.selected,
      borderWidth: 1,
      borderColor: theme.border.default,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
    },

    summaryTextRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 21,
      paddingBottom: 14,
      gap: 7,
    },

    summaryDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.status.success,
    },

    groupTabsContainer: {
      maxHeight: 58,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border.default,
      backgroundColor: theme.background.elevated,
    },

    groupTabsContent: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      alignItems: 'center',
      gap: 8,
    },

    groupTab: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 12,
      backgroundColor: theme.surface.default,
      borderWidth: 1,
      borderColor: theme.border.default,
      gap: 7,
    },

    groupTabActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },

    groupBadge: {
      minWidth: 21,
      height: 21,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      backgroundColor: theme.background.sunken,
    },

    groupBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.22)',
    },

    roomFilterSection: {
      paddingTop: 13,
      paddingBottom: 12,
      backgroundColor: theme.background.default,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },

    roomFilterTitle: {
      paddingHorizontal: 20,
      marginBottom: 9,
    },

    roomFilterContent: {
      paddingHorizontal: 16,
      gap: 8,
    },

    roomFilterTab: {
      minHeight: 34,
      justifyContent: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: theme.border.default,
      backgroundColor: theme.surface.default,
    },

    roomFilterTabActive: {
      backgroundColor: theme.brand.secondary,
      borderColor: theme.brand.secondary,
    },

    mainContentArea: {
      flex: 1,
      minHeight: 0,
    },

    cleanersScrollView: {
      flex: 1,
    },

    cleanersList: {
      flexGrow: 1,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 36,
    },

    cleanersContent: {
      gap: 14,
    },

    cleanerCard: {
      backgroundColor: theme.card.background,
      borderColor: theme.card.border,
    },

    cleanerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },

    cleanerInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minWidth: 0,
    },

    avatarContainer: {
      width: 49,
      height: 49,
      borderRadius: 25,
      overflow: 'hidden',
      backgroundColor: theme.surface.selected,
      marginRight: 11,
    },

    cleanerAvatar: {
      width: '100%',
      height: '100%',
    },

    avatarFallback: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    cleanerDetails: {
      flex: 1,
      minWidth: 0,
    },

    cleanerGroup: {
      marginTop: 4,
    },

    photoCountBadge: {
      minHeight: 34,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 11,
      backgroundColor: theme.brand.primary,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
    },

    cleanerStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 13,
      gap: 6,
    },

    statusIndicator: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },

    cardDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.divider,
      marginTop: 15,
      marginBottom: 16,
    },

    roomsContainer: {
      gap: 20,
    },

    roomSection: {
      marginBottom: 2,
    },

    roomHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
      gap: 8,
    },

    roomTitleContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 8,
    },

    roomIconContainer: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.surface.selected,
      alignItems: 'center',
      justifyContent: 'center',
    },

    roomPhotoCountBadge: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 9,
      backgroundColor: theme.background.sunken,
    },

    photosScrollContent: {
      paddingRight: 4,
      gap: 10,
    },

    photoCard: {
      width: 126,
      height: 126,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: theme.surface.selected,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    photoImage: {
      width: '100%',
      height: '100%',
    },

    photoOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'flex-end',
      alignItems: 'flex-end',
      padding: 8,
      backgroundColor: 'rgba(0,0,0,0.08)',
    },

    zoomIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: 'rgba(0,0,0,0.48)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },

    loadingText: {
      marginTop: 13,
    },

    emptyState: {
      flexGrow: 1,
      minHeight: 300,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 28,
      paddingVertical: 45,
    },

    emptyIconContainer: {
      width: 88,
      height: 88,
      borderRadius: 27,
      backgroundColor: theme.surface.selected,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 20,
    },

    emptyStateTitle: {
      marginBottom: 10,
    },

    emptyStateText: {
      lineHeight: 22,
      maxWidth: 340,
    },

    retryButton: {
      marginTop: 22,
    },

    modal: {
      margin: 0,
    },

    modalContainer: {
      flex: 1,
      backgroundColor: '#000000',
    },

    modalHeader: {
      position: 'absolute',
      top: 48,
      left: 0,
      right: 0,
      zIndex: 10,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
    },

    modalCounterContainer: {
      minHeight: 38,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: 'rgba(255,255,255,0.15)',
      gap: 8,
    },

    closeButton: {
      width: 42,
      height: 42,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.18)',
    },

    fullSizeImage: {
      width: '100%',
      height: '100%',
    },
  });