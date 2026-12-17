import React, {
  useContext,
  useCallback,
  useState,
  useMemo,
} from 'react';

import { useFocusEffect } from '@react-navigation/native';

import {
  SafeAreaView,
  StyleSheet,
  StatusBar,
  ScrollView,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  FlatList,
  Alert,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  Share,
  Modal as RNModal,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { MaterialCommunityIcons, FontAwesome } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import ImageViewer from 'react-native-image-zoom-viewer';
import Modal from 'react-native-modal';
import { Image } from 'expo-image';
import CircularProgress from 'react-native-circular-progress-indicator';

import { useTheme } from '../../../theme';
import { AppText } from '../../../ui';

import userService from '../../../services/connection/userService';
import { AuthContext } from '../../../context/AuthContext';
import formatRoomTitle from '../../../utils/formatRoomTitle';
import { tSafe } from '../../../utils/tSafe';
import FeedbackModal from '../../../components/shared/Feedback';

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

const getAllTasksForCleaner = (cleaner) => {
  const allTasks = {};

  if (!cleaner?.checklist?.details) {
    return allTasks;
  }

  Object.keys(cleaner.checklist.details).forEach((roomName) => {
    const roomData = cleaner.checklist.details[roomName] || {};

    const photos = Array.isArray(roomData.photos)
      ? roomData.photos
      : [];

    const tasks = Array.isArray(roomData.tasks)
      ? roomData.tasks
      : [];

    if (photos.length === 0 && tasks.length === 0) {
      return;
    }

    const completedTasks = tasks.filter(
      (task) => task.value === true
    );

    const pendingTasks = tasks.filter(
      (task) => task.value === false
    );

    let roomStatus = 'not_started';

    if (
      completedTasks.length > 0 &&
      pendingTasks.length === 0
    ) {
      roomStatus = 'completed';
    } else if (
      completedTasks.length > 0 ||
      photos.length > 0
    ) {
      roomStatus = 'in_progress';
    }

    allTasks[roomName] = {
      photos,
      tasks: completedTasks,
      pending_tasks: pendingTasks,
      status: roomStatus,
      total_tasks: tasks.length,
      completed_tasks: completedTasks.length,
      ai_inspection: roomData.ai_inspection || null,
    };
  });

  return allTasks;
};

const getTotalPhotosForCleaner = (cleaner) => {
  let total = 0;

  if (!cleaner?.checklist?.details) {
    return total;
  }

  Object.values(cleaner.checklist.details).forEach((roomData) => {
    if (Array.isArray(roomData.photos)) {
      total += roomData.photos.length;
    }
  });

  return total;
};

const getCleanerProgressStatus = (cleaner) => {
  const allTasks = getAllTasksForCleaner(cleaner);
  const rooms = Object.values(allTasks);

  if (rooms.length === 0) {
    return 'not_started';
  }

  const completedRooms = rooms.filter(
    (room) => room.status === 'completed'
  ).length;

  if (completedRooms === rooms.length) {
    return 'completed';
  }

  if (completedRooms > 0) {
    return 'partially_completed';
  }

  return 'in_progress';
};

const getTranslatedProgressStatus = (status) => {
  switch (status) {
    case 'not_started':
      return tSafe('status_not_started', 'Not Started');

    case 'in_progress':
      return tSafe('status_in_progress', 'In Progress');

    case 'completed':
      return tSafe('status_completed', 'Completed');

    case 'partially_completed':
      return tSafe(
        'status_partially_completed',
        'Partially Completed'
      );

    default:
      return status;
  }
};

const getCleanlinessLabel = (score) => {
  if (score <= 35) {
    return tSafe(
      'needs_deep_cleaning',
      'Needs Deep Cleaning'
    );
  }

  if (score <= 40) {
    return tSafe(
      'requires_attention',
      'Requires Attention'
    );
  }

  return tSafe('very_clean', 'Very Clean');
};

const getCleanlinessColor = (score, theme) => {
  if (score <= 35) {
    return theme.status.error;
  }

  if (score <= 40) {
    return theme.status.warning;
  }

  return theme.status.success;
};

const getCleanlinessIcon = (score) => {
  if (score <= 35) {
    return 'times';
  }

  if (score <= 40) {
    return 'exclamation';
  }

  return 'check';
};

const formatGroupName = (group) => {
  if (!group) {
    return tSafe('group', 'Group');
  }

  const suffix = String(group).replace(/^group_/i, '');

  return `${tSafe('group', 'Group')} ${suffix.toUpperCase()}`;
};

const getImageUrl = (photo) => {
  if (typeof photo === 'string') {
    return photo;
  }

  return (
    photo?.img_url ||
    photo?.url ||
    photo?.uri ||
    ''
  );
};

// ─────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────

const AfterPhoto = ({
  scheduleId,
  schedule,
  onScroll,
  mode,
  isReviewMode = false,
}) => {
  const { theme, isDark } = useTheme();

  const styles = useMemo(
    () => createStyles(theme, isDark),
    [theme, isDark]
  );

  const { currentUserId } = useContext(AuthContext);

  const [isLoading, setIsLoading] = useState(false);
  const [assignedCleaners, setAssignedCleaners] = useState([]);

  const [isAfterModalVisible, setAfterModalVisible] =
    useState(false);

  const [currentImageIndex, setCurrentImageIndex] =
    useState(0);

  const [currentImages, setCurrentImages] = useState([]);

  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedRoom, setSelectedRoom] = useState('all');

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedRejectReason, setSelectedRejectReason] =
    useState(null);

  const [customRejectReason, setCustomRejectReason] =
    useState('');

  const [selectedCleanerId, setSelectedCleanerId] =
    useState(null);

  const [isFeedbackVisible, setFeedbackVisible] =
    useState(false);

  const [currentFeedbackTo, setCurrentFeedbackTo] =
    useState(null);
  const [currentFeedbackCleanerName, setCurrentFeedbackCleanerName] = 
    useState('');

  const [currentFeedbackCleanerAvatar, setCurrentFeedbackCleanerAvatar] =
    useState(null);
    

  const pan = useState(new Animated.ValueXY())[0];
  const overlayOpacity = useState(new Animated.Value(1))[0];

  const rejectReasons = useMemo(
    () => [
      tSafe('reject_reason_no_show', 'No Show'),
      tSafe('reject_reason_came_late', 'Came Late'),
      tSafe(
        'reject_reason_cleaning_concerns',
        'Cleaning Concerns'
      ),
      tSafe(
        'reject_reason_damaged_property',
        'Damaged Property'
      ),
      tSafe('reject_reason_other', 'Other'),
    ],
    []
  );

  // ───────────────────────────────────────────────────────────
  // Fetch data
  // ───────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    if (!scheduleId) {
      setAssignedCleaners([]);
      return;
    }

    try {
      setIsLoading(true);

      const response =
        await userService.getUpdatedImageUrls(scheduleId);

      const data = response?.data?.data;

      setAssignedCleaners(
        Array.isArray(data?.assignedTo)
          ? data.assignedTo
          : []
      );
    } catch (error) {
      console.error(
        'Error fetching after photos:',
        error
      );
    } finally {
      setIsLoading(false);
    }
  }, [scheduleId]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        if (!scheduleId) {
          setAssignedCleaners([]);
          return;
        }

        try {
          setIsLoading(true);

          const response =
            await userService.getUpdatedImageUrls(
              scheduleId
            );

          if (!active) {
            return;
          }

          const data = response?.data?.data;

          setAssignedCleaners(
            Array.isArray(data?.assignedTo)
              ? data.assignedTo
              : []
          );
        } catch (error) {
          if (active) {
            console.error(
              'Error fetching after photos:',
              error
            );
          }
        } finally {
          if (active) {
            setIsLoading(false);
          }
        }
      };

      load();

      return () => {
        active = false;
      };
    }, [scheduleId])
  );

  // ───────────────────────────────────────────────────────────
  // Review handlers
  // ───────────────────────────────────────────────────────────

  const handleApprove = async (cleanerId, cleanerName, cleanerAvatar) => {
    try {
      await userService.approveWork({
        scheduleId,
        cleanerId,
      });
      
      setCurrentFeedbackTo(cleanerId);
      setCurrentFeedbackCleanerName(cleanerName);
      setCurrentFeedbackCleanerAvatar(cleanerAvatar || null);
      setFeedbackVisible(true);

      await fetchData();
    } catch (error) {
      Alert.alert(
        tSafe('error', 'Error'),
        tSafe(
          'approval_failed',
          'Could not approve work.'
        )
      );
    }
  };

  // const handleFeedbackSubmit = async (feedback) => {
  //   try {
  //     const data = {
  //       scheduleId,
  //       cleanerId: currentFeedbackTo,
  //       ...feedback,
  //     };

  //     await userService.sendFeedback(data);

  //     Alert.alert(
  //       tSafe('thank_you', 'Thank You'),
  //       tSafe(
  //         'feedback_submitted',
  //         'Your feedback has been submitted!'
  //       )
  //     );

  //     setFeedbackVisible(false);
  //   } catch (error) {
  //     Alert.alert(
  //       tSafe('error', 'Error'),
  //       tSafe(
  //         'feedback_failed',
  //         'Failed to send feedback. Please try again.'
  //       )
  //     );
  //   }
  // };

  const handleFeedbackSubmit = async (feedback) => {
    console.log("1️⃣ Feedback submit handler started");
  
    try {
      const data = {
        scheduleId,
        cleanerId: currentFeedbackTo,
        ...feedback,
      };
  
      console.log("2️⃣ Feedback payload prepared");
  
      const response = await userService.sendFeedback(data);
  
      console.log("3️⃣ Feedback request completed:", response.status);
  
      Alert.alert(
        tSafe('thank_you', 'Thank You'),
        tSafe('feedback_submitted', 'Your feedback has been submitted!')
      );
  
      setFeedbackVisible(false);
  
    } catch (error) {
      console.log("4️⃣ Feedback submission failed:", error);
  
      Alert.alert(
        tSafe('error', 'Error'),
        error.response?.data?.detail ||
          tSafe('feedback_failed', 'Failed to send feedback. Please try again.')
      );
    }
  };

  const handleReject = (cleanerId) => {
    setSelectedCleanerId(cleanerId);
    setSelectedRejectReason(null);
    setCustomRejectReason('');
    setShowRejectModal(true);
  };

  const confirmReject = async () => {
    if (!selectedRejectReason) {
      Alert.alert(
        tSafe('error', 'Error'),
        tSafe(
          'please_select_reason',
          'Please select a reason for rejection.'
        )
      );

      return;
    }

    const isOther =
      selectedRejectReason ===
      tSafe('reject_reason_other', 'Other');

    const reason = isOther
      ? customRejectReason.trim()
      : selectedRejectReason;

    if (isOther && !reason) {
      Alert.alert(
        tSafe('error', 'Error'),
        tSafe(
          'describe_reason',
          'Please describe the reason for rejection.'
        )
      );

      return;
    }

    try {
      await userService.rejectWork({
        scheduleId,
        cleanerId: selectedCleanerId,
        reason,
      });

      Alert.alert(
        tSafe('success', 'Success'),
        tSafe('work_rejected', 'Work rejected.')
      );

      await fetchData();
    } catch (error) {
      Alert.alert(
        tSafe('error', 'Error'),
        tSafe(
          'reject_failed',
          'Could not reject work.'
        )
      );
    } finally {
      setShowRejectModal(false);
      setSelectedRejectReason(null);
      setCustomRejectReason('');
      setSelectedCleanerId(null);
    }
  };

  // ───────────────────────────────────────────────────────────
  // Group and room filters
  // ───────────────────────────────────────────────────────────

  const getGroups = () => {
    const groups = new Set(
      assignedCleaners
        .map((cleaner) => cleaner.group)
        .filter(Boolean)
    );

    return ['all', ...Array.from(groups)];
  };

  const getFilteredCleaners = () => {
    if (selectedGroup === 'all') {
      return assignedCleaners;
    }

    return assignedCleaners.filter(
      (cleaner) => cleaner.group === selectedGroup
    );
  };

  const getAllRooms = () => {
    const rooms = new Set();

    getFilteredCleaners().forEach((cleaner) => {
      const allTasks = getAllTasksForCleaner(cleaner);

      Object.keys(allTasks).forEach((room) => {
        const roomData = allTasks[room];

        if (
          roomData.photos?.length > 0 ||
          roomData.tasks?.length > 0
        ) {
          rooms.add(room);
        }
      });
    });

    return ['all', ...Array.from(rooms)];
  };

  const invertPercentage = (score) => {
    const numericScore = Number(score) || 0;

    return Math.max(
      0,
      Math.min(100, 100 - numericScore * 10)
    );
  };

  const getTotalPhotosForGroup = (group) => {
    const cleaners =
      group === 'all'
        ? assignedCleaners
        : assignedCleaners.filter(
            (cleaner) => cleaner.group === group
          );

    return cleaners.reduce(
      (total, cleaner) =>
        total + getTotalPhotosForCleaner(cleaner),
      0
    );
  };

  // ───────────────────────────────────────────────────────────
  // Image viewer
  // ───────────────────────────────────────────────────────────

  // const openImageViewer = (
  //   images,
  //   index,
  //   category
  // ) => {
  //   pan.setValue({ x: 0, y: 0 });
  //   overlayOpacity.setValue(1);

  //   const formattedImages = images
  //     .map((photo) => {
  //       const cleanliness = photo?.cleanliness || {};
  //       const individualScore =
  //         cleanliness.individual_overall || 0;

  //       const score = invertPercentage(individualScore);
  //       const status = getCleanlinessLabel(score);

  //       const originalUrl = getImageUrl(photo);

  //       const imageUrl =
  //         status ===
  //         tSafe('very_clean', 'Very Clean')
  //           ? originalUrl
  //           : cleanliness.heatmap_url || originalUrl;

  //       if (!imageUrl) {
  //         return null;
  //       }

  //       return {
  //         url: imageUrl,
  //         cleanliness,
  //         props: {
  //           source: {
  //             uri: imageUrl,
  //           },
  //         },
  //         category,
  //       };
  //     })
  //     .filter(Boolean);

  //   if (formattedImages.length === 0) {
  //     return;
  //   }

  //   setCurrentImages(formattedImages);

  //   setCurrentImageIndex(
  //     Math.max(
  //       0,
  //       Math.min(index, formattedImages.length - 1)
  //     )
  //   );

  //   setAfterModalVisible(true);
  // };

  const openImageViewer = (
    images,
    index,
    category,
    roomAiInspection = null
  ) => {
    pan.setValue({ x: 0, y: 0 });
    overlayOpacity.setValue(1);

    const allDamaged = Array.isArray(roomAiInspection?.damaged_items)
      ? roomAiInspection.damaged_items
      : [];
    const allMissing = Array.isArray(roomAiInspection?.missing_items)
      ? roomAiInspection.missing_items
      : [];

    const formattedImages = images
      .map((photo) => {
        const cleanliness = photo?.cleanliness || {};
        const individualScore =
          cleanliness.individual_overall || 0;

        const score = invertPercentage(individualScore);
        const status = getCleanlinessLabel(score);

        const originalUrl = getImageUrl(photo);

        const imageUrl =
          status ===
          tSafe('very_clean', 'Very Clean')
            ? originalUrl
            : cleanliness.heatmap_url || originalUrl;

        if (!imageUrl) {
          return null;
        }

        const damageBoxes = allDamaged
          .filter(
            (d) =>
              (d.photo_url === originalUrl || d.photo_url === imageUrl) &&
              Array.isArray(d.box_2d) &&
              d.box_2d.length === 4
          )
          .map((d) => ({
            box_2d: d.box_2d,
            label: d.item,
            color: '#EF4444',
            bg: 'rgba(239, 68, 68, 0.18)',
          }));

        const missingBoxes = allMissing
          .filter(
            (m) =>
              (m.baseline_photo_url === originalUrl ||
                m.baseline_photo_url === imageUrl) &&
              Array.isArray(m.box_2d) &&
              m.box_2d.length === 4
          )
          .map((m) => ({
            box_2d: m.box_2d,
            label: `Missing: ${m.item}`,
            color: '#7C3AED',
            bg: 'rgba(124, 58, 237, 0.18)',
          }));

        return {
          url: imageUrl,
          cleanliness,
          boxes: [...damageBoxes, ...missingBoxes],
          props: {
            source: {
              uri: imageUrl,
            },
          },
          category,
        };
      })
      .filter(Boolean);

    if (formattedImages.length === 0) {
      return;
    }

    setCurrentImages(formattedImages);

    setCurrentImageIndex(
      Math.max(
        0,
        Math.min(index, formattedImages.length - 1)
      )
    );

    setAfterModalVisible(true);
  };


  // ───────────────────────────────────────────────────────────
  // Group tabs
  // ───────────────────────────────────────────────────────────

  const renderGroupTabs = () => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.groupTabsContainer}
      contentContainerStyle={styles.groupTabsContent}
    >
      {getGroups().map((group) => {
        const photoCount =
          getTotalPhotosForGroup(group);

        if (photoCount === 0 && group !== 'all') {
          return null;
        }

        const displayName =
          group === 'all'
            ? tSafe('all_groups', 'All Groups')
            : formatGroupName(group);

        const isSelected = selectedGroup === group;

        return (
          <TouchableOpacity
            key={group}
            accessibilityRole="button"
            accessibilityState={{
              selected: isSelected,
            }}
            style={[
              styles.groupTab,
              isSelected && styles.groupTabActive,
            ]}
            onPress={() => {
              setSelectedGroup(group);
              setSelectedRoom('all');
            }}
          >
            <AppText
              style={[
                styles.groupTabText,
                isSelected &&
                  styles.groupTabTextActive,
              ]}
            >
              {displayName}
            </AppText>

            <View
              style={[
                styles.groupBadge,
                isSelected &&
                  styles.groupBadgeActive,
              ]}
            >
              <AppText
                style={[
                  styles.groupBadgeText,
                  isSelected &&
                    styles.groupBadgeTextActive,
                ]}
              >
                {photoCount}
              </AppText>
            </View>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  // ───────────────────────────────────────────────────────────
  // Room filters
  // ───────────────────────────────────────────────────────────

  const renderRoomFilter = () => {
    const rooms = getAllRooms();

    if (rooms.length <= 1) {
      return null;
    }

    return (
      <View style={styles.roomFilterSection}>
        <AppText
          variant="label"
          color={theme.text.secondary}
          style={styles.roomFilterTitle}
        >
          {tSafe('filter_by_room', 'Filter by Room')}
        </AppText>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.roomFilterContainer}
          contentContainerStyle={styles.roomFilterContent}
        >
          {rooms.map((room) => {
            const isSelected = selectedRoom === room;

            return (
              <TouchableOpacity
                key={room}
                accessibilityRole="button"
                accessibilityState={{
                  selected: isSelected,
                }}
                style={[
                  styles.roomFilterTab,
                  isSelected &&
                    styles.roomFilterTabActive,
                ]}
                onPress={() => setSelectedRoom(room)}
              >
                <AppText
                  style={[
                    styles.roomFilterText,
                    isSelected &&
                      styles.roomFilterTextActive,
                  ]}
                >
                  {room === 'all'
                    ? tSafe('all_rooms', 'All Rooms')
                    : formatRoomTitle(room)}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  // ───────────────────────────────────────────────────────────
  // Room section
  // ───────────────────────────────────────────────────────────

  const renderRoomSection = (
    cleaner,
    roomName,
    roomData
  ) => {
    if (!roomData) {
      return null;
    }

    const photos = Array.isArray(roomData.photos)
      ? roomData.photos
      : [];

    const completedTasks = Array.isArray(roomData.tasks)
      ? roomData.tasks
      : [];

    const hasPhotos = photos.length > 0;
    const hasTasks = completedTasks.length > 0;
    const hasProgress = hasPhotos || hasTasks;

    const aiInspection = roomData.ai_inspection || null;

    if (!hasProgress) {
      return (
        <View
          key={roomName}
          style={styles.roomSection}
        >
          <View style={styles.roomHeader}>
            <AppText
              variant="subtitle"
              style={styles.roomTitle}
            >
              {formatRoomTitle(roomName)}
            </AppText>

            <View style={styles.notStartedBadge}>
              <AppText
                style={styles.notStartedBadgeText}
              >
                {tSafe(
                  'not_started',
                  'Not Started'
                )}
              </AppText>
            </View>
          </View>

          <View style={styles.placeholderContainer}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={28}
              color={theme.icon.muted}
            />

            <AppText
              color={theme.text.secondary}
              style={styles.placeholderText}
            >
              {tSafe(
                'no_updates_yet',
                'Cleaner has not started this room yet'
              )}
            </AppText>
          </View>
        </View>
      );
    }

    const photoCount = photos.length;

    const photoLabel =
      photoCount === 1
        ? tSafe('photo', 'photo')
        : tSafe('photos', 'photos');

    return (
      <View
        key={roomName}
        style={styles.roomSection}
      >
        <View style={styles.roomHeader}>
          <AppText
            variant="subtitle"
            style={styles.roomTitle}
          >
            {formatRoomTitle(roomName)}
          </AppText>

          <AppText
            variant="caption"
            color={theme.text.secondary}
            style={styles.roomPhotoCount}
          >
            {photoCount} {photoLabel}
          </AppText>
        </View>

        {hasPhotos && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.photosScrollView}
            contentContainerStyle={
              styles.photosScrollContent
            }
          >
            {photos.map((photo, photoIndex) => {
              const imageUrl = getImageUrl(photo);

              if (!imageUrl) {
                return null;
              }

              const cleanliness =
                photo?.cleanliness || {};

              const score = invertPercentage(
                cleanliness.individual_overall || 0
              );

              const statusColor =
                getCleanlinessColor(score, theme);

              return (
                <TouchableOpacity
                key={
                  photo?._id ||
                  photo?.id ||
                  `${roomName}-photo-${photoIndex}`
                }
                accessibilityRole="imagebutton"
                accessibilityLabel={tSafe(
                  'view_cleaning_photo',
                  'View cleaning photo'
                )}
                style={styles.photoCard}
                onPress={() =>
                  openImageViewer(
                    photos,
                    photoIndex,
                    roomName,
                    aiInspection
                  )
                }
              >
                <Image
                  source={{ uri: imageUrl }}
                  style={styles.photoImage}
                  contentFit="cover"
                  transition={250}
                />

                {/* Red Damaged Item Bounding Boxes on Thumbnail */}
                {(aiInspection?.damaged_items || [])
                  .filter(
                    (d) =>
                      d.photo_url === imageUrl &&
                      Array.isArray(d.box_2d) &&
                      d.box_2d.length === 4
                  )
                  .map((dmg, dIdx) => (
                    <View
                      key={`host-thumb-dmg-${dIdx}`}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: `${dmg.box_2d[0] / 10}%`,
                        left: `${dmg.box_2d[1] / 10}%`,
                        height: `${(dmg.box_2d[2] - dmg.box_2d[0]) / 10}%`,
                        width: `${(dmg.box_2d[3] - dmg.box_2d[1]) / 10}%`,
                        borderWidth: 2,
                        borderColor: '#EF4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.16)',
                        borderRadius: 4,
                      }}
                    />
                  ))}


                  <View
                    style={[
                      styles.cleanlinessBadge,
                      {
                        backgroundColor: statusColor,
                      },
                    ]}
                  >
                    <FontAwesome
                      name={getCleanlinessIcon(score)}
                      size={13}
                      color={theme.text.inverse}
                    />
                  </View>

                  <View style={styles.photoOverlay}>
                    <MaterialCommunityIcons
                      name="magnify-plus-outline"
                      size={22}
                      color="#FFFFFF"
                    />
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

                {/* 👇 LIVE AI QUALITY INSPECTION VERDICT FOR HOST */}
                {aiInspection?.status === 'pending' && hasPhotos && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              padding: 12,
              marginBottom: 12,
              borderRadius: 12,
              backgroundColor: theme.brand.primaryLight,
              borderWidth: 1,
              borderColor: theme.brand.primary,
            }}
          >
            <ActivityIndicator size="small" color={theme.brand.primary} />
            <AppText
              style={{
                marginLeft: 10,
                fontSize: 12,
                fontWeight: '600',
                color: theme.brand.primary,
              }}
            >
              AI Quality Inspector is analyzing these photos...
            </AppText>
          </View>
        )}

        {aiInspection?.status === 'completed' && (
          <View
            style={{
              padding: 13,
              marginBottom: 12,
              borderRadius: 12,
              backgroundColor: aiInspection.passed
                ? `${theme.status.success}12`
                : `${theme.status.error}12`,
              borderWidth: 1,
              borderColor: aiInspection.passed
                ? theme.status.success
                : theme.status.error,
            }}
          >
            {/* Header Row: AI Verified / Flagged + Score Pill */}
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 6,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialCommunityIcons
                  name={
                    aiInspection.passed
                      ? 'check-decagram'
                      : 'alert-decagram'
                  }
                  size={18}
                  color={
                    aiInspection.passed
                      ? theme.status.success
                      : theme.status.error
                  }
                />
                <AppText
                  style={{
                    marginLeft: 6,
                    fontSize: 13,
                    fontWeight: '800',
                    color: aiInspection.passed
                      ? theme.status.success
                      : theme.status.error,
                  }}
                >
                  {aiInspection.passed
                    ? 'AI Quality Verified'
                    : 'AI Flagged Issues'}
                </AppText>
              </View>

              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  borderRadius: 8,
                  backgroundColor: aiInspection.passed
                    ? theme.status.success
                    : theme.status.error,
                }}
              >
                <AppText
                  style={{
                    color: '#FFFFFF',
                    fontSize: 11,
                    fontWeight: '800',
                  }}
                >
                  {aiInspection.cleanliness_score}/10
                </AppText>
              </View>
            </View>

            {/* Summary */}
            {!!aiInspection.summary && (
              <AppText
                style={{
                  fontSize: 12.5,
                  lineHeight: 18,
                  color: theme.text.primary,
                  marginBottom:
                    aiInspection.flagged_issues?.length > 0 ? 8 : 0,
                }}
              >
                {aiInspection.summary}
              </AppText>
            )}

            {/* Flagged Issues List (if failed) */}
            {Array.isArray(aiInspection.flagged_issues) &&
              aiInspection.flagged_issues.length > 0 && (
                <View style={{ marginTop: 2 }}>
                  {aiInspection.flagged_issues.map((issue, idx) => (
                    <AppText
                      key={`host-flag-${idx}`}
                      style={{
                        fontSize: 12,
                        lineHeight: 17,
                        color: theme.status.error,
                        marginBottom: 2,
                      }}
                    >
                      • {issue}
                    </AppText>
                  ))}
                </View>
              )}
          </View>
        )}
                {/* 👇 HOST PROPERTY DAMAGE FLAGGED CARD */}
                {Array.isArray(aiInspection?.damaged_items) &&
          aiInspection.damaged_items.length > 0 && (
            <View
              style={{
                padding: 13,
                marginBottom: 12,
                borderRadius: 12,
                backgroundColor: `${theme.status.warning}14`,
                borderWidth: 1,
                borderColor: theme.status.warning,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <MaterialCommunityIcons
                  name="alert-circle"
                  size={18}
                  color={theme.status.warning}
                />
                <AppText
                  style={{
                    marginLeft: 6,
                    fontSize: 13.5,
                    fontWeight: '800',
                    color: theme.status.warning,
                  }}
                >
                  Property Damage Flagged ({aiInspection.damaged_items.length})
                </AppText>
              </View>

              {aiInspection.damaged_items.map((damage, dIdx) => (
                <View
                  key={`host-dmg-${dIdx}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: theme.card.background,
                    borderRadius: 10,
                    padding: 9,
                    marginBottom:
                      dIdx < aiInspection.damaged_items.length - 1 ? 8 : 0,
                    borderWidth: 1,
                    borderColor: theme.card.border,
                  }}
                >
                  {!!damage.photo_url && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => {
                        const targetIdx = photos.findIndex(
                          (p) => getImageUrl(p) === damage.photo_url
                        );
                        openImageViewer(
                          photos.length > 0
                            ? photos
                            : [{ img_url: damage.photo_url }],
                          targetIdx >= 0 ? targetIdx : 0,
                          roomName,
                          aiInspection
                        );
                      }}
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 8,
                        overflow: 'hidden',
                        marginRight: 10,
                        position: 'relative',
                      }}
                    >
                      <Image
                        source={{ uri: damage.photo_url }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                      {damage.box_2d?.length === 4 && (
                        <View
                          pointerEvents="none"
                          style={{
                            position: 'absolute',
                            top: `${damage.box_2d[0] / 10}%`,
                            left: `${damage.box_2d[1] / 10}%`,
                            height: `${(damage.box_2d[2] - damage.box_2d[0]) / 10}%`,
                            width: `${(damage.box_2d[3] - damage.box_2d[1]) / 10}%`,
                            borderWidth: 2,
                            borderColor: '#EF4444',
                            backgroundColor: 'rgba(239, 68, 68, 0.18)',
                            borderRadius: 3,
                          }}
                        />
                      )}
                    </TouchableOpacity>
                  )}

                  <View style={{ flex: 1 }}>
                    <AppText
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: theme.text.primary,
                      }}
                    >
                      {damage.item} • {damage.damage_type}
                    </AppText>
                    <AppText
                      style={{
                        fontSize: 12,
                        lineHeight: 17,
                        color: theme.text.secondary,
                        marginTop: 2,
                      }}
                    >
                      {damage.description}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          )}

        {/* 👇 HOST MISSING ITEMS & BASELINE PROOF CARD */}
        {Array.isArray(aiInspection?.missing_items) &&
          aiInspection.missing_items.length > 0 && (
            <View
              style={{
                padding: 13,
                marginBottom: 12,
                borderRadius: 12,
                backgroundColor: '#7C3AED15',
                borderWidth: 1,
                borderColor: '#7C3AED',
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={18}
                  color="#7C3AED"
                />
                <AppText
                  style={{
                    marginLeft: 6,
                    fontSize: 13.5,
                    fontWeight: '800',
                    color: '#7C3AED',
                  }}
                >
                  Missing Items Detected ({aiInspection.missing_items.length})
                </AppText>
              </View>

              {aiInspection.missing_items.map((missing, mIdx) => (
                <View
                  key={`host-miss-${mIdx}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: theme.card.background,
                    borderRadius: 10,
                    padding: 9,
                    marginBottom:
                      mIdx < aiInspection.missing_items.length - 1 ? 8 : 0,
                    borderWidth: 1,
                    borderColor: theme.card.border,
                  }}
                >
                  {!!missing.baseline_photo_url && (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() =>
                        openImageViewer(
                          [{ img_url: missing.baseline_photo_url }],
                          0,
                          roomName,
                          aiInspection
                        )
                      }
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: 8,
                        overflow: 'hidden',
                        marginRight: 10,
                        position: 'relative',
                      }}
                    >
                      <Image
                        source={{ uri: missing.baseline_photo_url }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                      {missing.box_2d?.length === 4 && (
                        <View
                          pointerEvents="none"
                          style={{
                            position: 'absolute',
                            top: `${missing.box_2d[0] / 10}%`,
                            left: `${missing.box_2d[1] / 10}%`,
                            height: `${(missing.box_2d[2] - missing.box_2d[0]) / 10}%`,
                            width: `${(missing.box_2d[3] - missing.box_2d[1]) / 10}%`,
                            borderWidth: 2,
                            borderColor: '#7C3AED',
                            backgroundColor: 'rgba(124, 58, 237, 0.18)',
                            borderRadius: 3,
                          }}
                        />
                      )}
                      <View
                        style={{
                          position: 'absolute',
                          bottom: 2,
                          left: 2,
                          right: 2,
                          backgroundColor: 'rgba(0,0,0,0.7)',
                          paddingVertical: 1,
                          borderRadius: 3,
                        }}
                      >
                        <AppText
                          style={{
                            color: '#FFFFFF',
                            fontSize: 8.5,
                            fontWeight: '700',
                            textAlign: 'center',
                          }}
                        >
                          Baseline
                        </AppText>
                      </View>
                    </TouchableOpacity>
                  )}

                  <View style={{ flex: 1 }}>
                    <AppText
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: theme.text.primary,
                      }}
                    >
                      {missing.item}
                    </AppText>
                    <AppText
                      style={{
                        fontSize: 12,
                        lineHeight: 17,
                        color: theme.text.secondary,
                        marginTop: 2,
                      }}
                    >
                      {missing.description}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          )}

        {hasTasks && (
          <View style={styles.tasksContainer}>
            <AppText
              variant="label"
              style={styles.tasksTitle}
            >
              {tSafe(
                'completed_tasks',
                'Completed Tasks'
              )}
            </AppText>

            <FlatList
              data={completedTasks}
              renderItem={({ item, index }) => (
                <View
                  key={
                    item?.id ||
                    `task-${index}`
                  }
                  style={styles.taskContainer}
                >
                  <FontAwesome
                    name={
                      item.value
                        ? 'check'
                        : 'times'
                    }
                    size={12}
                    color={
                      item.value
                        ? theme.status.success
                        : theme.status.error
                    }
                  />

                  <AppText
                    style={styles.taskText}
                  >
                    {item.label}
                  </AppText>
                </View>
              )}
              keyExtractor={(item, index) =>
                item?.id
                  ? String(item.id)
                  : `task-${index}`
              }
              numColumns={2}
              columnWrapperStyle={
                styles.columnWrapper
              }
              scrollEnabled={false}
              ListEmptyComponent={
                <View
                  style={styles.noTasksContainer}
                >
                  <MaterialCommunityIcons
                    name="clipboard-list-outline"
                    size={36}
                    color={theme.icon.muted}
                  />

                  <AppText
                    color={theme.text.secondary}
                    style={styles.noTasksText}
                  >
                    {tSafe(
                      'no_tasks_assigned',
                      'No tasks assigned'
                    )}
                  </AppText>
                </View>
              }
            />
          </View>
        )}
      </View>
    );
  };

  // ───────────────────────────────────────────────────────────
  // Cleanliness analysis
  // ───────────────────────────────────────────────────────────

  const renderCleanlinessAnalysis = () => {
    const currentImage =
      currentImages[currentImageIndex];

    if (!currentImage?.cleanliness) {
      return null;
    }

    const cleanlinessData =
      currentImage.cleanliness;

    const individualOverall =
      cleanlinessData.individual_overall || 0;

    const invertedIndividualScore =
      invertPercentage(individualOverall);

    const category = currentImage.category;

    const categoryPhotos = getFilteredCleaners().flatMap(
      (cleaner) => {
        const allTasks =
          getAllTasksForCleaner(cleaner);

        return allTasks[category]?.photos || [];
      }
    );

    const categoryTotal = categoryPhotos.reduce(
      (sum, photo) =>
        sum +
        (photo?.cleanliness?.individual_overall || 0),
      0
    );

    const categoryAverage =
      categoryPhotos.length > 0
        ? categoryTotal / categoryPhotos.length
        : 0;

    const invertedCategoryScore =
      invertPercentage(categoryAverage);

    const translateFactor = (factor) => {
      const map = {
        dust: tSafe('factor_dust', 'Dust'),
        streaks: tSafe(
          'factor_streaks',
          'Streaks'
        ),
        spots: tSafe('factor_spots', 'Spots'),
        debris: tSafe('factor_debris', 'Debris'),
        shine: tSafe('factor_shine', 'Shine'),
        organization: tSafe(
          'factor_organization',
          'Organization'
        ),
        smell: tSafe('factor_smell', 'Smell'),
        stains: tSafe('factor_stains', 'Stains'),
        cleanliness: tSafe(
          'factor_cleanliness',
          'Cleanliness'
        ),
        general: tSafe('factor_general', 'General'),
      };

      return (
        map[factor] ||
        String(factor)
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (letter) =>
            letter.toUpperCase()
          )
      );
    };

    const individualColor =
      getCleanlinessColor(
        invertedIndividualScore,
        theme
      );

    return (
      <View style={styles.analysisContainer}>
        <View style={styles.dragHandle} />

        <View style={styles.cleanlinessDetails}>
          <AppText
            style={styles.detailHeader}
          >
            {tSafe(
              'cleanliness_analysis',
              'CLEANLINESS ANALYSIS'
            )}
          </AppText>

          <View style={styles.scoreSection}>
            <AppText
              style={styles.sectionTitle}
            >
              {tSafe('this_photo', 'THIS PHOTO')}
            </AppText>

            <View style={styles.scoreRow}>
              <View
                style={styles.scoreTextContainer}
              >
                <AppText
                  style={styles.percentageText}
                >
                  {invertedIndividualScore.toFixed(0)}%
                </AppText>

                <AppText
                  style={[
                    styles.analysisStatusText,
                    { color: individualColor },
                  ]}
                >
                  {getCleanlinessLabel(
                    invertedIndividualScore
                  )}
                </AppText>
              </View>

              <CircularProgress
                value={invertedIndividualScore}
                radius={38}
                activeStrokeColor={individualColor}
                inActiveStrokeColor={
                  isDark ? '#354154' : '#D8E0EA'
                }
                maxValue={100}
                duration={700}
                valueSuffix="%"
                titleColor="#FFFFFF"
                valueColor="#FFFFFF"
              />
            </View>
          </View>

          <View style={styles.categoryAverage}>
            <AppText
              style={styles.sectionTitle}
            >
              {tSafe(
                'room_average',
                'ROOM AVERAGE'
              )}
            </AppText>

            <View style={styles.categoryAverageRow}>
              <AppText
                style={styles.categoryAverageText}
              >
                {invertedCategoryScore.toFixed(0)}%
              </AppText>

              <AppText
                style={styles.categoryAverageCaption}
              >
                {formatRoomTitle(category || '')}
              </AppText>
            </View>
          </View>

          <AppText
            style={styles.sectionTitle}
          >
            {tSafe('main_issues', 'MAIN ISSUES')}
          </AppText>

          <View style={styles.factorsContainer}>
            {Object.entries(
              cleanlinessData.scores || {}
            )
              .sort(
                ([, a], [, b]) =>
                  Number(b) - Number(a)
              )
              .slice(0, 3)
              .map(([factor, score]) => {
                const factorScore =
                  invertPercentage(score);

                return (
                  <View
                    key={factor}
                    style={styles.factorItem}
                  >
                    <AppText
                      style={styles.factorName}
                    >
                      {translateFactor(factor)}
                    </AppText>

                    <AppText
                      style={[
                        styles.factorScore,
                        {
                          color: getCleanlinessColor(
                            factorScore,
                            theme
                          ),
                        },
                      ]}
                    >
                      {factorScore.toFixed(0)}%
                    </AppText>
                  </View>
                );
              })}
          </View>
        </View>
      </View>
    );
  };

  // ───────────────────────────────────────────────────────────
  // Cleaner cards
  // ───────────────────────────────────────────────────────────

  const renderCleanerCard = (cleaner, index) => {
    const allTasks =
      getAllTasksForCleaner(cleaner);

    const totalPhotos =
      getTotalPhotosForCleaner(cleaner);

    const progressStatus =
      getCleanerProgressStatus(cleaner);

    const hasAnyData = Object.values(allTasks).some(
      (room) =>
        room.photos?.length > 0 ||
        room.tasks?.length > 0
    );

    if (!hasAnyData) {
      return null;
    }

    const roomsToShow =
      selectedRoom === 'all'
        ? Object.entries(allTasks)
        : [
            [
              selectedRoom,
              allTasks[selectedRoom],
            ],
          ].filter(
            ([, data]) =>
              data?.photos?.length ||
              data?.tasks?.length
          );

    if (roomsToShow.length === 0) {
      return null;
    }

    const translatedStatus =
      getTranslatedProgressStatus(progressStatus);

    const groupDisplay =
      formatGroupName(cleaner.group);

    const cleanerStatus = String(
      cleaner.status || ''
    ).toLowerCase();

    const isPending =
      cleanerStatus === 'pending_review';

    const isApproved =
      cleanerStatus === 'approved';

    const isRejected = [
      'uncompleted',
      'rejected',
      'cancelled',
    ].includes(cleanerStatus);

    return (
      <Animatable.View
        key={`${cleaner.cleanerId || cleaner._id || index}`}
        style={styles.cleanerCard}
        animation="fadeInUp"
        duration={400}
        delay={Math.min(index * 100, 400)}
      >
        <View style={styles.cleanerHeader}>
          <View style={styles.cleanerInfo}>
            <Image
              source={
                cleaner.avatar
                  ? { uri: cleaner.avatar }
                  : undefined
              }
              style={styles.cleanerAvatar}
              contentFit="cover"
              transition={200}
            />

            <View style={styles.cleanerDetails}>
              <AppText
                variant="subtitle"
                style={styles.cleanerName}
              >
                {`${cleaner.firstname || ''} ${
                  cleaner.lastname || ''
                }`.trim() ||
                  tSafe(
                    'cleaner',
                    'Cleaner'
                  )}
              </AppText>

              <View style={styles.cleanerMeta}>
                <AppText
                  style={styles.cleanerGroup}
                >
                  {groupDisplay}
                </AppText>

                <View
                  style={[
                    styles.statusBadge,
                    progressStatus === 'completed' &&
                      styles.statusCompleted,
                    progressStatus === 'in_progress' &&
                      styles.statusInProgress,
                    progressStatus ===
                      'partially_completed' &&
                      styles.statusPartiallyCompleted,
                  ]}
                >
                  <AppText
                    style={[
                      styles.statusText,
                      progressStatus !== 'not_started' &&
                        styles.statusTextOnColor,
                    ]}
                  >
                    {translatedStatus}
                  </AppText>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.photoCountBadge}>
            <MaterialCommunityIcons
              name="camera-outline"
              size={16}
              color={theme.text.inverse}
            />

            <AppText
              style={styles.photoCountText}
            >
              {totalPhotos}
            </AppText>
          </View>
        </View>

        <View style={styles.roomsContainer}>
          {roomsToShow.map(([roomName, roomData]) =>
            renderRoomSection(
              cleaner,
              roomName,
              roomData
            )
          )}
        </View>

        {isReviewMode && (
          <View style={styles.cleanerActions}>
            {isPending ? (
              <>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.actionButton,
                    styles.rejectButtonSmall,
                  ]}
                  onPress={() =>
                    handleReject(cleaner.cleanerId)
                  }
                >
                  <MaterialCommunityIcons
                    name="close-circle-outline"
                    size={16}
                    color="#FFFFFF"
                  />

                  <AppText
                    style={styles.actionButtonText}
                  >
                    {tSafe('reject', 'Reject')}
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.actionButton,
                    styles.approveButtonSmall,
                  ]}
                  onPress={() =>
                    handleApprove(
                      cleaner.cleanerId,
                      `${cleaner.firstname || ''} ${cleaner.lastname || ''}`.trim(),
                      cleaner.avatar
                    )
                  }
                >
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={16}
                    color="#FFFFFF"
                  />

                  <AppText
                    style={styles.actionButtonText}
                  >
                    {tSafe('approve', 'Approve')}
                  </AppText>
                </TouchableOpacity>
              </>
            ) : (
              <View
                style={[
                  styles.reviewStatusContainer,
                  isApproved
                    ? styles.approvedStatus
                    : styles.rejectedStatus,
                ]}
              >
                <MaterialCommunityIcons
                  name={
                    isApproved
                      ? 'check-circle-outline'
                      : 'alert-circle-outline'
                  }
                  size={17}
                  color={
                    isApproved
                      ? theme.status.success
                      : theme.status.error
                  }
                />

                <AppText
                  style={[
                    styles.reviewStatusText,
                    {
                      color: isApproved
                        ? theme.status.success
                        : theme.status.error,
                    },
                  ]}
                >
                  {isApproved
                    ? tSafe('approved', 'Approved')
                    : isRejected
                    ? tSafe('rejected', 'Rejected')
                    : tSafe(
                        'review_status_pending',
                        'Awaiting Review'
                      )}
                </AppText>
              </View>
            )}
          </View>
        )}
      </Animatable.View>
    );
  };

  // ───────────────────────────────────────────────────────────
  // Empty state
  // ───────────────────────────────────────────────────────────

  const renderEmptyState = (type = 'general') => {
    const messages = {
      general: {
        icon: 'camera-off-outline',
        title: tSafe(
          'no_after_photos_title',
          'No After Photos Yet'
        ),
        message: tSafe(
          'no_after_photos_message',
          'After photos and completed tasks will appear here once cleaners complete their work.'
        ),
      },

      group: {
        icon: 'account-group-outline',
        title: tSafe(
          'no_photos_in_group_title',
          'No Photos in This Group'
        ),
        message: tSafe(
          'no_photos_in_group_message',
          'The selected group has no after photos or completed tasks yet.'
        ),
      },

      room: {
        icon: 'door-closed',
        title: tSafe(
          'no_photos_in_room_title',
          'No Photos in This Room'
        ),
        message: tSafe(
          'no_photos_in_room_message',
          'The selected room has no after photos or completed tasks yet.'
        ),
      },
    };

    const { icon, title, message } =
      messages[type] || messages.general;

    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyStateIcon}>
          <MaterialCommunityIcons
            name={icon}
            size={42}
            color={theme.brand.primary}
          />
        </View>

        <AppText
          variant="heading"
          style={styles.emptyStateTitle}
        >
          {title}
        </AppText>

        <AppText
          color={theme.text.secondary}
          style={styles.emptyStateText}
        >
          {message}
        </AppText>
      </View>
    );
  };

  const filteredCleaners = getFilteredCleaners();

  const visibleCleaners = filteredCleaners.filter(
    (cleaner) => {
      const allTasks =
        getAllTasksForCleaner(cleaner);

      const hasData = Object.values(allTasks).some(
        (room) =>
          room.photos?.length > 0 ||
          room.tasks?.length > 0
      );

      if (!hasData) {
        return false;
      }

      if (selectedRoom === 'all') {
        return true;
      }

      const room = allTasks[selectedRoom];

      return Boolean(
        room?.photos?.length ||
        room?.tasks?.length
      );
    }
  );

  // ───────────────────────────────────────────────────────────
  // Main render
  // ───────────────────────────────────────────────────────────

  const allClaimItems = useMemo(() => {
    const items = [];
    assignedCleaners.forEach((cleaner) => {
      const cleanerName =
        `${cleaner.firstname || ''} ${cleaner.lastname || ''}`.trim() ||
        'Assigned Cleaner';
      const details = cleaner?.checklist?.details || {};
      Object.entries(details).forEach(([roomKey, roomData]) => {
        const insp = roomData?.ai_inspection || {};
        const roomTitle = formatRoomTitle(roomKey);

        (insp.damaged_items || []).forEach((dmg) => {
          items.push({
            type: 'Property Damage',
            room: roomTitle,
            item: dmg.item,
            detail: `${dmg.damage_type} (${dmg.severity?.toUpperCase() || 'MEDIUM'})`,
            description: dmg.description,
            photoUrl: dmg.photo_url,
            cleanerName,
          });
        });

        (insp.missing_items || []).forEach((miss) => {
          items.push({
            type: 'Missing Item',
            room: roomTitle,
            item: miss.item,
            detail: `Missing (${miss.severity?.toUpperCase() || 'MEDIUM'})`,
            description: miss.description,
            photoUrl: miss.baseline_photo_url,
            cleanerName,
          });
        });
      });
    });
    return items;
  }, [assignedCleaners]);

  const handleShareAirCoverClaim = async () => {
    const propertyName =
      schedule?.schedule?.apartment_name || 'Short-Term Rental Property';
    const cleaningDate =
      schedule?.schedule?.cleaning_date || new Date().toISOString().slice(0, 10);

    const lines = [
      `AIRBNB AIRCOVER / DAMAGE & MISSING INVENTORY CLAIM`,
      `Property: ${propertyName}`,
      `Turnover Inspection Date: ${cleaningDate}`,
      `Schedule ID: ${scheduleId}`,
      `----------------------------------------`,
      ...allClaimItems.map(
        (c, idx) =>
          `${idx + 1}. [${c.type}] ${c.item} — ${c.room}\n` +
          `   Severity: ${c.detail}\n` +
          `   Details: ${c.description}\n` +
          `   Verified By: ${c.cleanerName}\n` +
          (c.photoUrl ? `   Timestamped Photo Proof: ${c.photoUrl}` : '')
      ),
    ];

    try {
      await Share.share({
        title: `AirCover Claim - ${propertyName}`,
        message: lines.join('\n\n'),
      });
    } catch (err) {
      console.error('Error sharing AirCover claim:', err);
    }
  };


  return (
    <SafeAreaView style={styles.container}>
      <StatusBar
        backgroundColor={theme.background.default}
        barStyle={
          isDark ? 'light-content' : 'dark-content'
        }
      />

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={theme.brand.primary}
          />

          <AppText
            color={theme.text.secondary}
            style={styles.loadingText}
          >
            {tSafe(
              'loading_after_photos',
              'Loading after photos...'
            )}
          </AppText>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.header}>
            <View style={styles.headerIcon}>
              <MaterialCommunityIcons
                name="camera"
                size={24}
                color={theme.brand.primary}
              />
            </View>

            <View style={styles.headerTextContainer}>
              <AppText
                variant="heading"
                style={styles.headerTitle}
              >
                {tSafe(
                  'after_cleaning',
                  'After Cleaning'
                )}
              </AppText>

              <AppText
                color={theme.text.secondary}
                style={styles.headerSubtitle}
              >
                {tSafe(
                  'after_cleaning_subtitle',
                  'Photos taken after cleaning is completed'
                )}
              </AppText>
            </View>

            <View style={styles.summaryBadge}>
              <AppText
                style={styles.summaryText}
              >
                {assignedCleaners.length}{' '}
                {assignedCleaners.length === 1
                  ? tSafe('cleaner', 'Cleaner')
                  : tSafe('cleaners', 'Cleaners')}
              </AppText>
            </View>
          </View>

          <View>
            {getGroups().length > 1 &&
              renderGroupTabs()}

            {renderRoomFilter()}

            {allClaimItems.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleShareAirCoverClaim}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginHorizontal: 14,
                  marginTop: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  borderRadius: 12,
                  backgroundColor: '#7C3AED',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <MaterialCommunityIcons
                    name="shield-alert-outline"
                    size={20}
                    color="#FFFFFF"
                  />
                  <View style={{ marginLeft: 10, flex: 1 }}>
                    <AppText style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }}>
                      Generate AirCover Claim ({allClaimItems.length}{' '}
                      {allClaimItems.length === 1 ? 'Item' : 'Items'})
                    </AppText>
                    <AppText style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11.5 }}>
                      Export itemized damage & missing-item evidence
                    </AppText>
                  </View>
                </View>
                <MaterialCommunityIcons name="export-variant" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}

          </View>

          <View style={styles.mainContentArea}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.cleanersScrollView}
              contentContainerStyle={
                styles.cleanersList
              }
              onScroll={onScroll}
              scrollEventThrottle={16}
            >
              {visibleCleaners.length > 0 ? (
                <View style={styles.cleanersContent}>
                  {visibleCleaners.map(
                    (cleaner, index) =>
                      renderCleanerCard(
                        cleaner,
                        index
                      )
                  )}
                </View>
              ) : (
                renderEmptyState(
                  selectedRoom !== 'all'
                    ? 'room'
                    : selectedGroup !== 'all'
                    ? 'group'
                    : 'general'
                )
              )}
            </ScrollView>
          </View>
        </View>
      )}

      {/* ────────────────────────────────────────────────
          Reject Reason Modal
      ──────────────────────────────────────────────── */}

      <RNModal
        visible={showRejectModal}
        animationType="slide"
        onRequestClose={() =>
          setShowRejectModal(false)
        }
        transparent
        statusBarTranslucent
      >
        <TouchableWithoutFeedback
          onPress={Keyboard.dismiss}
        >
          <View style={styles.rejectModalOverlay}>
            <View
              style={styles.rejectModalContainer}
            >
              <View style={styles.rejectModalHeader}>
                <View style={styles.rejectModalIcon}>
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={25}
                    color={theme.status.error}
                  />
                </View>

                <AppText
                  variant="heading"
                  style={styles.rejectModalTitle}
                >
                  {tSafe(
                    'reject_work_reason',
                    'Why are you rejecting this work?'
                  )}
                </AppText>

                <AppText
                  color={theme.text.secondary}
                  style={styles.rejectModalSubtitle}
                >
                  {tSafe(
                    'select_rejection_reason',
                    'Select a reason to continue.'
                  )}
                </AppText>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                style={styles.rejectOptions}
                showsVerticalScrollIndicator={false}
              >
                {rejectReasons.map((reason) => {
                  const selected =
                    selectedRejectReason === reason;

                  return (
                    <TouchableOpacity
                      key={reason}
                      accessibilityRole="radio"
                      accessibilityState={{
                        selected,
                      }}
                      style={[
                        styles.rejectOption,
                        selected &&
                          styles.rejectOptionSelected,
                      ]}
                      onPress={() => {
                        setSelectedRejectReason(
                          reason
                        );

                        if (
                          reason !==
                          tSafe(
                            'reject_reason_other',
                            'Other'
                          )
                        ) {
                          setCustomRejectReason('');
                        }
                      }}
                    >
                      <AppText
                        style={[
                          styles.rejectOptionText,
                          selected &&
                            styles.rejectOptionTextSelected,
                        ]}
                      >
                        {reason}
                      </AppText>

                      <MaterialCommunityIcons
                        name={
                          selected
                            ? 'radiobox-marked'
                            : 'radiobox-blank'
                        }
                        size={21}
                        color={
                          selected
                            ? theme.brand.primary
                            : theme.icon.muted
                        }
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {selectedRejectReason ===
                tSafe(
                  'reject_reason_other',
                  'Other'
                ) && (
                <TextInput
                  style={styles.rejectCustomInput}
                  placeholder={tSafe(
                    'describe_reason',
                    'Describe the reason...'
                  )}
                  placeholderTextColor={
                    theme.input.placeholder
                  }
                  value={customRejectReason}
                  onChangeText={
                    setCustomRejectReason
                  }
                  multiline
                  textAlignVertical="top"
                  maxLength={1000}
                />
              )}

              <View style={styles.rejectModalActions}>
                <TouchableOpacity
                  style={[
                    styles.rejectModalButton,
                    styles.rejectModalCancel,
                  ]}
                  onPress={() => {
                    setShowRejectModal(false);
                    setSelectedRejectReason(null);
                    setCustomRejectReason('');
                    setSelectedCleanerId(null);
                  }}
                >
                  <AppText
                    style={styles.rejectCancelText}
                  >
                    {tSafe('cancel', 'Cancel')}
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rejectModalButton,
                    styles.rejectModalConfirm,
                  ]}
                  onPress={confirmReject}
                >
                  <AppText
                    style={styles.rejectConfirmText}
                  >
                    {tSafe(
                      'confirm_reject',
                      'Confirm Rejection'
                    )}
                  </AppText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </RNModal>

      {/* ────────────────────────────────────────────────
          Feedback Modal
      ──────────────────────────────────────────────── */}

      <RNModal
        visible={isFeedbackVisible}
        animationType="slide"
        onRequestClose={() =>
          setFeedbackVisible(false)
        }
        transparent
        statusBarTranslucent
      >
        <TouchableWithoutFeedback
          onPress={Keyboard.dismiss}
        >
          <KeyboardAvoidingView
            behavior={
              Platform.OS === 'ios'
                ? 'padding'
                : 'height'
            }
            style={styles.feedbackModalContainer}
          >
            
            <FeedbackModal
              onSubmit={handleFeedbackSubmit}
              feedbackTo={currentFeedbackTo}
              cleanerName={currentFeedbackCleanerName}
              cleanerAvatar={currentFeedbackCleanerAvatar}
              onInputFocus={() => {}}
              onInputBlur={() => {}}
              onClose={() =>
                setFeedbackVisible(false)
              }
            />
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </RNModal>

      {/* ────────────────────────────────────────────────
          Image Viewer Modal
      ──────────────────────────────────────────────── */}

      <Modal
        isVisible={isAfterModalVisible}
        style={styles.modal}
        onBackdropPress={() =>
          setAfterModalVisible(false)
        }
        onSwipeComplete={() =>
          setAfterModalVisible(false)
        }
        swipeDirection={['down']}
        animationIn="fadeIn"
        animationOut="fadeOut"
        backdropOpacity={0.95}
        useNativeDriver
      >
        <View style={styles.imageViewerContainer}>
          <ImageViewer
            imageUrls={currentImages}
            index={currentImageIndex}
            backgroundColor="#000000"
            enableSwipeDown
            enableImageZoom
            onCancel={() =>
              setAfterModalVisible(false)
            }
            onChange={(index) =>
              setCurrentImageIndex(index ?? 0)
            }
            // renderHeader={() => (
            //   <TouchableOpacity
            //     accessibilityRole="button"
            //     accessibilityLabel={tSafe(
            //       'close',
            //       'Close image viewer'
            //     )}
            //     style={styles.closeButton}
            //     onPress={() =>
            //       setAfterModalVisible(false)
            //     }
            //   >
            //     <MaterialCommunityIcons
            //       name="close"
            //       size={24}
            //       color="#FFFFFF"
            //     />
            //   </TouchableOpacity>
            // )}
            renderHeader={() => (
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
                    {Math.max(0, Number(currentImageIndex) || 0) + 1}{' '}
                    / {currentImages.length}
                  </AppText>
                </View>
            
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={tSafe(
                    'close_image_viewer',
                    'Close image viewer'
                  )}
                  onPress={() => setAfterModalVisible(false)}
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
            renderImage={(props) => {
              const slideUrl =
                props?.source?.uri ||
                currentImages[currentImageIndex]?.url;
              const matchedSlide =
                currentImages.find((img) => img.url === slideUrl) ||
                currentImages[currentImageIndex];
              const boxes = matchedSlide?.boxes || [];

              return (
                <View style={{ width: '100%', height: '100%' }}>
                  <Image
                    source={{ uri: slideUrl }}
                    style={styles.fullSizeImage}
                    contentFit="contain"
                    transition={200}
                  />
                  {boxes.map((b, bIdx) => (
                    <View
                      key={`host-full-box-${bIdx}`}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: `${b.box_2d[0] / 10}%`,
                        left: `${b.box_2d[1] / 10}%`,
                        height: `${(b.box_2d[2] - b.box_2d[0]) / 10}%`,
                        width: `${(b.box_2d[3] - b.box_2d[1]) / 10}%`,
                        borderWidth: 2.5,
                        borderColor: b.color,
                        backgroundColor: b.bg,
                        borderRadius: 6,
                      }}
                    >
                      {!!b.label && (
                        <View
                          style={{
                            position: 'absolute',
                            top: -22,
                            left: -2,
                            backgroundColor: b.color,
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 4,
                          }}
                        >
                          <AppText
                            style={{
                              color: '#FFFFFF',
                              fontSize: 11,
                              fontWeight: '800',
                            }}
                            numberOfLines={1}
                          >
                            {b.label}
                          </AppText>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              );
            }}

          />

          {renderCleanlinessAnalysis()}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// ─────────────────────────────────────────────────────────────
// Theme-aware styles
// ─────────────────────────────────────────────────────────────

const createStyles = (theme, isDark) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    content: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
      backgroundColor: theme.background.default,
    },

    loadingText: {
      marginTop: 12,
      fontSize: 14,
      textAlign: 'center',
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: theme.surface.default,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },

    headerIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.brand.primaryLight,
      marginRight: 12,
    },

    headerTextContainer: {
      flex: 1,
    },

    headerTitle: {
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 3,
    },

    headerSubtitle: {
      fontSize: 12,
      lineHeight: 17,
    },

    summaryBadge: {
      backgroundColor: theme.brand.primaryLight,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 12,
      marginLeft: 8,
    },

    summaryText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.brand.primary,
    },

    groupTabsContainer: {
      backgroundColor: theme.surface.default,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
      maxHeight: 58,
    },

    groupTabsContent: {
      paddingHorizontal: 16,
      paddingVertical: 8,
    },

    groupTab: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 7,
      marginRight: 8,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      borderRadius: 18,
    },

    groupTabActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },

    groupTabText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.text.primary,
      marginRight: 6,
    },

    groupTabTextActive: {
      color: theme.text.inverse,
    },

    groupBadge: {
      backgroundColor: theme.background.sunken,
      paddingHorizontal: 5,
      paddingVertical: 2,
      borderRadius: 8,
      minWidth: 19,
      alignItems: 'center',
    },

    groupBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.25)',
    },

    groupBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.text.secondary,
    },

    groupBadgeTextActive: {
      color: theme.text.inverse,
    },

    roomFilterSection: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      backgroundColor: theme.surface.default,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },

    roomFilterTitle: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 7,
    },

    roomFilterContainer: {
      marginHorizontal: -16,
    },

    roomFilterContent: {
      paddingHorizontal: 16,
    },

    roomFilterTab: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      marginRight: 8,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
      borderRadius: 18,
    },

    roomFilterTabActive: {
      backgroundColor: theme.brand.secondary,
      borderColor: theme.brand.secondary,
    },

    roomFilterText: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.text.primary,
    },

    roomFilterTextActive: {
      color: theme.text.inverse,
    },

    mainContentArea: {
      flex: 1,
    },

    cleanersScrollView: {
      flex: 1,
    },

    cleanersList: {
      flexGrow: 1,
    },

    cleanersContent: {
      padding: 14,
    },

    cleanerCard: {
      backgroundColor: theme.card.background,
      borderColor: theme.card.border,
      borderWidth: 1,
      borderRadius: 18,
      padding: 14,
      marginBottom: 14,
      shadowColor: theme.shadow.color,
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: theme.shadow.opacity,
      shadowRadius: 5,
      elevation: isDark ? 0 : 3,
    },

    cleanerHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },

    cleanerInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },

    cleanerAvatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      marginRight: 11,
      backgroundColor: theme.surface.elevated,
    },

    cleanerDetails: {
      flex: 1,
    },

    cleanerName: {
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 5,
    },

    cleanerMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },

    cleanerGroup: {
      fontSize: 11,
      color: theme.brand.primary,
      fontWeight: '700',
      backgroundColor: theme.brand.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 7,
      overflow: 'hidden',
    },

    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 7,
      backgroundColor: theme.surface.elevated,
    },

    statusCompleted: {
      backgroundColor: theme.status.success,
    },

    statusInProgress: {
      backgroundColor: theme.status.warning,
    },

    statusPartiallyCompleted: {
      backgroundColor: theme.status.info,
    },

    statusText: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.text.secondary,
    },

    statusTextOnColor: {
      color: '#FFFFFF',
    },

    photoCountBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.brand.primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 12,
      marginLeft: 8,
    },

    photoCountText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.text.inverse,
      marginLeft: 5,
    },

    roomsContainer: {},

    roomSection: {
      marginBottom: 20,
    },

    roomHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 11,
    },

    roomTitle: {
      fontSize: 15,
      fontWeight: '700',
    },

    roomPhotoCount: {
      fontSize: 12,
      fontWeight: '500',
    },

    photosScrollView: {
      marginHorizontal: -14,
      marginBottom: 12,
    },

    photosScrollContent: {
      paddingHorizontal: 14,
    },

    photoCard: {
      width: 118,
      height: 118,
      borderRadius: 12,
      marginRight: 11,
      overflow: 'hidden',
      position: 'relative',
      backgroundColor: theme.surface.elevated,
    },

    photoImage: {
      width: '100%',
      height: '100%',
      backgroundColor: theme.surface.elevated,
    },

    cleanlinessBadge: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 25,
      height: 25,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },

    photoOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.20)',
      justifyContent: 'center',
      alignItems: 'center',
    },

    tasksContainer: {
      marginTop: 8,
    },

    tasksTitle: {
      fontSize: 13,
      fontWeight: '700',
      marginBottom: 9,
    },

    taskContainer: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 8,
      flex: 1,
      paddingRight: 8,
      gap: 6,
    },

    taskText: {
      fontSize: 12,
      color: theme.text.secondary,
      flexShrink: 1,
      lineHeight: 18,
    },

    columnWrapper: {
      justifyContent: 'space-between',
    },

    emptyState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 32,
      paddingVertical: 54,
    },

    emptyStateIcon: {
      width: 82,
      height: 82,
      borderRadius: 28,
      backgroundColor: theme.brand.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },

    emptyStateTitle: {
      fontSize: 19,
      fontWeight: '700',
      marginTop: 14,
      marginBottom: 8,
      textAlign: 'center',
    },

    emptyStateText: {
      fontSize: 14,
      textAlign: 'center',
      lineHeight: 22,
    },

    noTasksContainer: {
      alignItems: 'center',
      padding: 20,
    },

    noTasksText: {
      fontSize: 13,
      marginTop: 8,
    },

    placeholderContainer: {
      padding: 20,
      alignItems: 'center',
      backgroundColor: theme.background.sunken,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border.default,
      borderStyle: 'dashed',
    },

    placeholderText: {
      marginTop: 8,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },

    notStartedBadge: {
      backgroundColor: theme.surface.elevated,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },

    notStartedBadgeText: {
      fontSize: 11,
      color: theme.text.secondary,
      fontWeight: '600',
    },

    cleanerActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      marginTop: 12,
      gap: 8,
      flexWrap: 'wrap',
    },

    actionButton: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: 9,
      paddingHorizontal: 13,
      borderRadius: 12,
      minWidth: 90,
      gap: 6,
    },

    approveButtonSmall: {
      backgroundColor: theme.status.success,
    },

    rejectButtonSmall: {
      backgroundColor: theme.status.error,
    },

    actionButtonText: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 12,
    },

    reviewStatusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
    },

    approvedStatus: {
      backgroundColor: theme.surface.elevated,
    },

    rejectedStatus: {
      backgroundColor: theme.surface.elevated,
    },

    reviewStatusText: {
      fontSize: 12,
      fontWeight: '700',
    },

    modal: {
      margin: 0,
    },

    imageViewerContainer: {
      flex: 1,
      backgroundColor: '#000000',
    },

    closeButton: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 52 : 40,
      right: 18,
      backgroundColor: 'rgba(255,255,255,0.20)',
      borderRadius: 24,
      padding: 10,
      zIndex: 10,
    },

    fullSizeImage: {
      width: '100%',
      height: '100%',
    },

    analysisContainer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: isDark
        ? 'rgba(11,18,32,0.97)'
        : 'rgba(20,30,46,0.97)',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: Platform.OS === 'ios' ? 32 : 22,
      maxHeight: '56%',
    },

    dragHandle: {
      width: 40,
      height: 4,
      backgroundColor: 'rgba(255,255,255,0.4)',
      borderRadius: 2,
      alignSelf: 'center',
      marginBottom: 12,
    },

    cleanlinessDetails: {
      gap: 12,
    },

    detailHeader: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '800',
      marginBottom: 4,
      textAlign: 'center',
      letterSpacing: 0.5,
    },

    scoreSection: {
      marginBottom: 4,
    },

    scoreRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },

    scoreTextContainer: {
      flex: 1,
      marginRight: 14,
    },

    percentageText: {
      color: '#FFFFFF',
      fontSize: 30,
      fontWeight: '800',
      marginBottom: 4,
    },

    analysisStatusText: {
      fontSize: 13,
      fontWeight: '700',
    },

    sectionTitle: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
      marginBottom: 8,
      letterSpacing: 0.5,
    },

    categoryAverage: {
      backgroundColor: 'rgba(255,255,255,0.08)',
      borderRadius: 12,
      padding: 10,
    },

    categoryAverageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    categoryAverageText: {
      color: '#FFFFFF',
      fontSize: 23,
      fontWeight: '800',
    },

    categoryAverageCaption: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: 12,
      flexShrink: 1,
      textAlign: 'right',
      marginLeft: 10,
    },

    factorsContainer: {
      backgroundColor: 'rgba(255,255,255,0.08)',
      borderRadius: 12,
      paddingHorizontal: 8,
    },

    factorItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: 'rgba(255,255,255,0.12)',
    },

    factorName: {
      color: '#FFFFFF',
      fontSize: 12,
      flex: 2,
    },

    factorScore: {
      fontSize: 12,
      fontWeight: '700',
      flex: 1,
      textAlign: 'right',
    },

    rejectModalOverlay: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingVertical: 24,
    },

    rejectModalContainer: {
      backgroundColor: theme.surface.elevated,
      borderColor: theme.border.default,
      borderWidth: 1,
      borderRadius: 22,
      padding: 20,
      width: '100%',
      maxWidth: 480,
      maxHeight: '90%',
      alignSelf: 'center',
    },

    rejectModalHeader: {
      alignItems: 'center',
      marginBottom: 18,
    },

    rejectModalIcon: {
      width: 52,
      height: 52,
      borderRadius: 17,
      backgroundColor: theme.surface.selected,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },

    rejectModalTitle: {
      fontSize: 18,
      fontWeight: '800',
      textAlign: 'center',
      marginBottom: 7,
    },

    rejectModalSubtitle: {
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },

    rejectOptions: {
      marginBottom: 12,
      flexGrow: 0,
    },

    rejectOption: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 13,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: theme.border.default,
      marginBottom: 8,
      gap: 12,
    },

    rejectOptionSelected: {
      borderColor: theme.brand.primary,
      backgroundColor: theme.surface.selected,
    },

    rejectOptionText: {
      flex: 1,
      fontSize: 13,
      color: theme.text.primary,
    },

    rejectOptionTextSelected: {
      color: theme.brand.primary,
      fontWeight: '700',
    },

    rejectCustomInput: {
      borderWidth: 1,
      borderColor: theme.input.border,
      backgroundColor: theme.input.background,
      color: theme.input.text,
      borderRadius: 12,
      padding: 12,
      marginBottom: 14,
      fontSize: 14,
      minHeight: 85,
      textAlignVertical: 'top',
    },

    rejectModalActions: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 10,
      marginTop: 4,
    },

    rejectModalButton: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 10,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },

    rejectModalCancel: {
      backgroundColor: theme.button.secondaryBackground,
    },

    rejectModalConfirm: {
      backgroundColor: theme.status.error,
    },

    rejectCancelText: {
      color: theme.button.secondaryText,
      fontSize: 13,
      fontWeight: '700',
    },

    rejectConfirmText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
    },

    feedbackModalContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.overlay,
      paddingHorizontal: 20,
    },

    modalHeader: {
      position: 'absolute',
      top: Platform.OS === 'ios' ? 52 : 40,
      left: 16,
      right: 16,
      zIndex: 100,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    
    modalCounterContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 42,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 24,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.18)',
    },
    
    closeButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.18)',
    },
  });

export default AfterPhoto;