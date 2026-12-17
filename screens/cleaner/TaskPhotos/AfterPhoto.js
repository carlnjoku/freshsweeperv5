import React, {
    useEffect,
    useContext,
    useCallback,
    useState,
    useRef,
    useMemo,
  } from 'react';
  
  import {
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
    TouchableOpacity,
    Alert,
    FlatList,
    ScrollView,
    Dimensions,
    Animated,
    PanResponder,
    SafeAreaView,
    Platform,
  } from 'react-native';
  
  import {
    Ionicons,
    MaterialIcons,
    MaterialCommunityIcons,
  } from '@expo/vector-icons';
  
  import { useFocusEffect } from '@react-navigation/native';
  import { Checkbox } from 'react-native-paper';
  import ImageViewer from 'react-native-image-zoom-viewer';
  import RNModal from 'react-native-modal';
  import CircularProgress from 'react-native-circular-progress-indicator';
  import { Image } from 'expo-image';
  import { CameraView, useCameraPermissions } from 'expo-camera';
  import * as ImagePicker from 'expo-image-picker';
  
  import { useTheme } from '../../../theme';
  import { AuthContext } from '../../../context/AuthContext';
  import userService from '../../../services/connection/userService';
  import { sendPushNotifications } from '../../../utils/sendPushNotification';
  import ROUTES from '../../../constants/routes';
  import CustomActivityIndicator from '../../../components/shared/CuustomActivityIndicator';
  import formatRoomTitle from '../../../utils/formatRoomTitle';
  import { getPhotoGuideForRoom } from '../../../utils/roomPhotoGuide';
  import { tSafe } from '../../../utils/tSafe';
  
  const { width } = Dimensions.get('window');
  
  const MAX_IMAGES_UPLOAD = 10;
  const MINIMUM_ROOM_PHOTOS = 3;
  
  // ---------------------------------------------------------
  // Theme helpers
  // ---------------------------------------------------------
  
  const getThemeColors = (theme) => ({
    primary: theme.brand?.primary ?? '#2563EB',
    primaryLight: theme.brand?.primaryLight ?? '#EFF6FF',
  
    background: theme.background?.default ?? '#F8F9FA',
    card: theme.card?.background ?? '#FFFFFF',
    cardBorder: theme.card?.border ?? theme.border?.default ?? '#E5E7EB',
  
    text: theme.text?.primary ?? '#1F2937',
    secondaryText: theme.text?.secondary ?? '#6B7280',
    mutedText: theme.text?.muted ?? '#9CA3AF',
  
    border: theme.border?.default ?? '#E5E7EB',
    divider: theme.divider ?? theme.border?.default ?? '#E5E7EB',
  
    selectedSurface: theme.surface?.selected ?? '#EFF6FF',
  
    success: theme.status?.success ?? '#22C55E',
    warning: theme.status?.warning ?? '#F59E0B',
    error: theme.status?.error ?? '#EF4444',
  
    buttonBackground: theme.button?.primaryBackground ?? theme.brand?.primary ?? '#2563EB',
    buttonText: theme.button?.primaryText ?? '#FFFFFF',
  
    icon: theme.icon?.muted ?? '#6B7280',
    disabled: theme.icon?.disabled ?? '#9CA3AF',
  
    shadow: theme.shadow?.color ?? '#000000',
    shadowOpacity: theme.shadow?.opacity ?? 0.05,
  });
  
  // ---------------------------------------------------------
  // Room icon helper
  // ---------------------------------------------------------
  
  const getRoomIcon = (type) => {
    switch ((type || '').toLowerCase()) {
      case 'bedroom':
        return 'bed';
  
      case 'bathroom':
        return 'shower';
  
      case 'kitchen':
        return 'silverware-fork-knife';
  
      case 'livingroom':
      case 'living':
        return 'sofa';
  
      case 'extra':
        return 'plus-circle';
  
      default:
        return 'home';
    }
  };
  
  // ---------------------------------------------------------
  // ThumbnailItem
  // ---------------------------------------------------------
  
  const ThumbnailItem = React.memo(
    ({
      photo,
      index,
      openImageViewer,
      taskTitle,
      invertPercentage,
      photosArray,
      onDelete,
      isReadOnly = false,
      damagedItems = [],
      styles,
      colors,
    }) => {
      const photoScore = invertPercentage(
        photo.cleanliness?.individual_overall || 0
      );
  
      const isProblemPhoto = photoScore < 35;
      const fadeAnim = useRef(new Animated.Value(1)).current;
  
      const handleDelete = () => {
        if (isReadOnly) return;
  
        Alert.alert(
          tSafe('delete_photo_title', 'Delete Photo'),
          tSafe(
            'delete_photo_confirmation',
            'Are you sure you want to permanently delete this photo?'
          ),
          [
            {
              text: tSafe('cancel', 'Cancel'),
              style: 'cancel',
            },
            {
              text: tSafe('delete', 'Delete'),
              style: 'destructive',
              onPress: () => {
                Animated.timing(fadeAnim, {
                  toValue: 0,
                  duration: 300,
                  useNativeDriver: true,
                }).start(() => onDelete(index, taskTitle));
              },
            },
          ]
        );
      };
  
      return (
        <Animated.View style={{ opacity: fadeAnim }}>
          <TouchableOpacity
            onPress={() => openImageViewer(photosArray, index, taskTitle)}
            style={styles.thumbnailContainer}
            activeOpacity={0.85}
          >
            <Image
              source={{ uri: photo.img_url }}
              style={styles.preview}
              cachePolicy="memory-disk"
              transition={300}
              contentFit="cover"
            />
            {damagedItems
              .filter((d) => d.photo_url === photo.img_url && d.box_2d?.length === 4)
              .map((damage, bIdx) => (
                <View
                  key={`box-${bIdx}`}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    top: `${damage.box_2d[0] / 10}%`,
                    left: `${damage.box_2d[1] / 10}%`,
                    height: `${(damage.box_2d[2] - damage.box_2d[0]) / 10}%`,
                    width: `${(damage.box_2d[3] - damage.box_2d[1]) / 10}%`,
                    borderWidth: 2,
                    borderColor: '#EF4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.15)',
                    borderRadius: 4,
                  }}
                />
              ))}

            {!isReadOnly && (
              <TouchableOpacity
                onPress={handleDelete}
                style={styles.deleteButton}
                accessibilityLabel="Delete photo"
                accessibilityRole="button"
              >
                <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            )}
  
            {isProblemPhoto && (
              <View style={styles.warningBadge}>
                <MaterialIcons
                  name="warning"
                  size={14}
                  color="#FFFFFF"
                />
              </View>
            )}
  
            <View style={styles.photoNumber}>
              <Text style={styles.photoNumberText}>{index + 1}</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>
      );
    }
  );
  
  // ---------------------------------------------------------
  // TaskItem  (module scope — was inline before)
  // ---------------------------------------------------------
  
  const TaskItem = React.memo(
    ({ task, roomId, isReadOnly, onToggle, colors, styles }) => {
      const handlePress = useCallback(() => {
        if (isReadOnly) return;
  
        onToggle(roomId, task.id);
      }, [roomId, task.id, isReadOnly, onToggle]);
  
      return (
        <TouchableOpacity
          style={[
            styles.taskItem,
            task.value && styles.taskItemCompleted,
            isReadOnly && styles.readOnlyTaskItem,
          ]}
          onPress={handlePress}
          activeOpacity={isReadOnly ? 1 : 0.7}
          disabled={isReadOnly}
        >
          <View style={styles.taskItemLeft}>
            <Checkbox.Android
              status={task.value ? 'checked' : 'unchecked'}
              onPress={handlePress}
              color={colors.primary}
              uncheckedColor={colors.mutedText}
              disabled={isReadOnly}
            />
  
            <View style={styles.taskTextContainer}>
              <Text
                style={[
                  styles.taskLabel,
                  task.value && styles.taskLabelCompleted,
                ]}
              >
                {task.label}
              </Text>
  
              {(task.time || task.price) && (
                <View style={styles.taskMeta}>
                  {task.time ? (
                    <View style={styles.taskMetaItem}>
                      <Ionicons
                        name="time-outline"
                        size={12}
                        color={colors.secondaryText}
                      />
  
                      <Text style={styles.taskMetaText}>
                        {task.time} {tSafe('min', 'min')}
                        {task.time > 1 ? 's' : ''}
                      </Text>
                    </View>
                  ) : null}
  
                  {task.price ? (
                    <View style={styles.taskMetaItem}>
                      <Ionicons
                        name="cash-outline"
                        size={12}
                        color={colors.success}
                      />
  
                      <Text style={styles.taskMetaText}>
                        ${task.price}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
  
            {task.value ? (
              <View style={styles.completedIndicator}>
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={colors.success}
                />
              </View>
            ) : (
              <Ionicons
                name="ellipse-outline"
                size={20}
                color={colors.mutedText}
              />
            )}
          </View>
        </TouchableOpacity>
      );
    }
  );
  
  // ---------------------------------------------------------
  // RoomCard  (module scope — was inline before)
  // ---------------------------------------------------------
  
  const RoomCard = ({
    room,
    selectedImages,
    isSelected,
    onSelect,
    isRoomComplete,
    getRoomProgress,
    colors,
    styles,
  }) => {
    const progress = getRoomProgress(room);
    const complete = isRoomComplete(room);
  
    const roomData = selectedImages[room.id] || {};
  
    const totalTasks = roomData.tasks?.length || 0;
  
    const completedTasks =
      roomData.tasks?.filter((task) => task.value).length || 0;
  
    const photoCount = roomData.photos?.length || 0;
    const aiInspection = roomData.ai_inspection || null;
  
    const photoTarget = room.isExtra
      ? 0
      : MINIMUM_ROOM_PHOTOS;
  
    return (
      <TouchableOpacity
        style={[
          styles.roomCard,
          isSelected && styles.selectedRoomCard,
          complete && styles.completedRoomCard,
        ]}
        onPress={() => onSelect(room)}
        activeOpacity={0.9}
      >
        <View style={styles.roomCardHeader}>
          <View style={styles.roomIconWrapper}>
            <View
              style={[
                styles.roomIcon,
                complete && styles.completedRoomIcon,
              ]}
            >
              <MaterialCommunityIcons
                name={getRoomIcon(room.type)}
                size={24}
                color={
                  complete
                    ? colors.success
                    : colors.primary
                }
              />
            </View>
  
            {complete && (
              <View
                style={[
                  styles.completeBadge,
                  {
                    backgroundColor: colors.success,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={12}
                  color="#FFFFFF"
                />
              </View>
            )}
          </View>
  
          <View style={styles.roomInfo}>
            <Text style={styles.roomName}>
              {room.name}
            </Text>
  
            {/* <View style={styles.roomMeta}>
              <View
                style={[
                  styles.statusChip,
                  complete
                    ? styles.statusChipComplete
                    : styles.statusChipInProgress,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: complete
                        ? colors.success
                        : colors.warning,
                    },
                  ]}
                />
  
                <Text style={styles.statusChipText}>
                  {complete
                    ? tSafe('complete_status', 'Complete')
                    : tSafe(
                        'in_progress_status',
                        'In Progress'
                      )}
                </Text>
              </View>
            </View> */}
            <View style={styles.roomMeta}>
            
            {/* Existing statusChip */}
            <View
              style={[
                styles.statusChip,
                complete ? styles.statusChipComplete : styles.statusChipInProgress,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: complete ? colors.success : colors.warning },
                ]}
              />
              <Text style={styles.statusChipText}>
                {complete
                  ? tSafe('complete_status', 'Complete')
                  : tSafe('in_progress_status', 'In Progress')}
              </Text>
            </View>

            {/* 👇 NEW: AI Cleanliness Score Pill */}
            {aiInspection?.status === 'completed' && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginLeft: 6,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: aiInspection.passed
                    ? `${colors.success}20`
                    : `${colors.error}20`,
                }}
              >
                <Ionicons
                  name={aiInspection.passed ? 'sparkles' : 'warning'}
                  size={11}
                  color={aiInspection.passed ? colors.success : colors.error}
                />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    marginLeft: 4,
                    color: aiInspection.passed ? colors.success : colors.error,
                  }}
                >
                  AI {aiInspection.cleanliness_score}/10
                </Text>
              </View>
            )}

            {aiInspection?.status === 'pending' && photoCount > 0 && (
              <View
                style={{
                  marginLeft: 6,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: colors.primaryLight,
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '600', color: colors.primary }}>
                  AI Checking...
                </Text>
              </View>
            )}
          </View>

          </View>
  
          <View style={styles.roomStats}>
            <View style={styles.statItem}>
              <MaterialCommunityIcons
                name="camera-outline"
                size={14}
                color={colors.icon}
              />
  
              <Text style={styles.statText}>
                {photoCount}/
                {photoTarget === 0 ? '∞' : photoTarget}
              </Text>
            </View>
  
            <View style={styles.statDivider} />
  
            <View style={styles.statItem}>
              <MaterialCommunityIcons
                name="check-circle-outline"
                size={14}
                color={colors.icon}
              />
  
              <Text style={styles.statText}>
                {completedTasks}/{totalTasks}
              </Text>
            </View>
          </View>
        </View>
  
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progress}%`,
                  backgroundColor: complete
                    ? colors.success
                    : colors.primary,
                },
              ]}
            />
          </View>
  
          <View style={styles.progressLabel}>
            <Text style={styles.progressPercent}>
              {Math.round(progress)}%
            </Text>
  
            <Text style={styles.progressText}>
              {tSafe('complete_percent', 'complete')}
            </Text>
          </View>
        </View>
  
        <View
          style={[
            styles.roomActionButton,
            {
              backgroundColor: complete
                ? colors.success
                : colors.primary,
            },
          ]}
        >
          <Text style={styles.roomActionButtonText}>
            {complete
              ? tSafe('review', 'Review')
              : tSafe('continue', 'Continue')}
          </Text>
  
          <Ionicons
            name={
              complete
                ? 'chevron-forward'
                : 'arrow-forward'
            }
            size={18}
            color="#FFFFFF"
          />
        </View>
      </TouchableOpacity>
    );
  };
  
  // ---------------------------------------------------------
  // RoomWorkspace  (module scope — was inline before)
  // ---------------------------------------------------------
  
  const RoomWorkspace = ({
    room,
    onBack,
    selectedImages,
    isReadOnly,
    handleDeletePhoto,
    openImageViewer,
    invertPercentage,
    getCleanlinessLabel,
    handleTaskToggle,
    getRoomProgress,
    isRoomComplete,
    markRoomComplete,
    openCamera,
    onRefreshInspection,
    colors,
    styles,
  }) => {
    const roomData = selectedImages[room.id] || {};
    const isExtraRoom = room.id === 'Extra';
  
    const scrollRef = useRef(null);
    const scrollOffsetRef = useRef(0);

    
  
    useEffect(() => {
      if (
        scrollRef.current &&
        scrollOffsetRef.current > 0
      ) {
        requestAnimationFrame(() => {
          scrollRef.current?.scrollTo({
            y: scrollOffsetRef.current,
            animated: false,
          });
        });
      }
    }, [room.id]);
  
    const roomTasks = roomData.tasks || [];
    const roomPhotos = roomData.photos || [];
  
    const completedTasksCount = roomTasks.filter(
      (task) => task.value
    ).length;
  
    const roomComplete = isRoomComplete(room);

    const aiInspection = roomData.ai_inspection || null;
    const [checkingAi, setCheckingAi] = useState(false);

    const handleManualRecheck = async () => {
      if (!onRefreshInspection || checkingAi) return;
      setCheckingAi(true);
      try {
        await onRefreshInspection();
      } finally {
        setCheckingAi(false);
      }
    };

    // const aiInspection = roomData.ai_inspection || null;
  
    return (
      <View style={styles.workspace}>
        <View style={styles.workspaceHeader}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backButton}
            accessibilityLabel="Back to rooms"
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color={colors.primary}
            />
          </TouchableOpacity>
  
          <View style={styles.roomTitleSection}>
            <Text style={styles.workspaceRoomTitle}>
              {room.name}
            </Text>
  
            <Text style={styles.workspaceRoomSubtitle}>
              {roomComplete
                ? tSafe('completed', 'Completed')
                : tSafe('in_progress', 'In Progress')}
            </Text>
          </View>
  
          <CircularProgress
            value={getRoomProgress(room)}
            radius={24}
            duration={500}
            progressValueColor={
              roomComplete
                ? colors.success
                : colors.primary
            }
            activeStrokeColor={
              roomComplete
                ? colors.success
                : colors.primary
            }
            activeStrokeWidth={4}
            inActiveStrokeWidth={4}
            inActiveStrokeColor={colors.border}
            maxValue={100}
          />
        </View>
  
        <ScrollView
          ref={scrollRef}
          onScroll={(event) => {
            scrollOffsetRef.current =
              event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          style={styles.workspaceContent}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={false}
        >
          

          {/* Pending Card with Immediate Refresh Button */}
          {aiInspection?.status === 'pending' && roomPhotos.length > 0 && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: 14,
                marginBottom: 14,
                borderRadius: 12,
                backgroundColor: colors.primaryLight,
                borderWidth: 1,
                borderColor: colors.primary,
              }}
            >
              <ActivityIndicator size="small" color={colors.primary} />
              <Text
                style={{
                  marginLeft: 10,
                  fontSize: 13,
                  fontWeight: '600',
                  color: colors.primary,
                  flex: 1,
                }}
              >
                AI Quality Inspector is reviewing your photos...
              </Text>

              <TouchableOpacity
                onPress={handleManualRecheck}
                disabled={checkingAi}
                activeOpacity={0.75}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: colors.primary,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  marginLeft: 8,
                }}
              >
                <Ionicons name="refresh" size={14} color="#FFFFFF" />
                <Text
                  style={{
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: '700',
                    marginLeft: 4,
                  }}
                >
                  {checkingAi ? 'Checking...' : 'Check Now'}
                </Text>
              </TouchableOpacity>
            </View>
          )}


          {aiInspection?.status === 'completed' && (
            <View
              style={{
                padding: 14,
                marginBottom: 14,
                borderRadius: 12,
                backgroundColor: aiInspection.passed
                  ? `${colors.success}15`
                  : `${colors.error}15`,
                borderWidth: 1,
                borderColor: aiInspection.passed ? colors.success : colors.error,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons
                    name={aiInspection.passed ? 'checkmark-circle' : 'alert-circle'}
                    size={20}
                    color={aiInspection.passed ? colors.success : colors.error}
                  />
                  <Text
                    style={{
                      marginLeft: 6,
                      fontSize: 15,
                      fontWeight: '800',
                      color: aiInspection.passed ? colors.success : colors.error,
                    }}
                  >
                    {aiInspection.passed
                      ? 'AI Quality Verified'
                      : 'AI Check: Action Needed'}
                  </Text>
                </View>

                <View
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: 8,
                    backgroundColor: aiInspection.passed ? colors.success : colors.error,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                    {aiInspection.cleanliness_score}/10
                  </Text>
                </View>
              </View>

              {!!aiInspection.summary && (
                <Text
                  style={{
                    fontSize: 13,
                    lineHeight: 19,
                    color: colors.text,
                    marginBottom: aiInspection.flagged_issues?.length > 0 ? 8 : 0,
                  }}
                >
                  {aiInspection.summary}
                </Text>
              )}


              {Array.isArray(aiInspection.flagged_issues) &&
                aiInspection.flagged_issues.length > 0 && (
                  <View style={{ marginTop: 4 }}>
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: colors.error,
                        marginBottom: 4,
                      }}
                    >
                      Please fix and retake photos:
                    </Text>
                    {aiInspection.flagged_issues.map((issue, idx) => (
                      <Text
                        key={`flag-${idx}`}
                        style={{
                          fontSize: 12.5,
                          lineHeight: 18,
                          color: colors.text,
                          marginLeft: 4,
                          marginBottom: 2,
                        }}
                      >
                        • {issue}
                      </Text>
                    ))}
                    {!aiInspection.passed && (
                      <TouchableOpacity
                        onPress={handleManualRecheck}
                        disabled={checkingAi}
                        activeOpacity={0.8}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginTop: 10,
                          paddingVertical: 8,
                          paddingHorizontal: 12,
                          borderRadius: 8,
                          backgroundColor: colors.card,
                          borderWidth: 1,
                          borderColor: colors.error,
                        }}
                      >
                        <Ionicons name="refresh" size={15} color={colors.error} />
                        <Text
                          style={{
                            marginLeft: 6,
                            fontSize: 12.5,
                            fontWeight: '700',
                            color: colors.error,
                          }}
                        >
                          {checkingAi ? 'Refreshing Status...' : 'Refresh AI Status'}
                        </Text>
                      </TouchableOpacity>
                    )}

                  </View>
                )}
                

            </View>
          )}

          {/* 👇 NEW: AI DAMAGED ITEMS & BOUNDING BOX CARD */}
          {Array.isArray(aiInspection?.damaged_items) &&
            aiInspection.damaged_items.length > 0 && (
              <View
                style={{
                  padding: 14,
                  marginBottom: 14,
                  borderRadius: 12,
                  backgroundColor: `${colors.warning}15`,
                  borderWidth: 1,
                  borderColor: colors.warning,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    marginBottom: 8,
                  }}
                >
                  <Ionicons name="alert-circle" size={20} color={colors.warning} />
                  <Text
                    style={{
                      marginLeft: 6,
                      fontSize: 14.5,
                      fontWeight: '800',
                      color: colors.warning,
                    }}
                  >
                    Property Damage Flagged ({aiInspection.damaged_items.length})
                  </Text>
                </View>

                {aiInspection.damaged_items.map((damage, dIdx) => (
                  <View
                    key={`dmg-${dIdx}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: colors.card,
                      borderRadius: 10,
                      padding: 10,
                      marginBottom:
                        dIdx < aiInspection.damaged_items.length - 1 ? 8 : 0,
                      borderWidth: 1,
                      borderColor: colors.cardBorder,
                    }}
                  >
                    {!!damage.photo_url && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          const targetIdx = roomPhotos.findIndex(
                            (p) => p.img_url === damage.photo_url
                          );
                          openImageViewer(
                            roomPhotos.length > 0
                              ? roomPhotos
                              : [{ img_url: damage.photo_url }],
                            targetIdx >= 0 ? targetIdx : 0,
                            room.id
                          );
                        }}
                        style={{
                          width: 68,
                          height: 68,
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

                        {/* Red 2D Bounding Box Overlay */}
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
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: colors.text,
                        }}
                      >
                        {damage.item} • {damage.damage_type}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          lineHeight: 17,
                          color: colors.secondaryText,
                          marginTop: 2,
                        }}
                      >
                        {damage.description}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

                    {/* 👇 NEW: AI MISSING ITEMS & BASELINE PROOF CARD */}
                    {Array.isArray(aiInspection?.missing_items) &&
            aiInspection.missing_items.length > 0 && (
              <View
                style={{
                  padding: 14,
                  marginBottom: 14,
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
                  <Ionicons name="search-circle" size={21} color="#7C3AED" />
                  <Text
                    style={{
                      marginLeft: 6,
                      fontSize: 14.5,
                      fontWeight: '800',
                      color: '#7C3AED',
                    }}
                  >
                    Missing Items Detected ({aiInspection.missing_items.length})
                  </Text>
                </View>

                {aiInspection.missing_items.map((missing, mIdx) => (
                  <View
                    key={`miss-${mIdx}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: colors.card,
                      borderRadius: 10,
                      padding: 10,
                      marginBottom:
                        mIdx < aiInspection.missing_items.length - 1 ? 8 : 0,
                      borderWidth: 1,
                      borderColor: colors.cardBorder,
                    }}
                  >
                    {!!missing.baseline_photo_url && (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() =>
                          openImageViewer(
                            [{ img_url: missing.baseline_photo_url }],
                            0,
                            room.id
                          )
                        }
                        style={{
                          width: 68,
                          height: 68,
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

                        {/* Bounding Box Showing Where Item Was Last Seen */}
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
                          <Text
                            style={{
                              color: '#FFFFFF',
                              fontSize: 8.5,
                              fontWeight: '700',
                              textAlign: 'center',
                            }}
                          >
                            Baseline
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}

                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: colors.text,
                        }}
                      >
                        {missing.item}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          lineHeight: 17,
                          color: colors.secondaryText,
                          marginTop: 2,
                        }}
                      >
                        {missing.description}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

          {/* Photos */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Ionicons
                name="camera"
                size={22}
                color={colors.primary}
              />
  
              <Text style={styles.sectionTitleInline}>
                {isExtraRoom
                  ? tSafe(
                      'additional_photos_optional',
                      'Additional Photos (Optional)'
                    )
                  : tSafe('after_photos', 'After Photos')}
              </Text>
  
              {!isExtraRoom && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {roomPhotos.length}/
                    {MINIMUM_ROOM_PHOTOS}
                  </Text>
                </View>
              )}
            </View>
  
            <Text style={styles.sectionDescription}>
              {isExtraRoom
                ? tSafe(
                    'extra_photos_description',
                    'Take photos of any additional cleaning tasks if needed'
                  )
                : tSafe(
                    'after_photos_description',
                    'Take photos of the same areas as your before photos'
                  )}
            </Text>

            {!isExtraRoom && (
              <View
                style={{
                  backgroundColor: '#FEF9C3',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 14,
                  borderWidth: 1,
                  borderColor: '#F59E0B',
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: '#92400E',
                    marginBottom: 6,
                  }}
                >
                  📸 Required Angles for AI Quality Check:
                </Text>
                {getPhotoGuideForRoom(room.id).map((tip, idx) => (
                  <Text
                    key={idx}
                    style={{
                      fontSize: 12,
                      lineHeight: 18,
                      color: '#78350F',
                    }}
                  >
                    {tip}
                  </Text>
                ))}
              </View>
            )}

            <View style={styles.photoGallery}>
              <FlatList
                data={roomPhotos}
                horizontal
                keyExtractor={(item, index) =>
                  `${item.id || item.img_url || 'photo'}_${index}`
                }
                renderItem={({ item, index }) => (
                  <ThumbnailItem
                    photo={item}
                    index={index}
                    taskTitle={room.id}
                    photosArray={roomPhotos}
                    onDelete={handleDeletePhoto}
                    openImageViewer={openImageViewer}
                    invertPercentage={invertPercentage}
                    isReadOnly={isReadOnly}
                    damagedItems={aiInspection?.damaged_items || []}
                    styles={styles}
                    colors={colors}
                  />
                )}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={
                  styles.previewContainer
                }
                ListEmptyComponent={
                  <View style={styles.emptyPhotos}>
                    <Ionicons
                      name="camera-outline"
                      size={40}
                      color={colors.mutedText}
                    />
  
                    <Text style={styles.emptyPhotosText}>
                      {tSafe('no_photos_yet', 'No photos yet')}
                    </Text>
  
                    <Text
                      style={styles.emptyPhotosSubtext}
                    >
                      {isExtraRoom
                        ? tSafe(
                            'photos_optional_message',
                            'Photos are optional for extra tasks'
                          )
                        : tSafe(
                            'tap_to_add_photos',
                            'Tap the button below to add photos'
                          )}
                    </Text>
                  </View>
                }
              />
            </View>
  
            <TouchableOpacity
              style={[
                styles.addPhotosButton,
                isReadOnly && styles.disabledButton,
              ]}
              onPress={() => openCamera(room.id)}
              disabled={isReadOnly}
            >
              <View style={styles.addButtonContent}>
                <Ionicons
                  name="add-circle"
                  size={24}
                  color="#FFFFFF"
                />
  
                <View style={styles.addButtonTextContainer}>
                  <Text style={styles.addButtonMainText}>
                    {isExtraRoom
                      ? tSafe(
                          'add_optional_photos',
                          'Add Optional Photos'
                        )
                      : roomPhotos.length >=
                          MINIMUM_ROOM_PHOTOS
                        ? tSafe(
                            'add_more_photos',
                            'Add More Photos'
                          )
                        : tSafe(
                            'take_photos',
                            'Take Photos'
                          )}
                  </Text>
  
                  <Text style={styles.addButtonSubText}>
                    {isReadOnly
                      ? tSafe(
                          'read_only_photos',
                          'Read only – no changes allowed'
                        )
                      : isExtraRoom
                        ? tSafe(
                            'document_additional_work',
                            'Document any additional cleaning work'
                          )
                        : roomPhotos.length >=
                            MINIMUM_ROOM_PHOTOS
                          ? tSafe(
                              'can_add_more_photos',
                              'You can add more photos if needed'
                            )
                          : tSafe(
                              'photos_needed',
                              '{count} more needed',
                              {
                                count: Math.max(
                                  0,
                                  MINIMUM_ROOM_PHOTOS -
                                    roomPhotos.length
                                ),
                              }
                            )}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
  
          {/* Tasks */}
          <View
            style={[
              styles.section,
              isExtraRoom && styles.extraSection,
            ]}
          >
            <View style={styles.sectionHeader}>
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={colors.primary}
              />
  
              <Text style={styles.sectionTitleInline}>
                {isExtraRoom
                  ? tSafe(
                      'additional_tasks',
                      'Additional Tasks'
                    )
                  : tSafe(
                      'cleaning_tasks',
                      'Cleaning Tasks'
                    )}
              </Text>
  
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {completedTasksCount}/{roomTasks.length}
                </Text>
              </View>
            </View>
  
            <View style={styles.taskProgress}>
              <View style={styles.taskProgressBar}>
                <View
                  style={[
                    styles.taskProgressFill,
                    {
                      width: `${
                        roomTasks.length > 0
                          ? (completedTasksCount /
                              roomTasks.length) *
                            100
                          : 0
                      }%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
  
              <Text style={styles.taskProgressText}>
                {completedTasksCount}{' '}
                {tSafe('of', 'of')} {roomTasks.length}{' '}
                {tSafe('tasks_completed', 'tasks completed')}
              </Text>
            </View>
  
            <View style={styles.taskList}>
              {roomTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  roomId={room.id}
                  isReadOnly={isReadOnly}
                  onToggle={handleTaskToggle}
                  colors={colors}
                  styles={styles}
                />
              ))}
  
              {roomTasks.length === 0 && (
                <View style={styles.noTasksContainer}>
                  <Ionicons
                    name="list-outline"
                    size={40}
                    color={colors.mutedText}
                  />
  
                  <Text style={styles.noTasksText}>
                    {tSafe(
                      'no_tasks_assigned',
                      'No tasks assigned'
                    )}
                  </Text>
                </View>
              )}
            </View>
          </View>
  
          {/* Requirements */}
          <View style={styles.requirementsSection}>
            <Text style={styles.requirementsTitle}>
              {tSafe(
                'to_complete',
                'To complete this {type}:',
                {
                  type: isExtraRoom
                    ? tSafe('section', 'section')
                    : tSafe('room', 'room'),
                }
              )}
            </Text>
  
            {!isExtraRoom && (
              <View style={styles.requirementItem}>
                <Ionicons
                  name={
                    aiInspection?.passed === true
                      ? 'checkmark-circle'
                      : aiInspection?.status === 'pending'
                        ? 'time-outline'
                        : aiInspection?.passed === false
                          ? 'close-circle'
                          : 'ellipse-outline'
                  }
                  size={20}
                  color={
                    aiInspection?.passed === true
                      ? colors.success
                      : aiInspection?.passed === false
                        ? colors.error
                        : colors.icon
                  }
                />

                <Text
                  style={[
                    styles.requirementText,
                    aiInspection?.passed === true &&
                      styles.requirementTextCompleted,
                    aiInspection?.passed === false && {
                      color: colors.error,
                      fontWeight: '600',
                    },
                  ]}
                >
                  {aiInspection?.passed === true
                    ? `AI Quality Check Passed (${aiInspection.cleanliness_score}/10)`
                    : aiInspection?.status === 'pending'
                      ? 'AI Quality Check in progress...'
                      : aiInspection?.passed === false
                        ? `AI Quality Check Failed (${aiInspection.cleanliness_score}/10) — Fix issues & retake photos`
                        : 'AI Quality Check (upload 3+ photos to verify)'}
                </Text>
              </View>
            )}

  
            <View style={styles.requirementItem}>
              <Ionicons
                name={
                  roomTasks.every((task) => task.value)
                    ? 'checkmark-circle'
                    : 'ellipse-outline'
                }
                size={20}
                color={
                  roomTasks.every((task) => task.value)
                    ? colors.success
                    : colors.icon
                }
              />
  
              <Text
                style={[
                  styles.requirementText,
                  roomTasks.every((task) => task.value) &&
                    styles.requirementTextCompleted,
                ]}
              >
                {tSafe(
                  'all_tasks_completed',
                  'All tasks completed ({count}/{total})',
                  {
                    count: completedTasksCount,
                    total: roomTasks.length,
                  }
                )}
              </Text>
            </View>
          </View>
        </ScrollView>
  
        {/* Room completion action */}
        <View style={styles.completionSection}>
          {roomComplete ? (
            room.completed ? (
              <View style={styles.alreadyCompleted}>
                <Ionicons
                  name="checkmark-done-circle"
                  size={24}
                  color={colors.success}
                />
  
                <Text style={styles.alreadyCompletedText}>
                  {room.name}{' '}
                  {tSafe(
                    'already_completed',
                    'is already completed'
                  )}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.markCompleteButton,
                  isReadOnly && styles.disabledButton,
                ]}
                onPress={() => markRoomComplete(room.id)}
                disabled={isReadOnly}
              >
                <Ionicons
                  name="checkmark-done"
                  size={24}
                  color="#FFFFFF"
                />
  
                <View
                  style={styles.markCompleteButtonTexts}
                >
                  <Text
                    style={styles.markCompleteButtonMain}
                  >
                    {tSafe(
                      'mark_room_complete',
                      'Mark {room} Complete',
                      { room: room.name }
                    )}
                  </Text>
  
                  <Text style={styles.incompleteRequirementsSub}>
                    {!isExtraRoom && roomPhotos.length < MINIMUM_ROOM_PHOTOS
                      ? `${MINIMUM_ROOM_PHOTOS - roomPhotos.length} more photos needed`
                      : roomTasks.some((task) => !task.value)
                        ? `${roomTasks.filter((task) => !task.value).length} more tasks remaining`
                        : !isExtraRoom && aiInspection?.status === 'pending'
                          ? 'Waiting for AI Quality Check to finish...'
                          : !isExtraRoom && aiInspection?.passed !== true
                            ? 'Fix flagged AI issues and retake photos to unlock'
                            : ''}
                  </Text>

                </View>
              </TouchableOpacity>
            )
          ) : (
            <View style={styles.incompleteRequirements}>
              <Ionicons
                name="alert-circle"
                size={24}
                color={colors.warning}
              />
  
              <View
                style={styles.incompleteRequirementsTexts}
              >
                <Text
                  style={styles.incompleteRequirementsMain}
                >
                  {tSafe(
                    'complete_requirements_to_finish',
                    'Complete requirements to finish'
                  )}
                </Text>
  
                <Text
                  style={styles.incompleteRequirementsSub}
                >
                  {!isExtraRoom &&
                    roomPhotos.length < MINIMUM_ROOM_PHOTOS &&
                    tSafe(
                      'more_photos_needed',
                      '{count} more photos, ',
                      {
                        count: MINIMUM_ROOM_PHOTOS -
                          roomPhotos.length,
                      }
                    )}
  
                  {
                    roomTasks.filter(
                      (task) => !task.value
                    ).length
                  }{' '}
                  {tSafe('more_tasks', 'more tasks')}
                </Text>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };
  
  // ---------------------------------------------------------
  // Main component
  // ---------------------------------------------------------
  
  const AfterPhoto = ({
    scheduleId,
    hostId,
    isReadOnly = false,
  }) => {
    const { theme } = useTheme();
  
    const colors = useMemo(
      () => getThemeColors(theme),
      [theme]
    );
  
    const styles = useMemo(
      () => createStyles(theme),
      [theme]
    );
  
    const { currentUserId, currentUser } = useContext(AuthContext);
  
    const cameraRef = useRef(null);
  
    const [tasks, setTasks] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [selectedImages, setSelectedImages] = useState({});
    const [isUploading, setIsUploading] = useState(false);
    const [photos, setPhotos] = useState([]);
  
    const [cleaningFee, setCleaningFee] = useState(0);
  
    const [cameraVisible, setCameraVisible] = useState(false);
    const [isImageViewerVisible, setImageViewerVisible] = useState(false);
  
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [currentImages, setCurrentImages] = useState([]);
  
    const [hostTokens, setHostPushTokens] = useState([]);
  
    const [selectedTaskTitle, setSelectedTaskTitle] = useState('');
    const [selectedRoom, setSelectedRoom] = useState(null);
    const [rooms, setRooms] = useState([]);
  
    const slideAnim = useRef(new Animated.Value(width)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
  
    const [roomToShow, setRoomToShow] = useState(null);
  
    const [permission, requestPermission] = useCameraPermissions();
    const [facing, setFacing] = useState('back');
    const [isCameraReady, setIsCameraReady] = useState(false);
    const [isSimulator, setIsSimulator] = useState(false);
  
    const pan = useRef(new Animated.ValueXY()).current;
    const overlayOpacity = useRef(new Animated.Value(1)).current;
  
    // -------------------------------------------------------
    // Simulator detection
    // -------------------------------------------------------
  
    useEffect(() => {
      if (Platform.OS === 'ios' && Platform.isPad) {
        setIsSimulator(true);
      }
    }, []);
  
    // -------------------------------------------------------
    // Image viewer gestures
    // -------------------------------------------------------
  
    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
  
        onPanResponderMove: Animated.event(
          [null, { dy: pan.y }],
          { useNativeDriver: false }
        ),
  
        onPanResponderRelease: (event, gesture) => {
          if (gesture.dy > 50) {
            Animated.timing(pan, {
              toValue: { x: 0, y: 300 },
              duration: 300,
              useNativeDriver: true,
            }).start();
  
            Animated.timing(overlayOpacity, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }).start();
          } else {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: true,
            }).start();
  
            Animated.spring(overlayOpacity, {
              toValue: 1,
              useNativeDriver: true,
            }).start();
          }
        },
      })
    ).current;
  
    // -------------------------------------------------------
    // Room workspace animation
    // -------------------------------------------------------
  
    useEffect(() => {
      if (selectedRoom) {
        setRoomToShow(selectedRoom);
  
        Animated.parallel([
          Animated.spring(slideAnim, {
            toValue: 0,
            useNativeDriver: true,
            tension: 80,
            friction: 12,
          }),
  
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();
      } else {
        Animated.parallel([
          Animated.spring(slideAnim, {
            toValue: width,
            useNativeDriver: true,
            tension: 80,
            friction: 12,
          }),
  
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start(({ finished }) => {
          if (finished) {
            setRoomToShow(null);
          }
        });
      }
    }, [selectedRoom, slideAnim, fadeAnim]);
  
    // -------------------------------------------------------
    // Camera and media permissions
    // -------------------------------------------------------
  
    // useEffect(() => {
    //   let cancelled = false;
  
    //   const requestPermissions = async () => {
    //     try {
    //       if (permission && !permission.granted) {
    //         await requestPermission();
    //       }
  
    //       const { status } =
    //         await ImagePicker.requestMediaLibraryPermissionsAsync();
  
    //       if (status !== 'granted') {
    //         console.log('Media library permission denied');
    //       }
    //     } catch (error) {
    //       if (!cancelled) {
    //         console.error('Error requesting media permissions:', error);
    //       }
    //     }
    //   };
  
    //   requestPermissions();
  
    //   return () => {
    //     cancelled = true;
    //   };
    // }, [permission, requestPermission]);

    useEffect(() => {
      let cancelled = false;
    
      const requestPermissions = async () => {
        try {
          // Only request camera permission if this screen captures new photos/videos;
          // the system photo picker does not require broad media library permissions.
          if (permission && !permission.granted) {
            await requestPermission();
          }
        } catch (error) {
          if (!cancelled) {
            console.error('Error requesting camera permission:', error);
          }
        }
      };
    
      requestPermissions();
    
      return () => {
        cancelled = true;
      };
    }, [permission, requestPermission]);
  
    // -------------------------------------------------------
    // Cleanliness helpers
    // -------------------------------------------------------
  
    const invertPercentage = useCallback((score) => {
      return 100 - score * 10;
    }, []);
  
    const getCleanlinessLabel = useCallback((score) => {
      if (score <= 35) {
        return tSafe('needs_deep_cleaning', 'Needs Deep Cleaning');
      }
  
      if (score <= 40) {
        return tSafe('requires_attention', 'Requires Attention');
      }
  
      return tSafe('very_clean', 'Very Clean');
    }, []);
  
    const getCleanlinessColor = useCallback(
      (score) => {
        if (score <= 35) return colors.error;
        if (score <= 40) return colors.warning;
  
        return colors.success;
      },
      [colors]
    );
  
    // -------------------------------------------------------
    // Fetch checklist and photos
    // -------------------------------------------------------
  
    const fetchImages = useCallback(async () => {
      if (!scheduleId || !currentUserId) return;
  
      setIsLoading(true);
  
      try {
        const response =
          await userService.getUpdatedImageUrls(scheduleId);
  
        const res = response?.data?.data;
  
        if (!res) {
          setSelectedImages({});
          setTasks({});
          setRooms([]);
          return;
        }
  
        const assignedCleaners = Array.isArray(res.assignedTo)
          ? res.assignedTo
          : [];
  
        const cleaner = assignedCleaners.find(
          (item) =>
            String(item.cleanerId) === String(currentUserId)
        );
  
        if (!cleaner?.checklist?.details) {
          setSelectedImages({});
          setTasks({});
          setRooms([]);
          return;
        }
  
        const details = cleaner.checklist.details;
  
        setSelectedImages(details);
        setTasks(details);
  
        const roomArray = Object.keys(details).map((key) => {
          const roomData = details[key] || {};
  
          const isExtraRoom = key === 'Extra';
  
          const roomTasks = Array.isArray(roomData.tasks)
            ? roomData.tasks
            : [];
  
          const roomPhotos = Array.isArray(roomData.photos)
            ? roomData.photos
            : [];
  
          const allTasksComplete = roomTasks.every(
            (task) => task.value === true
          );
  
          const photosComplete =
            isExtraRoom ||
            roomPhotos.length >= MINIMUM_ROOM_PHOTOS;
  
          return {
            id: key,
  
            name: isExtraRoom
              ? tSafe('extra_tasks', 'Extra Tasks')
              : formatRoomTitle(key),
  
            type: isExtraRoom
              ? 'extra'
              : key.split('_')[0],
  
            tasks: roomTasks,
            photos: roomPhotos,
  
            completed: allTasksComplete && photosComplete,
            isExtra: isExtraRoom,
          };
        });
  
        setRooms(roomArray);
  
        setCleaningFee(cleaner.checklist.price || 0);
      } catch (error) {
        console.error('Error fetching after photos:', error);
  
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'failed_load_photos',
            'Unable to load cleaning photos. Please try again.'
          )
        );
      } finally {
        setIsLoading(false);
      }
    }, [scheduleId, currentUserId]);
  
    // -------------------------------------------------------
    // Fetch host push tokens
    // -------------------------------------------------------
  
    const fetchHostPushTokens = useCallback(async () => {
      if (!hostId) {
        setHostPushTokens([]);
        return;
      }
  
      try {
        const response =
          await userService.getUserPushTokens(hostId);
  
        setHostPushTokens(response?.data?.tokens || []);
      } catch (error) {
        console.error('Error fetching host push tokens:', error);
        setHostPushTokens([]);
      }
    }, [hostId]);
  
    // -------------------------------------------------------
    // Refresh when screen receives focus
    // -------------------------------------------------------
  
    useFocusEffect(
      useCallback(() => {
        let active = true;
  
        const fetchData = async () => {
          if (!active) return;
  
          await Promise.all([
            fetchImages(),
            fetchHostPushTokens(),
          ]);
        };
  
        fetchData().catch((error) => {
          console.error('Error refreshing after-photo screen:', error);
        });
  
        return () => {
          active = false;
        };
      }, [fetchImages, fetchHostPushTokens])
    );
  
    // -------------------------------------------------------
    // Reset viewer animations
    // -------------------------------------------------------
  
    useEffect(() => {
      if (currentImages[currentImageIndex]?.cleanliness) {
        pan.setValue({ x: 0, y: 0 });
        overlayOpacity.setValue(1);
      }
    }, [
      currentImageIndex,
      currentImages,
      pan,
      overlayOpacity,
    ]);
  
    // -------------------------------------------------------
    // Open image viewer
    // -------------------------------------------------------
  
    const openImageViewer = useCallback(
      (images, index, category) => {
        pan.setValue({ x: 0, y: 0 });
        overlayOpacity.setValue(1);

        const roomInsp = selectedImages?.[category]?.ai_inspection || {};
        const allDamaged = Array.isArray(roomInsp.damaged_items)
          ? roomInsp.damaged_items
          : [];
        const allMissing = Array.isArray(roomInsp.missing_items)
          ? roomInsp.missing_items
          : [];

        const formattedImages = images.map((photo) => {
          const score = invertPercentage(
            photo.cleanliness?.individual_overall || 0
          );

          const status = getCleanlinessLabel(score);

          const imageUrl =
            status === tSafe('very_clean', 'Very Clean')
              ? photo.img_url
              : photo.cleanliness?.heatmap_url || photo.img_url;

          const rawUrl = photo.img_url || imageUrl;

          const damageBoxes = allDamaged
            .filter(
              (d) =>
                (d.photo_url === rawUrl || d.photo_url === imageUrl) &&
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
                (m.baseline_photo_url === rawUrl ||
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
            cleanliness: photo.cleanliness,
            boxes: [...damageBoxes, ...missingBoxes],
            props: {
              source: { uri: imageUrl },
            },
            category,
          };
        });

        setCurrentImages(formattedImages);
        setCurrentImageIndex(index);
        setImageViewerVisible(true);
      },
      [
        pan,
        overlayOpacity,
        invertPercentage,
        getCleanlinessLabel,
        selectedImages,
      ]
    );

  
    // -------------------------------------------------------
    // Take a picture
    // -------------------------------------------------------
  
    const takePicture = async () => {
      if (isReadOnly) {
        Alert.alert(
          tSafe('read_only', 'Read Only'),
          tSafe(
            'read_only_message',
            'You cannot add photos after submitting.'
          )
        );
  
        return;
      }
  
      if (photos.length >= MAX_IMAGES_UPLOAD) {
        Alert.alert(
          tSafe('limit_reached_title', 'Limit reached'),
          tSafe(
            'max_photos_allowed',
            'Maximum {count} photos allowed',
            { count: MAX_IMAGES_UPLOAD }
          )
        );
  
        return;
      }
  
      if (isSimulator || !permission?.granted) {
        await pickImageFromLibrary();
        return;
      }
  
      if (!cameraRef.current || !isCameraReady) {
        await pickImageFromLibrary();
        return;
      }
  
      try {
        const photo =
          await cameraRef.current.takePictureAsync({
            quality: 0.8,
            base64: true,
            exif: false,
            skipProcessing: true,
          });
  
        const newPhoto = {
          uri: photo.uri,
          base64: photo.base64,
          filename: `photo_${Date.now()}.jpg`,
          file: `data:image/jpeg;base64,${photo.base64}`,
        };
  
        setPhotos((previous) => {
          if (previous.length >= MAX_IMAGES_UPLOAD) {
            return previous;
          }
  
          return [...previous, newPhoto];
        });
      } catch (error) {
        console.error('Camera error:', error);
  
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'failed_capture_image',
            'Failed to capture image. Using photo library instead.'
          )
        );
  
        await pickImageFromLibrary();
      }
    };
  
    // -------------------------------------------------------
    // Pick photos from library
    // -------------------------------------------------------
  
    const pickImageFromLibrary = async () => {
      if (isReadOnly) {
        Alert.alert(
          tSafe('read_only', 'Read Only'),
          tSafe(
            'read_only_message',
            'You cannot add photos after submitting.'
          )
        );
  
        return;
      }
  
      const remainingSlots =
        MAX_IMAGES_UPLOAD - photos.length;
  
      if (remainingSlots <= 0) {
        Alert.alert(
          tSafe('limit_reached_title', 'Limit reached'),
          tSafe(
            'max_photos_allowed',
            'Maximum {count} photos allowed',
            { count: MAX_IMAGES_UPLOAD }
          )
        );
  
        return;
      }
  
      try {
        const result =
          await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: false,
            quality: 0.8,
            base64: true,
            allowsMultipleSelection: true,
            selectionLimit: remainingSlots,
          });
  
        if (result.canceled) return;
  
        const newPhotos = result.assets.map(
          (asset, index) => ({
            uri: asset.uri,
            base64: asset.base64,
            filename: `photo_${Date.now()}_${index}.jpg`,
            file: asset.base64
              ? `data:image/jpeg;base64,${asset.base64}`
              : asset.uri,
          })
        );
  
        setPhotos((previous) => {
          const availableSlots =
            MAX_IMAGES_UPLOAD - previous.length;
  
          if (newPhotos.length > availableSlots) {
            Alert.alert(
              tSafe('limit_reached_title', 'Limit reached'),
              tSafe(
                'max_photos_allowed',
                'Maximum {count} photos allowed',
                { count: MAX_IMAGES_UPLOAD }
              )
            );
          }
  
          return [
            ...previous,
            ...newPhotos.slice(0, availableSlots),
          ];
        });
      } catch (error) {
        console.error('Image picker error:', error);
  
        Alert.alert(
          tSafe('error_title', 'Error'),
          tSafe(
            'failed_pick_image',
            'Failed to pick image from library'
          )
        );
      }
    };
  
    // -------------------------------------------------------
    // Camera controls
    // -------------------------------------------------------
  
    const flipCamera = () => {
      setFacing((previous) =>
        previous === 'back' ? 'front' : 'back'
      );
    };
  
    const openCamera = (taskTitle) => {
      if (isReadOnly) {
        Alert.alert(
          tSafe('read_only', 'Read Only'),
          tSafe(
            'read_only_message',
            'You cannot add photos after submitting.'
          )
        );
  
        return;
      }
  
      setSelectedTaskTitle(taskTitle);
      setPhotos([]);
      setIsCameraReady(false);
      setCameraVisible(true);

      // Poll once after 5 seconds so the background RQ AI inspection score updates live
      setTimeout(() => {
        fetchImages();
      }, 5000);
    };
  
    const onCloseCamera = () => {
      setCameraVisible(false);
      setPhotos([]);
      setIsCameraReady(false);
    };
  
    // -------------------------------------------------------
    // Validate checklist before completing cleaning
    // -------------------------------------------------------
  
    const validateTasks = useCallback(() => {
      if (
        !selectedImages ||
        Object.keys(selectedImages).length === 0
      ) {
        Alert.alert(
          tSafe('validation_error_title', 'Validation Error'),
          tSafe(
            'no_tasks_or_images',
            'No tasks or images found for validation.'
          )
        );
  
        return false;
      }
  
      const invalidCategories = [];
      const insufficientImageCategories = [];
  
      Object.keys(selectedImages).forEach((category) => {
        const categoryData = selectedImages[category];
  
        if (
          !categoryData ||
          !Array.isArray(categoryData.tasks)
        ) {
          invalidCategories.push(category);
          return;
        }
  
        const categoryTasks = categoryData.tasks;
        const categoryPhotos = categoryData.photos || [];
  
        const isExtraRoom = category === 'Extra';
  
        const allTasksComplete = categoryTasks.every(
          (task) => task.value === true
        );
  
        if (!allTasksComplete) {
          invalidCategories.push(category);
        }
  
        if (
          !isExtraRoom &&
          categoryPhotos.length < MINIMUM_ROOM_PHOTOS
        ) {
          insufficientImageCategories.push(category);
        }
      });
  
      if (
        invalidCategories.length > 0 ||
        insufficientImageCategories.length > 0
      ) {
        let errorMessage = '';
  
        if (invalidCategories.length > 0) {
          errorMessage += tSafe(
            'incomplete_tasks',
            'Incomplete tasks in: {categories}.\n',
            {
              categories: invalidCategories.join(', '),
            }
          );
        }
  
        if (insufficientImageCategories.length > 0) {
          errorMessage += tSafe(
            'insufficient_images',
            'Insufficient images in: {categories}.',
            {
              categories:
                insufficientImageCategories.join(', '),
            }
          );
        }
  
        Alert.alert(
          tSafe('validation_error_title', 'Validation Error'),
          errorMessage
        );
  
        return false;
      }
  
      return true;
    }, [selectedImages]);
  
    // -------------------------------------------------------
    // Upload photos
    // -------------------------------------------------------
  
    const onSubmit = async () => {
      if (isReadOnly) {
        Alert.alert(
          tSafe('read_only', 'Read Only'),
          tSafe(
            'read_only_message',
            'You cannot upload photos after submitting.'
          )
        );
  
        return;
      }
  
      if (photos.length === 0) {
        Alert.alert(
          tSafe('no_photos_title', 'No Photos'),
          tSafe(
            'take_photo_before_upload',
            'Please take at least one photo before uploading.'
          )
        );
  
        return;
      }
  
      if (photos.length > MAX_IMAGES_UPLOAD) {
        Alert.alert(
          tSafe(
            'upload_limit_exceeded_title',
            'Upload Limit Exceeded'
          ),
          tSafe(
            'max_photos_allowed_upload',
            'You can only upload up to {count} images at a time.',
            { count: MAX_IMAGES_UPLOAD }
          )
        );
  
        return;
      }
  
      setIsUploading(true);
  
      const imagesToUpload = photos.map((photo) => ({
        filename: photo.filename,
        file: photo.file,
      }));
  
      const data = {
        photo_type: 'after_photos',
        scheduleId,
        images: imagesToUpload,
        currentUserId,
        task_title: selectedTaskTitle,
        updated_tasks: selectedImages,
      };
  
      try {
        const response =
          await userService.uploadTaskPhotos(data);
  
        if (
          response?.status === 200 ||
          response?.status === 201
        ) {
          Alert.alert(
            tSafe('upload_successful_title', 'Upload Successful'),
            tSafe(
              'photos_uploaded_count',
              '{count} photos have been uploaded successfully!',
              { count: photos.length }
            )
          );
  
          setPhotos([]);
          setCameraVisible(false);
  
          await fetchImages();
        } else {
          Alert.alert(
            tSafe('upload_failed_title', 'Upload Failed'),
            tSafe(
              'upload_error_message',
              'An error occurred while uploading your photos.'
            )
          );
        }
      } catch (error) {
        console.error('Error uploading photos:', error);
  
        Alert.alert(
          tSafe('upload_failed_title', 'Upload Failed'),
          error?.response?.data?.detail ||
            tSafe(
              'upload_error_message',
              'An error occurred while uploading your photos.'
            )
        );
      } finally {
        setIsUploading(false);
      }
    };
  
    // -------------------------------------------------------
    // Update checklist in backend
    // -------------------------------------------------------
  
    const updateTasksInBackend = useCallback(
      async (category, updatedTasks) => {
        if (isReadOnly) return;
  
        try {
          const data = {
            scheduleId,
            cleanerId: currentUserId,
            category,
            tasks: updatedTasks,
          };
  
          await userService.updateChecklist(data);
        } catch (error) {
          console.error(
            'Error updating checklist:',
            error
          );
        }
      },
      [scheduleId, currentUserId, isReadOnly]
    );
  
    // -------------------------------------------------------
    // Toggle checklist item
    // -------------------------------------------------------
  
    const handleTaskToggle = useCallback(
      (category, taskId) => {
        if (isReadOnly) return;
  
        setSelectedImages((previous) => {
          const categoryData = previous[category];
  
          if (!categoryData) return previous;
  
          const updatedTasks = (
            categoryData.tasks || []
          ).map((task) =>
            task.id === taskId
              ? { ...task, value: !task.value }
              : task
          );
  
          const updatedCategory = {
            ...categoryData,
            tasks: updatedTasks,
          };
  
          const updatedImages = {
            ...previous,
            [category]: updatedCategory,
          };
  
          updateTasksInBackend(category, updatedTasks);
  
          return updatedImages;
        });
      },
      [isReadOnly, updateTasksInBackend]
    );
  
    // -------------------------------------------------------
    // Remove pending photo
    // -------------------------------------------------------
  
    const removePhoto = (index) => {
      if (isReadOnly) return;
  
      setPhotos((previous) =>
        previous.filter((_, photoIndex) => photoIndex !== index)
      );
    };
  
    // -------------------------------------------------------
    // Delete uploaded photo
    // -------------------------------------------------------
  
    const handleDeletePhoto = async (
      indexToDelete,
      category
    ) => {
      if (isReadOnly) return;
  
      try {
        const categoryData = selectedImages[category];
  
        const categoryPhotos = categoryData?.photos || [];
  
        const photoToDelete =
          categoryPhotos[indexToDelete];
  
        if (!photoToDelete) {
          Alert.alert(
            tSafe('error_title', 'Error'),
            tSafe('photo_not_found', 'Photo not found')
          );
  
          return;
        }
  
        const originalFilename =
          photoToDelete.img_url?.split('/').pop();
  
        const heatmapFilename =
          photoToDelete.cleanliness?.heatmap_url
            ?.split('/')
            .pop();
  
        const updatedPhotos = categoryPhotos.filter(
          (_, index) => index !== indexToDelete
        );
  
        const updatedCategory = {
          ...categoryData,
          photos: updatedPhotos,
        };
  
        const updatedImages = {
          ...selectedImages,
          [category]: updatedCategory,
        };
  
        setSelectedImages(updatedImages);
        setTasks(updatedImages);
  
        setRooms((previous) =>
          previous.map((room) =>
            room.id === category
              ? {
                  ...room,
                  photos: updatedPhotos,
                }
              : room
          )
        );
  
        const data = {
          originalFilename,
          heatmapFilename,
          category,
          scheduleId,
        };
  
        await userService.deleteSpaceAfterPhoto(data);
  
        await fetchImages();
      } catch (error) {
        console.error('Photo deletion failed:', error);
  
        await fetchImages();
  
        Alert.alert(
          tSafe('deletion_failed_title', 'Deletion Failed'),
          error?.response?.data?.detail ||
            tSafe(
              'could_not_delete_photo',
              'Could not delete photo'
            )
        );
      }
    };
  
    // -------------------------------------------------------
    // Room progress
    // -------------------------------------------------------
  
    const getRoomProgress = useCallback(
      (room) => {
        const roomData = selectedImages[room.id];
  
        if (!roomData) return 0;
  
        const isExtraRoom = room.id === 'Extra';
  
        const roomTasks = roomData.tasks || [];
        const roomPhotos = roomData.photos || [];
  
        const taskProgress =
          roomTasks.length > 0
            ? (roomTasks.filter((task) => task.value).length /
                roomTasks.length) *
              (isExtraRoom ? 100 : 50)
            : 0;
  
        const photoProgress = isExtraRoom
          ? 0
          : Math.min(
              (roomPhotos.length / MINIMUM_ROOM_PHOTOS) * 50,
              50
            );
  
        return Math.min(taskProgress + photoProgress, 100);
      },
      [selectedImages]
    );
  
    // -------------------------------------------------------
    // Check whether room is complete
    // -------------------------------------------------------
  
    const isRoomComplete = useCallback(
      (room) => {
        const roomData = selectedImages[room.id];
    
        if (!roomData) return false;
    
        const isExtraRoom = room.id === 'Extra';
    
        const roomTasks = roomData.tasks || [];
        const roomPhotos = roomData.photos || [];
        const aiInspection = roomData.ai_inspection || {};
    
        const tasksComplete = roomTasks.every(
          (task) => task.value === true
        );
    
        const photosComplete =
          isExtraRoom ||
          roomPhotos.length >= MINIMUM_ROOM_PHOTOS;
    
        // Require AI inspection to pass (allow bypass only if AI service itself errored)
        const aiPassed =
          isExtraRoom ||
          aiInspection.passed === true ||
          aiInspection.status === 'failed';
    
        return tasksComplete && photosComplete && aiPassed;
      },
      [selectedImages]
    );
    
  
    const completedRoomCount = rooms.filter((room) =>
      isRoomComplete(room)
    ).length;
  
    const roomCompletionPercentage =
      rooms.length > 0
        ? (completedRoomCount / rooms.length) * 100
        : 0;
  
    const allRoomsComplete =
      rooms.length > 0 &&
      rooms.every((room) => isRoomComplete(room));
  
    // -------------------------------------------------------
    // Mark room complete
    // -------------------------------------------------------
  
    const markRoomComplete = (roomId) => {
      if (isReadOnly) return;
  
      const room = rooms.find((item) => item.id === roomId);
  
      if (!room || !isRoomComplete(room)) return;
  
      Alert.alert(
        tSafe('mark_room_complete_title', 'Mark Room Complete'),
        tSafe(
          'mark_room_complete_confirmation',
          'Are you sure this room is fully cleaned and all photos are taken?'
        ),
        [
          {
            text: tSafe('cancel', 'Cancel'),
            style: 'cancel',
          },
          {
            text: tSafe('mark_complete', 'Mark Complete'),
            onPress: () => {
              setRooms((previous) =>
                previous.map((item) =>
                  item.id === roomId
                    ? { ...item, completed: true }
                    : item
                )
              );
  
              Alert.alert(
                tSafe('success_title', 'Success'),
                tSafe(
                  'room_marked_complete',
                  'Room marked as complete!'
                )
              );
            },
          },
        ]
      );
    };
  
    // -------------------------------------------------------
    // Submit cleaning completion
    // -------------------------------------------------------
  
    const submitCompletion = useCallback(async () => {
      if (isReadOnly) {
        Alert.alert(
          tSafe('read_only', 'Read Only'),
          tSafe(
            'read_only_message',
            'You cannot submit after this job has been completed.'
          )
        );
  
        return;
      }
  
      if (!allRoomsComplete) {
        Alert.alert(
          tSafe('incomplete_rooms_title', 'Incomplete Rooms'),
          tSafe(
            'complete_all_rooms_first',
            'Please complete all rooms before finishing cleaning.'
          )
        );
  
        return;
      }
  
      if (!validateTasks()) return;
  
      setIsLoading(true);
  
      try {
        await userService.finishCleaning({
          scheduleId,
          cleanerId: currentUserId,
          completed_tasks: selectedImages,
          fee: parseFloat(cleaningFee) || 0,
          completionTime: new Date(),
        });
  
        const firstName = currentUser?.firstname || '';
        const lastName = currentUser?.lastname || '';
  
        try {
          if (hostTokens.length > 0) {
            await sendPushNotifications(
              hostTokens,
              tSafe(
                'cleaner_completed_cleaning_title',
                '{name} Completed Cleaning',
                { name: firstName }
              ),
              tSafe(
                'cleaner_completed_cleaning_message',
                '{firstname} {lastname} has completed the cleaning.',
                {
                  firstname: firstName,
                  lastname: lastName,
                }
              ),
              {
                screen: ROUTES.host_task_progress,
                params: { scheduleId },
              }
            );
          }
        } catch (notificationError) {
          console.error(
            'Unable to notify host:',
            notificationError
          );
        }
  
        Alert.alert(
          tSafe('success_title', 'Success'),
          tSafe(
            'cleaning_completed',
            'Cleaning completed successfully!'
          )
        );
  
        await fetchImages();
      } catch (error) {
        console.error(
          'Error completing cleaning:',
          error
        );
  
        Alert.alert(
          tSafe('error_title', 'Error'),
          error?.response?.data?.detail ||
            tSafe(
              'completion_failed',
              'Unable to complete cleaning. Please try again.'
            )
        );
      } finally {
        setIsLoading(false);
      }
    }, [
      isReadOnly,
      allRoomsComplete,
      validateTasks,
      scheduleId,
      currentUserId,
      selectedImages,
      cleaningFee,
      currentUser,
      hostTokens,
      fetchImages,
    ]);
  
    // -------------------------------------------------------
    // Main render
    // -------------------------------------------------------
  
    return (
      <SafeAreaView style={styles.container}>
        {/* Image viewer */}
        <RNModal
          isVisible={isImageViewerVisible}
          style={styles.fullScreenModal}
          onBackdropPress={() =>
            setImageViewerVisible(false)
          }
          onBackButtonPress={() =>
            setImageViewerVisible(false)
          }
        >
          <View style={styles.modalContainer}>
            <ImageViewer
              imageUrls={currentImages}
              index={currentImageIndex}
              backgroundColor="#000000"
              enableSwipeDown
              enableImageZoom
              onSwipeDown={() =>
                setImageViewerVisible(false)
              }
              renderImage={(props) => {
                const slideUrl = props.source?.uri;
                const matchedSlide =
                  currentImages.find((img) => img.url === slideUrl) ||
                  currentImages[currentImageIndex];
                const boxes = matchedSlide?.boxes || [];

                return (
                  <View style={{ width: '100%', height: '100%' }}>
                    <Image
                      source={props.source}
                      style={styles.fullSizeImage}
                      contentFit="contain"
                    />
                    {boxes.map((b, bIdx) => (
                      <View
                        key={`full-box-${bIdx}`}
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
                            <Text
                              style={{
                                color: '#FFFFFF',
                                fontSize: 11,
                                fontWeight: '800',
                              }}
                              numberOfLines={1}
                            >
                              {b.label}
                            </Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                );
              }}

            />
  
            {currentImages[currentImageIndex]?.cleanliness && (
              <Animated.View
                style={[
                  styles.analysisPanel,
                  {
                    transform: [
                      { translateY: pan.y },
                    ],
                    opacity: overlayOpacity,
                  },
                ]}
                {...panResponder.panHandlers}
              >
                <View style={styles.dragHandle} />
  
                <View style={styles.analysisContent}>
                  <Text style={styles.analysisTitle}>
                    {tSafe(
                      'cleanliness_analysis',
                      'CLEANLINESS ANALYSIS'
                    )}
                  </Text>
  
                  <View style={styles.scoreSection}>
                    <Text style={styles.analysisSectionTitle}>
                      {tSafe('this_photo', 'THIS PHOTO')}
                    </Text>
  
                    <View style={styles.scoreRow}>
                      <View style={styles.scoreText}>
                        <Text style={styles.scorePercentage}>
                          {invertPercentage(
                            currentImages[currentImageIndex]
                              .cleanliness.individual_overall || 0
                          ).toFixed(0)}
                          %
                        </Text>
  
                        <Text style={styles.scoreLabel}>
                          {getCleanlinessLabel(
                            invertPercentage(
                              currentImages[currentImageIndex]
                                .cleanliness.individual_overall || 0
                            )
                          )}
                        </Text>
                      </View>
  
                      <CircularProgress
                        value={invertPercentage(
                          currentImages[currentImageIndex]
                            .cleanliness.individual_overall || 0
                        )}
                        radius={35}
                        activeStrokeColor={getCleanlinessColor(
                          invertPercentage(
                            currentImages[currentImageIndex]
                              .cleanliness.individual_overall || 0
                          )
                        )}
                        inActiveStrokeColor="#3A3A3A"
                        maxValue={100}
                      />
                    </View>
                  </View>
  
                  <Text style={styles.analysisSectionTitle}>
                    {tSafe('main_issues', 'MAIN ISSUES')}
                  </Text>
  
                  <View style={styles.issuesList}>
                    {Object.entries(
                      currentImages[currentImageIndex]
                        .cleanliness.scores || {}
                    )
                      .sort(([, a], [, b]) => b - a)
                      .slice(0, 3)
                      .map(([factor, score]) => (
                        <View
                          key={factor}
                          style={styles.issueItem}
                        >
                          <Text style={styles.issueName}>
                            {factor
                              .replace(/_/g, ' ')
                              .toUpperCase()}
                          </Text>
  
                          <Text
                            style={[
                              styles.issueScore,
                              {
                                color: getCleanlinessColor(
                                  100 - score * 10
                                ),
                              },
                            ]}
                          >
                            {(100 - score * 10).toFixed(0)}%
                          </Text>
                        </View>
                      ))}
                  </View>
                </View>
              </Animated.View>
            )}
  
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() =>
                setImageViewerVisible(false)
              }
            >
              <Ionicons
                name="close"
                size={24}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        </RNModal>
  
        {/* Camera modal */}
        <RNModal
          isVisible={cameraVisible}
          style={styles.fullScreenModal}
          onBackdropPress={onCloseCamera}
          onBackButtonPress={onCloseCamera}
        >
          <View style={styles.cameraModalContainer}>
            <View style={styles.cameraHeader}>
              <TouchableOpacity
                style={styles.cameraCloseButton}
                onPress={onCloseCamera}
              >
                <Ionicons
                  name="chevron-down"
                  size={28}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
  
              {!isSimulator && permission?.granted && (
                <TouchableOpacity
                  style={styles.flipButton}
                  onPress={flipCamera}
                >
                  <Ionicons
                    name="camera-reverse"
                    size={24}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>
              )}
            </View>
  
            {isSimulator ? (
              <View style={styles.simulatorContainer}>
                <Ionicons
                  name="images-outline"
                  size={64}
                  color="#FFFFFF"
                />
  
                <Text style={styles.simulatorText}>
                  {tSafe(
                    'camera_not_available_simulator',
                    'Camera not available in simulator'
                  )}
                </Text>
  
                <Text style={styles.simulatorSubtext}>
                  {tSafe(
                    'use_pick_from_library',
                    'Use "Pick from Library" button below to add photos'
                  )}
                </Text>
              </View>
            ) : !permission ? (
              <View style={styles.permissionContainer}>
                <ActivityIndicator
                  size="large"
                  color="#FFFFFF"
                />
  
                <Text style={styles.permissionText}>
                  {tSafe(
                    'requesting_camera_permission',
                    'Requesting camera permission...'
                  )}
                </Text>
              </View>
            ) : !permission.granted ? (
              <View style={styles.permissionContainer}>
                <Ionicons
                  name="camera-off"
                  size={48}
                  color="#FFFFFF"
                />
  
                <Text style={styles.permissionText}>
                  {tSafe(
                    'no_access_camera',
                    'No access to camera'
                  )}
                </Text>
  
                <TouchableOpacity
                  style={styles.permissionButton}
                  onPress={() => {
                    setCameraVisible(false);
  
                    Alert.alert(
                      tSafe(
                        'permission_required_title',
                        'Permission Required'
                      ),
                      tSafe(
                        'enable_camera_permissions',
                        'Please enable camera permissions in your device settings.'
                      ),
                      [
                        {
                          text: tSafe('ok', 'OK'),
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.permissionButtonText}>
                    {tSafe('ok', 'OK')}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <CameraView
                style={styles.camera}
                facing={facing}
                ref={cameraRef}
                onCameraReady={() =>
                  setIsCameraReady(true)
                }
              >
                <View style={styles.photoCounter}>
                  <Ionicons
                    name="images-outline"
                    size={16}
                    color="#FFFFFF"
                  />
  
                  <Text style={styles.photoCounterText}>
                    {photos.length}/{MAX_IMAGES_UPLOAD}
                  </Text>
                </View>
  
                <View style={styles.cameraControls}>
                  <TouchableOpacity
                    style={styles.captureButton}
                    onPress={takePicture}
                    disabled={
                      photos.length >= MAX_IMAGES_UPLOAD
                    }
                  >
                    <View
                      style={styles.captureButtonInner}
                    >
                      <Ionicons
                        name="camera"
                        size={32}
                        color="#FFFFFF"
                      />
                    </View>
                  </TouchableOpacity>
                </View>
              </CameraView>
            )}
  
            <View style={styles.bottomSection}>
              {photos.length === 0 &&
                !isReadOnly && (
                  <TouchableOpacity
                    style={styles.libraryButtonBottom}
                    onPress={pickImageFromLibrary}
                  >
                    <Ionicons
                      name="images"
                      size={20}
                      color="#FFFFFF"
                    />
  
                    <Text
                      style={styles.libraryButtonBottomText}
                    >
                      {tSafe(
                        'pick_from_library',
                        'Pick from Library'
                      )}
                    </Text>
                  </TouchableOpacity>
                )}
  
              {photos.length > 0 && (
                <>
                  <View style={styles.thumbnailSection}>
                    <Text style={styles.thumbnailTitle}>
                      {tSafe(
                        'selected_photos',
                        'Selected Photos'
                      )}
                    </Text>
  
                    <FlatList
                      data={photos}
                      horizontal
                      keyExtractor={(item, index) =>
                        `${item.filename}_${index}`
                      }
                      renderItem={({ item, index }) => (
                        <View
                          style={styles.thumbnailWrapper}
                        >
                          <Image
                            source={{
                              uri: item.uri || item.file,
                            }}
                            style={styles.preview}
                            contentFit="cover"
                          />
  
                          {!isReadOnly && (
                            <TouchableOpacity
                              onPress={() =>
                                removePhoto(index)
                              }
                              style={styles.removeButton}
                            >
                              <Ionicons
                                name="close-circle"
                                size={20}
                                color="#FFFFFF"
                              />
                            </TouchableOpacity>
                          )}
  
                          <View style={styles.previewNumber}>
                            <Text
                              style={styles.previewNumberText}
                            >
                              {index + 1}
                            </Text>
                          </View>
                        </View>
                      )}
                      contentContainerStyle={
                        styles.previewContainer
                      }
                      showsHorizontalScrollIndicator={false}
                    />
                  </View>
  
                  <TouchableOpacity
                    style={[
                      styles.uploadButton,
                      (isUploading || isReadOnly) &&
                        styles.uploadButtonDisabled,
                    ]}
                    onPress={onSubmit}
                    disabled={isUploading || isReadOnly}
                  >
                    {isUploading ? (
                      <ActivityIndicator
                        size="small"
                        color="#FFFFFF"
                      />
                    ) : (
                      <>
                        <Ionicons
                          name="cloud-upload-outline"
                          size={22}
                          color="#FFFFFF"
                        />
  
                        <Text style={styles.uploadButtonText}>
                          {isReadOnly
                            ? tSafe(
                                'read_only_upload',
                                'Read Only'
                              )
                            : tSafe(
                                'upload_photos',
                                'Upload {count} photo{plural}',
                                {
                                  count: photos.length,
                                  plural:
                                    photos.length !== 1
                                      ? 's'
                                      : '',
                                }
                              )}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
  
              {photos.length === 0 &&
                !isReadOnly && (
                  <Text style={styles.cameraInstructions}>
                    {tSafe(
                      'camera_instructions',
                      'Tap the camera button to capture photos'
                    )}
                  </Text>
                )}
            </View>
          </View>
        </RNModal>
  
        {/* Main content */}
        {cameraVisible ? null : (
          <View style={styles.mainContent}>
            {isLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator
                  size="large"
                  color={colors.primary}
                />
  
                <Text style={styles.loadingText}>
                  {tSafe('loading', 'Loading...')}
                </Text>
              </View>
            ) : (
              <>
                <View
                  style={[
                    styles.roomListContainer,
                    roomToShow && styles.hiddenRoomList,
                  ]}
                  pointerEvents={
                    roomToShow ? 'none' : 'auto'
                  }
                >
                  <View style={styles.header}>
                    <Text style={styles.headline}>
                      {tSafe(
                        'after_photos_tasks',
                        'After Photos & Tasks'
                      )}
                    </Text>
  
                    <Text style={styles.subtitle}>
                      {tSafe(
                        'complete_rooms_order',
                        'Complete rooms in any order. Each room needs 3+ photos (except Extra Tasks) and all tasks checked.'
                      )}
                    </Text>
  
                    <View style={styles.minimalProgressRow}>
                      <View style={styles.minimalProgressLeft}>
                        <Text
                          style={styles.minimalProgressTitle}
                        >
                          {tSafe('progress', 'Progress')}
                        </Text>
  
                        <View
                          style={styles.minimalProgressBar}
                        >
                          <View
                            style={[
                              styles.minimalProgressFill,
                              {
                                width: `${roomCompletionPercentage}%`,
                                backgroundColor: colors.primary,
                              },
                            ]}
                          />
                        </View>
                      </View>
  
                      <View
                        style={styles.minimalProgressRight}
                      >
                        <Text
                          style={styles.minimalProgressPercentage}
                        >
                          {Math.round(
                            roomCompletionPercentage
                          )}
                          %
                        </Text>
  
                        <Text
                          style={styles.minimalProgressText}
                        >
                          {completedRoomCount}/{rooms.length}{' '}
                          {tSafe('rooms', 'rooms')}
                        </Text>
                      </View>
                    </View>
                  </View>
  
                  <Text style={styles.allRoomsTitle}>
                    {tSafe('all_rooms', 'All Rooms')}
                  </Text>
  
                  <ScrollView
                    style={styles.roomsContainer}
                    showsVerticalScrollIndicator={false}
                  >
                    {rooms.length > 0 ? (
                      rooms.map((room) => (
                        <RoomCard
                          key={room.id}
                          room={room}
                          selectedImages={selectedImages}
                          isSelected={selectedRoom?.id === room.id}
                          onSelect={setSelectedRoom}
                          isRoomComplete={isRoomComplete}
                          getRoomProgress={getRoomProgress}
                          colors={colors}
                          styles={styles}
                        />
                      ))
                    ) : (
                      <View style={styles.noRoomsContainer}>
                        <Ionicons
                          name="home-outline"
                          size={48}
                          color={colors.mutedText}
                        />
  
                        <Text style={styles.noRoomsText}>
                          {tSafe(
                            'no_rooms_assigned',
                            'No rooms assigned'
                          )}
                        </Text>
                      </View>
                    )}
                  </ScrollView>
  
                  <TouchableOpacity
                    style={[
                      styles.finishButton,
                      (!allRoomsComplete || isReadOnly) &&
                        styles.disabledFinishButton,
                    ]}
                    onPress={submitCompletion}
                    disabled={
                      !allRoomsComplete ||
                      isReadOnly ||
                      isLoading
                    }
                  >
                    <Ionicons
                      name="checkmark-done-circle"
                      size={24}
                      color="#FFFFFF"
                    />
  
                    <View style={styles.finishButtonTexts}>
                      <Text style={styles.finishButtonMain}>
                        {isReadOnly
                          ? tSafe(
                              'read_only_submitted',
                              'Submitted – Read Only'
                            )
                          : allRoomsComplete
                            ? tSafe(
                                'finish_cleaning',
                                'Finish Cleaning'
                              )
                            : tSafe(
                                'complete_all_rooms_first',
                                'Complete All Rooms First'
                              )}
                      </Text>
  
                      <Text style={styles.finishButtonSub}>
                        {isReadOnly
                          ? tSafe(
                              'read_only_message',
                              'This job has been submitted and is read only'
                            )
                          : allRoomsComplete
                            ? tSafe(
                                'all_rooms_complete',
                                'All rooms are complete!'
                              )
                            : tSafe(
                                'rooms_remaining',
                                '{count} room(s) remaining',
                                {
                                  count: rooms.filter(
                                    (room) =>
                                      !isRoomComplete(room)
                                  ).length,
                                }
                              )}
                      </Text>
                    </View>
  
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>
  
                {/* Animated room workspace */}
                {roomToShow && (
                  <Animated.View
                    style={[
                      styles.workspaceContainer,
                      {
                        transform: [
                          { translateX: slideAnim },
                        ],
                        opacity: fadeAnim,
                      },
                    ]}
                  >
                    <RoomWorkspace
                      room={roomToShow}
                      onBack={() => setSelectedRoom(null)}
                      selectedImages={selectedImages}
                      isReadOnly={isReadOnly}
                      handleDeletePhoto={handleDeletePhoto}
                      openImageViewer={openImageViewer}
                      invertPercentage={invertPercentage}
                      getCleanlinessLabel={getCleanlinessLabel}
                      handleTaskToggle={handleTaskToggle}
                      getRoomProgress={getRoomProgress}
                      isRoomComplete={isRoomComplete}
                      markRoomComplete={markRoomComplete}
                      openCamera={openCamera}
                      onRefreshInspection={fetchImages}
                      colors={colors}
                      styles={styles}
                    />
                  </Animated.View>
                )}
              </>
            )}
          </View>
        )}
      </SafeAreaView>
    );
  };
  
  // ---------------------------------------------------------
  // Theme-aware styles
  // ---------------------------------------------------------
  
  const createStyles = (theme) => {
    const colors = getThemeColors(theme);
  
    return StyleSheet.create({
      container: {
        flex: 1,
        backgroundColor: colors.background,
      },
  
      mainContent: {
        flex: 1,
      },
  
      loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.background,
        zIndex: 10,
      },
  
      header: {
        padding: 20,
        backgroundColor: colors.card,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      },
  
      headline: {
        fontSize: 24,
        fontWeight: '700',
        color: colors.text,
        marginBottom: 4,
      },
  
      subtitle: {
        fontSize: 14,
        color: colors.secondaryText,
        lineHeight: 20,
      },
  
      allRoomsTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: colors.text,
        marginHorizontal: 16,
        marginTop: 16,
        marginBottom: 12,
      },
  
      roomsContainer: {
        flex: 1,
        paddingHorizontal: 16,
      },
  
      roomListContainer: {
        flex: 1,
      },
  
      hiddenRoomList: {
        opacity: 0,
      },
  
      roomCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: colors.shadowOpacity,
        shadowRadius: 8,
        elevation: 2,
      },
  
      selectedRoomCard: {
        borderColor: colors.primary,
        backgroundColor: colors.selectedSurface,
      },
  
      completedRoomCard: {
        borderColor: colors.success,
      },
  
      roomCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 14,
      },
  
      roomIconWrapper: {
        position: 'relative',
        marginRight: 12,
      },
  
      roomIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.primaryLight,
        justifyContent: 'center',
        alignItems: 'center',
      },
  
      completedRoomIcon: {
        backgroundColor: `${colors.success}20`,
      },
  
      completeBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: colors.card,
      },
  
      roomInfo: {
        flex: 1,
      },
  
      roomName: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.text,
        marginBottom: 4,
      },
  
      roomMeta: {
        flexDirection: 'row',
        alignItems: 'center',
      },
  
      statusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 4,
      },
  
      statusChipComplete: {
        backgroundColor: `${colors.success}20`,
      },
  
      statusChipInProgress: {
        backgroundColor: `${colors.warning}20`,
      },
  
      statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
      },
  
      statusChipText: {
        fontSize: 11,
        fontWeight: '500',
        color: colors.text,
      },
  
      roomStats: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.background,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
      },
  
      statItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      },
  
      statDivider: {
        width: 1,
        height: 16,
        backgroundColor: colors.border,
        marginHorizontal: 6,
      },
  
      statText: {
        fontSize: 12,
        fontWeight: '500',
        color: colors.secondaryText,
      },
  
      progressContainer: {
        marginBottom: 14,
      },
  
      progressBar: {
        height: 6,
        backgroundColor: colors.border,
        borderRadius: 3,
        overflow: 'hidden',
        marginBottom: 6,
      },
  
      progressFill: {
        height: '100%',
        borderRadius: 3,
      },
  
      progressLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      },
  
      progressPercent: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.text,
      },
  
      progressText: {
        fontSize: 12,
        color: colors.secondaryText,
      },
  
      roomActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        gap: 8,
      },
  
      roomActionButtonText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
      },
  
      workspace: {
        flex: 1,
        backgroundColor: colors.background,
      },
  
      workspaceHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.card,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      },
  
      backButton: {
        marginRight: 12,
      },
  
      roomTitleSection: {
        flex: 1,
      },
  
      workspaceRoomTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: colors.text,
      },
  
      workspaceRoomSubtitle: {
        fontSize: 14,
        color: colors.secondaryText,
        marginTop: 2,
      },
  
      workspaceContent: {
        flex: 1,
        padding: 16,
      },
  
      section: {
        backgroundColor: colors.card,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: colors.shadowOpacity,
        shadowRadius: 3,
        elevation: 2,
      },
  
      extraSection: {
        marginTop: 16,
      },
  
      sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
      },
  
      sectionTitleInline: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        color: colors.text,
      },
  
      sectionDescription: {
        fontSize: 13,
        lineHeight: 19,
        color: colors.secondaryText,
        marginBottom: 14,
      },
  
      badge: {
        marginLeft: 'auto',
        backgroundColor: colors.primaryLight,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
      },
  
      badgeText: {
        fontSize: 12,
        fontWeight: '600',
        color: colors.primary,
      },
  
      photoGallery: {
        marginBottom: 16,
      },
  
      addPhotosButton: {
        backgroundColor: colors.buttonBackground,
        borderRadius: 8,
        padding: 16,
      },
  
      disabledButton: {
        opacity: 0.5,
      },
  
      addButtonContent: {
        flexDirection: 'row',
        alignItems: 'center',
      },
  
      addButtonTextContainer: {
        marginLeft: 12,
        flex: 1,
      },
  
      addButtonMainText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 2,
      },
  
      addButtonSubText: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 12,
      },
  
      taskProgress: {
        marginBottom: 16,
      },
  
      taskProgressBar: {
        height: 6,
        backgroundColor: colors.border,
        borderRadius: 3,
        marginBottom: 8,
        overflow: 'hidden',
      },
  
      taskProgressFill: {
        height: '100%',
        borderRadius: 3,
      },
  
      taskProgressText: {
        fontSize: 12,
        color: colors.secondaryText,
        textAlign: 'center',
      },
  
      taskList: {
        marginBottom: 8,
      },
  
      taskItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
      },
  
      taskItemCompleted: {
        backgroundColor: colors.background,
      },
  
      readOnlyTaskItem: {
        opacity: 0.8,
      },
  
      taskItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
      },
  
      taskTextContainer: {
        marginLeft: 8,
        flex: 1,
      },
  
      taskLabel: {
        fontSize: 15,
        fontWeight: '500',
        color: colors.text,
      },
  
      taskLabelCompleted: {
        color: colors.secondaryText,
        textDecorationLine: 'line-through',
      },
  
      taskMeta: {
        flexDirection: 'row',
        marginTop: 4,
        gap: 12,
      },
  
      taskMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
      },
  
      taskMetaText: {
        fontSize: 12,
        color: colors.secondaryText,
        marginLeft: 4,
      },
  
      completedIndicator: {
        marginLeft: 8,
      },
  
      noTasksContainer: {
        alignItems: 'center',
        padding: 20,
      },
  
      noTasksText: {
        fontSize: 14,
        color: colors.mutedText,
        marginTop: 8,
      },
  
      requirementsSection: {
        backgroundColor: colors.card,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: colors.cardBorder,
      },
  
      requirementsTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.text,
        marginBottom: 12,
      },
  
      requirementItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
      },
  
      requirementText: {
        fontSize: 14,
        color: colors.secondaryText,
        marginLeft: 8,
        flex: 1,
      },
  
      requirementTextCompleted: {
        color: colors.success,
      },
  
      completionSection: {
        padding: 16,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      },
  
      markCompleteButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.success,
        paddingVertical: 16,
        paddingHorizontal: 20,
        borderRadius: 8,
      },
  
      markCompleteButtonTexts: {
        marginLeft: 12,
        flex: 1,
      },
  
      markCompleteButtonMain: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
      },
  
      markCompleteButtonSub: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 12,
        marginTop: 2,
      },
  
      alreadyCompleted: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
      },
  
      alreadyCompletedText: {
        fontSize: 16,
        color: colors.success,
        fontWeight: '600',
        marginLeft: 8,
        flexShrink: 1,
      },
  
      incompleteRequirements: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 16,
      },
  
      incompleteRequirementsTexts: {
        marginLeft: 12,
        flex: 1,
      },
  
      incompleteRequirementsMain: {
        fontSize: 16,
        color: colors.warning,
        fontWeight: '600',
      },
  
      incompleteRequirementsSub: {
        fontSize: 12,
        color: colors.secondaryText,
        marginTop: 4,
      },
  
      // Camera and modal
  
      fullScreenModal: {
        margin: 0,
      },
  
      cameraModalContainer: {
        flex: 1,
        backgroundColor: '#000000',
      },
  
      cameraHeader: {
        position: 'absolute',
        top: Platform.OS === 'ios' ? 50 : 30,
        left: 20,
        right: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        zIndex: 10,
      },
  
      cameraCloseButton: {
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 20,
        padding: 8,
      },
  
      flipButton: {
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 20,
        padding: 8,
      },
  
      simulatorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#000000',
        paddingHorizontal: 20,
      },
  
      simulatorText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '600',
        marginTop: 20,
        textAlign: 'center',
      },
  
      simulatorSubtext: {
        color: '#CCCCCC',
        fontSize: 14,
        marginTop: 10,
        textAlign: 'center',
        marginBottom: 30,
      },
  
      permissionContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#000000',
      },
  
      permissionText: {
        color: '#FFFFFF',
        fontSize: 16,
        marginTop: 16,
        textAlign: 'center',
        paddingHorizontal: 20,
      },
  
      permissionButton: {
        marginTop: 20,
        backgroundColor: colors.primary,
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
      },
  
      permissionButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
      },
  
      camera: {
        flex: 1,
      },
  
      cameraControls: {
        position: 'absolute',
        bottom: 255,
        alignSelf: 'center',
      },
  
      captureButton: {
        alignItems: 'center',
        justifyContent: 'center',
      },
  
      captureButtonInner: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: 'rgba(255,255,255,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#FFFFFF',
      },
  
      photoCounter: {
        position: 'absolute',
        top: Platform.OS === 'ios' ? 100 : 80,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.7)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
      },
  
      photoCounterText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        marginLeft: 6,
      },
  
      bottomSection: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0,0,0,0.85)',
        paddingTop: 16,
        paddingBottom: Platform.OS === 'ios' ? 34 : 16,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
      },
  
      thumbnailSection: {
        marginBottom: 16,
      },
  
      thumbnailTitle: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        marginLeft: 16,
        marginBottom: 8,
      },
  
      thumbnailWrapper: {
        marginHorizontal: 4,
        position: 'relative',
      },
  
      preview: {
        width: 70,
        height: 70,
        borderRadius: 8,
        backgroundColor: colors.background,
      },
  
      removeButton: {
        position: 'absolute',
        top: -6,
        right: -6,
        backgroundColor: 'rgba(0,0,0,0.8)',
        borderRadius: 12,
        padding: 2,
      },
  
      previewNumber: {
        position: 'absolute',
        top: 4,
        left: 4,
        backgroundColor: 'rgba(0,0,0,0.7)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 10,
      },
  
      previewNumberText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '600',
      },
  
      previewContainer: {
        paddingHorizontal: 12,
      },
  
      uploadButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
        paddingVertical: 16,
        marginHorizontal: 16,
        borderRadius: 12,
        marginTop: 8,
      },
  
      uploadButtonDisabled: {
        backgroundColor: colors.disabled,
      },
  
      uploadButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        marginLeft: 12,
      },
  
      libraryButtonBottom: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingVertical: 12,
        marginHorizontal: 16,
        borderRadius: 12,
        marginBottom: 12,
      },
  
      libraryButtonBottomText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '500',
        marginLeft: 8,
      },
  
      cameraInstructions: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 12,
        textAlign: 'center',
        marginTop: 8,
        marginBottom: 4,
      },
  
      // Image viewer
  
      modalContainer: {
        flex: 1,
        backgroundColor: '#000000',
      },
  
      modalCloseButton: {
        position: 'absolute',
        top: Platform.OS === 'ios' ? 50 : 30,
        right: 24,
        backgroundColor: 'rgba(0,0,0,0.5)',
        borderRadius: 20,
        padding: 8,
      },
  
      fullSizeImage: {
        width: '100%',
        height: '100%',
      },
  
      thumbnailContainer: {
        marginRight: 12,
        marginBottom: 0,
        position: 'relative',
      },
  
      deleteButton: {
        position: 'absolute',
        top: 5,
        right: 5,
        backgroundColor: 'rgba(0,0,0,0.7)',
        padding: 6,
        borderRadius: 12,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.3,
        shadowRadius: 2,
        elevation: 2,
      },
  
      warningBadge: {
        position: 'absolute',
        top: 8,
        left: 8,
        backgroundColor: colors.error,
        padding: 4,
        borderRadius: 10,
      },
  
      photoNumber: {
        position: 'absolute',
        top: 8,
        left: 8,
        backgroundColor: 'rgba(0,0,0,0.7)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 10,
      },
  
      photoNumberText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '600',
      },
  
      emptyPhotos: {
        width: 140,
        minHeight: 120,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.background,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.border,
        borderStyle: 'dashed',
        padding: 10,
      },
  
      emptyPhotosText: {
        fontSize: 12,
        color: colors.secondaryText,
        marginTop: 4,
      },
  
      emptyPhotosSubtext: {
        fontSize: 11,
        color: colors.mutedText,
        marginTop: 4,
        textAlign: 'center',
      },
  
      analysisPanel: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(0,0,0,0.92)',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 40,
      },
  
      dragHandle: {
        width: 40,
        height: 4,
        backgroundColor: 'rgba(255,255,255,0.4)',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 16,
      },
  
      analysisContent: {
        maxHeight: 400,
      },
  
      analysisTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 20,
        letterSpacing: 0.5,
      },
  
      analysisSectionTitle: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 12,
      },
  
      scoreSection: {
        marginBottom: 20,
      },
  
      scoreRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
      },
  
      scoreText: {
        flex: 1,
      },
  
      scorePercentage: {
        color: '#FFFFFF',
        fontSize: 32,
        fontWeight: '700',
        marginBottom: 4,
      },
  
      scoreLabel: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
        opacity: 0.9,
      },
  
      issuesList: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
        padding: 8,
      },
  
      issueItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
      },
  
      issueName: {
        color: '#FFFFFF',
        fontSize: 14,
        flex: 2,
        opacity: 0.9,
      },
  
      issueScore: {
        fontSize: 14,
        fontWeight: '600',
        flex: 1,
        textAlign: 'right',
      },
  
      // Empty state
  
      noRoomsContainer: {
        alignItems: 'center',
        padding: 40,
        marginTop: 20,
      },
  
      noRoomsText: {
        fontSize: 16,
        color: colors.mutedText,
        marginTop: 12,
      },
  
      // Overall progress
  
      minimalProgressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 16,
      },
  
      minimalProgressLeft: {
        flex: 1,
        marginRight: 12,
      },
  
      minimalProgressTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.text,
        marginBottom: 6,
      },
  
      minimalProgressBar: {
        height: 4,
        backgroundColor: colors.border,
        borderRadius: 2,
        overflow: 'hidden',
      },
  
      minimalProgressFill: {
        height: '100%',
        borderRadius: 2,
      },
  
      minimalProgressRight: {
        alignItems: 'flex-end',
      },
  
      minimalProgressPercentage: {
        fontSize: 18,
        fontWeight: '700',
        color: colors.primary,
        marginBottom: 2,
      },
  
      minimalProgressText: {
        fontSize: 12,
        color: colors.secondaryText,
      },
  
      // Finish cleaning
  
      finishButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.buttonBackground,
        margin: 16,
        padding: 18,
        borderRadius: 12,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
      },
  
      disabledFinishButton: {
        backgroundColor: colors.disabled,
        opacity: 0.8,
      },
  
      finishButtonTexts: {
        flex: 1,
        marginLeft: 12,
      },
  
      finishButtonMain: {
        color: colors.buttonText,
        fontSize: 16,
        fontWeight: '600',
      },
  
      finishButtonSub: {
        color: colors.buttonText,
        opacity: 0.8,
        fontSize: 12,
        marginTop: 2,
      },
      loadingText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
        color: colors.secondaryText,
      },
  
      workspaceContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.background,
        zIndex: 10,
      },
    });
  };
  
  export default AfterPhoto;



// import React, {
//     useEffect,
//     useContext,
//     useCallback,
//     useState,
//     useRef,
//     useMemo,
//   } from 'react';
  
//   import {
//     View,
//     Text,
//     StyleSheet,
//     ActivityIndicator,
//     TouchableOpacity,
//     Alert,
//     FlatList,
//     ScrollView,
//     Dimensions,
//     Animated,
//     PanResponder,
//     SafeAreaView,
//     Platform,
//   } from 'react-native';
  
//   import {
//     Ionicons,
//     MaterialIcons,
//     MaterialCommunityIcons,
//   } from '@expo/vector-icons';
  
//   import { useFocusEffect } from '@react-navigation/native';
//   import { Checkbox } from 'react-native-paper';
//   import ImageViewer from 'react-native-image-zoom-viewer';
//   import RNModal from 'react-native-modal';
//   import CircularProgress from 'react-native-circular-progress-indicator';
//   import { Image } from 'expo-image';
//   import { CameraView, useCameraPermissions } from 'expo-camera';
//   import * as ImagePicker from 'expo-image-picker';
  
//   import { useTheme } from '../../../theme';
//   import { AuthContext } from '../../../context/AuthContext';
//   import userService from '../../../services/connection/userService';
//   import { sendPushNotifications } from '../../../utils/sendPushNotification';
//   import ROUTES from '../../../constants/routes';
//   import CustomActivityIndicator from '../../../components/shared/CuustomActivityIndicator';
//   import formatRoomTitle from '../../../utils/formatRoomTitle';
//   import { tSafe } from '../../../utils/tSafe';
  
//   const { width } = Dimensions.get('window');
  
//   const MAX_IMAGES_UPLOAD = 10;
//   const MINIMUM_ROOM_PHOTOS = 3;
  
//   // ---------------------------------------------------------
//   // Theme helpers
//   // ---------------------------------------------------------
  
//   const getThemeColors = (theme) => ({
//     primary: theme.brand?.primary ?? '#2563EB',
//     primaryLight: theme.brand?.primaryLight ?? '#EFF6FF',
  
//     background: theme.background?.default ?? '#F8F9FA',
//     card: theme.card?.background ?? '#FFFFFF',
//     cardBorder: theme.card?.border ?? theme.border?.default ?? '#E5E7EB',
  
//     text: theme.text?.primary ?? '#1F2937',
//     secondaryText: theme.text?.secondary ?? '#6B7280',
//     mutedText: theme.text?.muted ?? '#9CA3AF',
  
//     border: theme.border?.default ?? '#E5E7EB',
//     divider: theme.divider ?? theme.border?.default ?? '#E5E7EB',
  
//     selectedSurface: theme.surface?.selected ?? '#EFF6FF',
  
//     success: theme.status?.success ?? '#22C55E',
//     warning: theme.status?.warning ?? '#F59E0B',
//     error: theme.status?.error ?? '#EF4444',
  
//     buttonBackground: theme.button?.primaryBackground ?? theme.brand?.primary ?? '#2563EB',
//     buttonText: theme.button?.primaryText ?? '#FFFFFF',
  
//     icon: theme.icon?.muted ?? '#6B7280',
//     disabled: theme.icon?.disabled ?? '#9CA3AF',
  
//     shadow: theme.shadow?.color ?? '#000000',
//     shadowOpacity: theme.shadow?.opacity ?? 0.05,
//   });
  
//   // ---------------------------------------------------------
//   // ThumbnailItem
//   // ---------------------------------------------------------
  
//   const ThumbnailItem = React.memo(
//     ({
//       photo,
//       index,
//       openImageViewer,
//       taskTitle,
//       invertPercentage,
//       photosArray,
//       onDelete,
//       isReadOnly = false,
//       styles,
//       colors,
//     }) => {
//       const photoScore = invertPercentage(
//         photo.cleanliness?.individual_overall || 0
//       );
  
//       const isProblemPhoto = photoScore < 35;
//       const fadeAnim = useRef(new Animated.Value(1)).current;
  
//       const handleDelete = () => {
//         if (isReadOnly) return;
  
//         Alert.alert(
//           tSafe('delete_photo_title', 'Delete Photo'),
//           tSafe(
//             'delete_photo_confirmation',
//             'Are you sure you want to permanently delete this photo?'
//           ),
//           [
//             {
//               text: tSafe('cancel', 'Cancel'),
//               style: 'cancel',
//             },
//             {
//               text: tSafe('delete', 'Delete'),
//               style: 'destructive',
//               onPress: () => {
//                 Animated.timing(fadeAnim, {
//                   toValue: 0,
//                   duration: 300,
//                   useNativeDriver: true,
//                 }).start(() => onDelete(index, taskTitle));
//               },
//             },
//           ]
//         );
//       };
  
//       return (
//         <Animated.View style={{ opacity: fadeAnim }}>
//           <TouchableOpacity
//             onPress={() => openImageViewer(photosArray, index, taskTitle)}
//             style={styles.thumbnailContainer}
//             activeOpacity={0.85}
//           >
//             <Image
//               source={{ uri: photo.img_url }}
//               style={styles.preview}
//               cachePolicy="memory-disk"
//               transition={300}
//               contentFit="cover"
//             />
  
//             {!isReadOnly && (
//               <TouchableOpacity
//                 onPress={handleDelete}
//                 style={styles.deleteButton}
//                 accessibilityLabel="Delete photo"
//                 accessibilityRole="button"
//               >
//                 <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
//               </TouchableOpacity>
//             )}
  
//             {isProblemPhoto && (
//               <View style={styles.warningBadge}>
//                 <MaterialIcons
//                   name="warning"
//                   size={14}
//                   color="#FFFFFF"
//                 />
//               </View>
//             )}
  
//             <View style={styles.photoNumber}>
//               <Text style={styles.photoNumberText}>{index + 1}</Text>
//             </View>
//           </TouchableOpacity>
//         </Animated.View>
//       );
//     }
//   );
  
//   // ---------------------------------------------------------
//   // Main component
//   // ---------------------------------------------------------
  
//   const AfterPhoto = ({
//     scheduleId,
//     hostId,
//     isReadOnly = false,
//   }) => {
//     const { theme } = useTheme();
  
//     const colors = useMemo(
//       () => getThemeColors(theme),
//       [theme]
//     );
  
//     const styles = useMemo(
//       () => createStyles(theme),
//       [theme]
//     );
  
//     const { currentUserId, currentUser } = useContext(AuthContext);
  
//     const cameraRef = useRef(null);
  
//     const [tasks, setTasks] = useState({});
//     const [isLoading, setIsLoading] = useState(false);
//     const [selectedImages, setSelectedImages] = useState({});
//     const [isUploading, setIsUploading] = useState(false);
//     const [photos, setPhotos] = useState([]);
  
//     const [cleaningFee, setCleaningFee] = useState(0);
  
//     const [cameraVisible, setCameraVisible] = useState(false);
//     const [isImageViewerVisible, setImageViewerVisible] = useState(false);
  
//     const [currentImageIndex, setCurrentImageIndex] = useState(0);
//     const [currentImages, setCurrentImages] = useState([]);
  
//     const [hostTokens, setHostPushTokens] = useState([]);
  
//     const [selectedTaskTitle, setSelectedTaskTitle] = useState('');
//     const [selectedRoom, setSelectedRoom] = useState(null);
//     const [rooms, setRooms] = useState([]);
  
//     const slideAnim = useRef(new Animated.Value(width)).current;
//     const fadeAnim = useRef(new Animated.Value(0)).current;
  
//     const [roomToShow, setRoomToShow] = useState(null);
  
//     const [permission, requestPermission] = useCameraPermissions();
//     const [facing, setFacing] = useState('back');
//     const [isCameraReady, setIsCameraReady] = useState(false);
//     const [isSimulator, setIsSimulator] = useState(false);
  
//     const pan = useRef(new Animated.ValueXY()).current;
//     const overlayOpacity = useRef(new Animated.Value(1)).current;
  
//     // -------------------------------------------------------
//     // Simulator detection
//     // -------------------------------------------------------
  
//     useEffect(() => {
//       if (Platform.OS === 'ios' && Platform.isPad) {
//         setIsSimulator(true);
//       }
//     }, []);
  
//     // -------------------------------------------------------
//     // Image viewer gestures
//     // -------------------------------------------------------
  
//     const panResponder = useRef(
//       PanResponder.create({
//         onStartShouldSetPanResponder: () => true,
  
//         onPanResponderMove: Animated.event(
//           [null, { dy: pan.y }],
//           { useNativeDriver: false }
//         ),
  
//         onPanResponderRelease: (event, gesture) => {
//           if (gesture.dy > 50) {
//             Animated.timing(pan, {
//               toValue: { x: 0, y: 300 },
//               duration: 300,
//               useNativeDriver: true,
//             }).start();
  
//             Animated.timing(overlayOpacity, {
//               toValue: 0,
//               duration: 300,
//               useNativeDriver: true,
//             }).start();
//           } else {
//             Animated.spring(pan, {
//               toValue: { x: 0, y: 0 },
//               useNativeDriver: true,
//             }).start();
  
//             Animated.spring(overlayOpacity, {
//               toValue: 1,
//               useNativeDriver: true,
//             }).start();
//           }
//         },
//       })
//     ).current;
  
//     // -------------------------------------------------------
//     // Room workspace animation
//     // -------------------------------------------------------
  
//     useEffect(() => {
//       if (selectedRoom) {
//         setRoomToShow(selectedRoom);
  
//         Animated.parallel([
//           Animated.spring(slideAnim, {
//             toValue: 0,
//             useNativeDriver: true,
//             tension: 80,
//             friction: 12,
//           }),
  
//           Animated.timing(fadeAnim, {
//             toValue: 1,
//             duration: 300,
//             useNativeDriver: true,
//           }),
//         ]).start();
//       } else {
//         Animated.parallel([
//           Animated.spring(slideAnim, {
//             toValue: width,
//             useNativeDriver: true,
//             tension: 80,
//             friction: 12,
//           }),
  
//           Animated.timing(fadeAnim, {
//             toValue: 0,
//             duration: 200,
//             useNativeDriver: true,
//           }),
//         ]).start(({ finished }) => {
//           if (finished) {
//             setRoomToShow(null);
//           }
//         });
//       }
//     }, [selectedRoom, slideAnim, fadeAnim]);
  
//     // -------------------------------------------------------
//     // Camera and media permissions
//     // -------------------------------------------------------
  
//     useEffect(() => {
//       let cancelled = false;
  
//       const requestPermissions = async () => {
//         try {
//           if (permission && !permission.granted) {
//             await requestPermission();
//           }
  
//           const { status } =
//             await ImagePicker.requestMediaLibraryPermissionsAsync();
  
//           if (status !== 'granted') {
//             console.log('Media library permission denied');
//           }
//         } catch (error) {
//           if (!cancelled) {
//             console.error('Error requesting media permissions:', error);
//           }
//         }
//       };
  
//       requestPermissions();
  
//       return () => {
//         cancelled = true;
//       };
//     }, [permission, requestPermission]);
  
//     // -------------------------------------------------------
//     // Cleanliness helpers
//     // -------------------------------------------------------
  
//     const invertPercentage = useCallback((score) => {
//       return 100 - score * 10;
//     }, []);
  
//     const getCleanlinessLabel = useCallback((score) => {
//       if (score <= 35) {
//         return tSafe('needs_deep_cleaning', 'Needs Deep Cleaning');
//       }
  
//       if (score <= 40) {
//         return tSafe('requires_attention', 'Requires Attention');
//       }
  
//       return tSafe('very_clean', 'Very Clean');
//     }, []);
  
//     const getCleanlinessColor = useCallback(
//       (score) => {
//         if (score <= 35) return colors.error;
//         if (score <= 40) return colors.warning;
  
//         return colors.success;
//       },
//       [colors]
//     );
  
//     // -------------------------------------------------------
//     // Fetch checklist and photos
//     // -------------------------------------------------------
  
//     const fetchImages = useCallback(async () => {
//       if (!scheduleId || !currentUserId) return;
  
//       setIsLoading(true);
  
//       try {
//         const response =
//           await userService.getUpdatedImageUrls(scheduleId);
  
//         const res = response?.data?.data;
  
//         if (!res) {
//           setSelectedImages({});
//           setTasks({});
//           setRooms([]);
//           return;
//         }
  
//         const assignedCleaners = Array.isArray(res.assignedTo)
//           ? res.assignedTo
//           : [];
  
//         const cleaner = assignedCleaners.find(
//           (item) =>
//             String(item.cleanerId) === String(currentUserId)
//         );
  
//         if (!cleaner?.checklist?.details) {
//           setSelectedImages({});
//           setTasks({});
//           setRooms([]);
//           return;
//         }
  
//         const details = cleaner.checklist.details;
  
//         setSelectedImages(details);
//         setTasks(details);
  
//         const roomArray = Object.keys(details).map((key) => {
//           const roomData = details[key] || {};
  
//           const isExtraRoom = key === 'Extra';
  
//           const roomTasks = Array.isArray(roomData.tasks)
//             ? roomData.tasks
//             : [];
  
//           const roomPhotos = Array.isArray(roomData.photos)
//             ? roomData.photos
//             : [];
  
//           const allTasksComplete = roomTasks.every(
//             (task) => task.value === true
//           );
  
//           const photosComplete =
//             isExtraRoom ||
//             roomPhotos.length >= MINIMUM_ROOM_PHOTOS;
  
//           return {
//             id: key,
  
//             name: isExtraRoom
//               ? tSafe('extra_tasks', 'Extra Tasks')
//               : formatRoomTitle(key),
  
//             type: isExtraRoom
//               ? 'extra'
//               : key.split('_')[0],
  
//             tasks: roomTasks,
//             photos: roomPhotos,
  
//             completed: allTasksComplete && photosComplete,
//             isExtra: isExtraRoom,
//           };
//         });
  
//         setRooms(roomArray);
  
//         setCleaningFee(cleaner.checklist.price || 0);
//       } catch (error) {
//         console.error('Error fetching after photos:', error);
  
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe(
//             'failed_load_photos',
//             'Unable to load cleaning photos. Please try again.'
//           )
//         );
//       } finally {
//         setIsLoading(false);
//       }
//     }, [scheduleId, currentUserId]);
  
//     // -------------------------------------------------------
//     // Fetch host push tokens
//     // -------------------------------------------------------
  
//     const fetchHostPushTokens = useCallback(async () => {
//       if (!hostId) {
//         setHostPushTokens([]);
//         return;
//       }
  
//       try {
//         const response =
//           await userService.getUserPushTokens(hostId);
  
//         setHostPushTokens(response?.data?.tokens || []);
//       } catch (error) {
//         console.error('Error fetching host push tokens:', error);
//         setHostPushTokens([]);
//       }
//     }, [hostId]);
  
//     // -------------------------------------------------------
//     // Refresh when screen receives focus
//     // -------------------------------------------------------
  
//     useFocusEffect(
//       useCallback(() => {
//         let active = true;
  
//         const fetchData = async () => {
//           if (!active) return;
  
//           await Promise.all([
//             fetchImages(),
//             fetchHostPushTokens(),
//           ]);
//         };
  
//         fetchData().catch((error) => {
//           console.error('Error refreshing after-photo screen:', error);
//         });
  
//         return () => {
//           active = false;
//         };
//       }, [fetchImages, fetchHostPushTokens])
//     );
  
//     // -------------------------------------------------------
//     // Reset viewer animations
//     // -------------------------------------------------------
  
//     useEffect(() => {
//       if (currentImages[currentImageIndex]?.cleanliness) {
//         pan.setValue({ x: 0, y: 0 });
//         overlayOpacity.setValue(1);
//       }
//     }, [
//       currentImageIndex,
//       currentImages,
//       pan,
//       overlayOpacity,
//     ]);
  
//     // -------------------------------------------------------
//     // Open image viewer
//     // -------------------------------------------------------
  
//     const openImageViewer = useCallback(
//       (images, index, category) => {
//         pan.setValue({ x: 0, y: 0 });
//         overlayOpacity.setValue(1);
  
//         const formattedImages = images.map((photo) => {
//           const score = invertPercentage(
//             photo.cleanliness?.individual_overall || 0
//           );
  
//           const status = getCleanlinessLabel(score);
  
//           const imageUrl =
//             status ===
//             tSafe('very_clean', 'Very Clean')
//               ? photo.img_url
//               : photo.cleanliness?.heatmap_url || photo.img_url;
  
//           return {
//             url: imageUrl,
  
//             cleanliness: photo.cleanliness,
  
//             props: {
//               source: { uri: imageUrl },
//             },
  
//             category,
//           };
//         });
  
//         setCurrentImages(formattedImages);
//         setCurrentImageIndex(index);
//         setImageViewerVisible(true);
//       },
//       [
//         pan,
//         overlayOpacity,
//         invertPercentage,
//         getCleanlinessLabel,
//       ]
//     );
  
//     // -------------------------------------------------------
//     // Take a picture
//     // -------------------------------------------------------
  
//     const takePicture = async () => {
//       if (isReadOnly) {
//         Alert.alert(
//           tSafe('read_only', 'Read Only'),
//           tSafe(
//             'read_only_message',
//             'You cannot add photos after submitting.'
//           )
//         );
  
//         return;
//       }
  
//       if (photos.length >= MAX_IMAGES_UPLOAD) {
//         Alert.alert(
//           tSafe('limit_reached_title', 'Limit reached'),
//           tSafe(
//             'max_photos_allowed',
//             'Maximum {count} photos allowed',
//             { count: MAX_IMAGES_UPLOAD }
//           )
//         );
  
//         return;
//       }
  
//       if (isSimulator || !permission?.granted) {
//         await pickImageFromLibrary();
//         return;
//       }
  
//       if (!cameraRef.current || !isCameraReady) {
//         await pickImageFromLibrary();
//         return;
//       }
  
//       try {
//         const photo =
//           await cameraRef.current.takePictureAsync({
//             quality: 0.8,
//             base64: true,
//             exif: false,
//             skipProcessing: true,
//           });
  
//         const newPhoto = {
//           uri: photo.uri,
//           base64: photo.base64,
//           filename: `photo_${Date.now()}.jpg`,
//           file: `data:image/jpeg;base64,${photo.base64}`,
//         };
  
//         setPhotos((previous) => {
//           if (previous.length >= MAX_IMAGES_UPLOAD) {
//             return previous;
//           }
  
//           return [...previous, newPhoto];
//         });
//       } catch (error) {
//         console.error('Camera error:', error);
  
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe(
//             'failed_capture_image',
//             'Failed to capture image. Using photo library instead.'
//           )
//         );
  
//         await pickImageFromLibrary();
//       }
//     };
  
//     // -------------------------------------------------------
//     // Pick photos from library
//     // -------------------------------------------------------
  
//     const pickImageFromLibrary = async () => {
//       if (isReadOnly) {
//         Alert.alert(
//           tSafe('read_only', 'Read Only'),
//           tSafe(
//             'read_only_message',
//             'You cannot add photos after submitting.'
//           )
//         );
  
//         return;
//       }
  
//       const remainingSlots =
//         MAX_IMAGES_UPLOAD - photos.length;
  
//       if (remainingSlots <= 0) {
//         Alert.alert(
//           tSafe('limit_reached_title', 'Limit reached'),
//           tSafe(
//             'max_photos_allowed',
//             'Maximum {count} photos allowed',
//             { count: MAX_IMAGES_UPLOAD }
//           )
//         );
  
//         return;
//       }
  
//       try {
//         const result =
//           await ImagePicker.launchImageLibraryAsync({
//             mediaTypes: ['images'],
//             allowsEditing: false,
//             quality: 0.8,
//             base64: true,
//             allowsMultipleSelection: true,
//             selectionLimit: remainingSlots,
//           });
  
//         if (result.canceled) return;
  
//         const newPhotos = result.assets.map(
//           (asset, index) => ({
//             uri: asset.uri,
//             base64: asset.base64,
//             filename: `photo_${Date.now()}_${index}.jpg`,
//             file: asset.base64
//               ? `data:image/jpeg;base64,${asset.base64}`
//               : asset.uri,
//           })
//         );
  
//         setPhotos((previous) => {
//           const availableSlots =
//             MAX_IMAGES_UPLOAD - previous.length;
  
//           if (newPhotos.length > availableSlots) {
//             Alert.alert(
//               tSafe('limit_reached_title', 'Limit reached'),
//               tSafe(
//                 'max_photos_allowed',
//                 'Maximum {count} photos allowed',
//                 { count: MAX_IMAGES_UPLOAD }
//               )
//             );
//           }
  
//           return [
//             ...previous,
//             ...newPhotos.slice(0, availableSlots),
//           ];
//         });
//       } catch (error) {
//         console.error('Image picker error:', error);
  
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           tSafe(
//             'failed_pick_image',
//             'Failed to pick image from library'
//           )
//         );
//       }
//     };
  
//     // -------------------------------------------------------
//     // Camera controls
//     // -------------------------------------------------------
  
//     const flipCamera = () => {
//       setFacing((previous) =>
//         previous === 'back' ? 'front' : 'back'
//       );
//     };
  
//     const openCamera = (taskTitle) => {
//       if (isReadOnly) {
//         Alert.alert(
//           tSafe('read_only', 'Read Only'),
//           tSafe(
//             'read_only_message',
//             'You cannot add photos after submitting.'
//           )
//         );
  
//         return;
//       }
  
//       setSelectedTaskTitle(taskTitle);
//       setPhotos([]);
//       setIsCameraReady(false);
//       setCameraVisible(true);
//     };
  
//     const onCloseCamera = () => {
//       setCameraVisible(false);
//       setPhotos([]);
//       setIsCameraReady(false);
//     };
  
//     // -------------------------------------------------------
//     // Validate checklist before completing cleaning
//     // -------------------------------------------------------
  
//     const validateTasks = useCallback(() => {
//       if (
//         !selectedImages ||
//         Object.keys(selectedImages).length === 0
//       ) {
//         Alert.alert(
//           tSafe('validation_error_title', 'Validation Error'),
//           tSafe(
//             'no_tasks_or_images',
//             'No tasks or images found for validation.'
//           )
//         );
  
//         return false;
//       }
  
//       const invalidCategories = [];
//       const insufficientImageCategories = [];
  
//       Object.keys(selectedImages).forEach((category) => {
//         const categoryData = selectedImages[category];
  
//         if (
//           !categoryData ||
//           !Array.isArray(categoryData.tasks)
//         ) {
//           invalidCategories.push(category);
//           return;
//         }
  
//         const categoryTasks = categoryData.tasks;
//         const categoryPhotos = categoryData.photos || [];
  
//         const isExtraRoom = category === 'Extra';
  
//         const allTasksComplete = categoryTasks.every(
//           (task) => task.value === true
//         );
  
//         if (!allTasksComplete) {
//           invalidCategories.push(category);
//         }
  
//         if (
//           !isExtraRoom &&
//           categoryPhotos.length < MINIMUM_ROOM_PHOTOS
//         ) {
//           insufficientImageCategories.push(category);
//         }
//       });
  
//       if (
//         invalidCategories.length > 0 ||
//         insufficientImageCategories.length > 0
//       ) {
//         let errorMessage = '';
  
//         if (invalidCategories.length > 0) {
//           errorMessage += tSafe(
//             'incomplete_tasks',
//             'Incomplete tasks in: {categories}.\n',
//             {
//               categories: invalidCategories.join(', '),
//             }
//           );
//         }
  
//         if (insufficientImageCategories.length > 0) {
//           errorMessage += tSafe(
//             'insufficient_images',
//             'Insufficient images in: {categories}.',
//             {
//               categories:
//                 insufficientImageCategories.join(', '),
//             }
//           );
//         }
  
//         Alert.alert(
//           tSafe('validation_error_title', 'Validation Error'),
//           errorMessage
//         );
  
//         return false;
//       }
  
//       return true;
//     }, [selectedImages]);
  
//     // -------------------------------------------------------
//     // Upload photos
//     // -------------------------------------------------------
  
//     const onSubmit = async () => {
//       if (isReadOnly) {
//         Alert.alert(
//           tSafe('read_only', 'Read Only'),
//           tSafe(
//             'read_only_message',
//             'You cannot upload photos after submitting.'
//           )
//         );
  
//         return;
//       }
  
//       if (photos.length === 0) {
//         Alert.alert(
//           tSafe('no_photos_title', 'No Photos'),
//           tSafe(
//             'take_photo_before_upload',
//             'Please take at least one photo before uploading.'
//           )
//         );
  
//         return;
//       }
  
//       if (photos.length > MAX_IMAGES_UPLOAD) {
//         Alert.alert(
//           tSafe(
//             'upload_limit_exceeded_title',
//             'Upload Limit Exceeded'
//           ),
//           tSafe(
//             'max_photos_allowed_upload',
//             'You can only upload up to {count} images at a time.',
//             { count: MAX_IMAGES_UPLOAD }
//           )
//         );
  
//         return;
//       }
  
//       setIsUploading(true);
  
//       const imagesToUpload = photos.map((photo) => ({
//         filename: photo.filename,
//         file: photo.file,
//       }));
  
//       const data = {
//         photo_type: 'after_photos',
//         scheduleId,
//         images: imagesToUpload,
//         currentUserId,
//         task_title: selectedTaskTitle,
//         updated_tasks: selectedImages,
//       };
  
//       try {
//         const response =
//           await userService.uploadTaskPhotos(data);
  
//         if (
//           response?.status === 200 ||
//           response?.status === 201
//         ) {
//           Alert.alert(
//             tSafe('upload_successful_title', 'Upload Successful'),
//             tSafe(
//               'photos_uploaded_count',
//               '{count} photos have been uploaded successfully!',
//               { count: photos.length }
//             )
//           );
  
//           setPhotos([]);
//           setCameraVisible(false);
  
//           await fetchImages();
//         } else {
//           Alert.alert(
//             tSafe('upload_failed_title', 'Upload Failed'),
//             tSafe(
//               'upload_error_message',
//               'An error occurred while uploading your photos.'
//             )
//           );
//         }
//       } catch (error) {
//         console.error('Error uploading photos:', error);
  
//         Alert.alert(
//           tSafe('upload_failed_title', 'Upload Failed'),
//           error?.response?.data?.detail ||
//             tSafe(
//               'upload_error_message',
//               'An error occurred while uploading your photos.'
//             )
//         );
//       } finally {
//         setIsUploading(false);
//       }
//     };
  
//     // -------------------------------------------------------
//     // Update checklist in backend
//     // -------------------------------------------------------
  
//     const updateTasksInBackend = useCallback(
//       async (category, updatedTasks) => {
//         if (isReadOnly) return;
  
//         try {
//           const data = {
//             scheduleId,
//             cleanerId: currentUserId,
//             category,
//             tasks: updatedTasks,
//           };
  
//           await userService.updateChecklist(data);
//         } catch (error) {
//           console.error(
//             'Error updating checklist:',
//             error
//           );
//         }
//       },
//       [scheduleId, currentUserId, isReadOnly]
//     );
  
//     // -------------------------------------------------------
//     // Toggle checklist item
//     // -------------------------------------------------------
  
//     const handleTaskToggle = useCallback(
//       (category, taskId) => {
//         if (isReadOnly) return;
  
//         setSelectedImages((previous) => {
//           const categoryData = previous[category];
  
//           if (!categoryData) return previous;
  
//           const updatedTasks = (
//             categoryData.tasks || []
//           ).map((task) =>
//             task.id === taskId
//               ? { ...task, value: !task.value }
//               : task
//           );
  
//           const updatedCategory = {
//             ...categoryData,
//             tasks: updatedTasks,
//           };
  
//           const updatedImages = {
//             ...previous,
//             [category]: updatedCategory,
//           };
  
//           updateTasksInBackend(category, updatedTasks);
  
//           return updatedImages;
//         });
//       },
//       [isReadOnly, updateTasksInBackend]
//     );
  
//     // -------------------------------------------------------
//     // Remove pending photo
//     // -------------------------------------------------------
  
//     const removePhoto = (index) => {
//       if (isReadOnly) return;
  
//       setPhotos((previous) =>
//         previous.filter((_, photoIndex) => photoIndex !== index)
//       );
//     };
  
//     // -------------------------------------------------------
//     // Delete uploaded photo
//     // -------------------------------------------------------
  
//     const handleDeletePhoto = async (
//       indexToDelete,
//       category
//     ) => {
//       if (isReadOnly) return;
  
//       try {
//         const categoryData = selectedImages[category];
  
//         const categoryPhotos = categoryData?.photos || [];
  
//         const photoToDelete =
//           categoryPhotos[indexToDelete];
  
//         if (!photoToDelete) {
//           Alert.alert(
//             tSafe('error_title', 'Error'),
//             tSafe('photo_not_found', 'Photo not found')
//           );
  
//           return;
//         }
  
//         const originalFilename =
//           photoToDelete.img_url?.split('/').pop();
  
//         const heatmapFilename =
//           photoToDelete.cleanliness?.heatmap_url
//             ?.split('/')
//             .pop();
  
//         const updatedPhotos = categoryPhotos.filter(
//           (_, index) => index !== indexToDelete
//         );
  
//         const updatedCategory = {
//           ...categoryData,
//           photos: updatedPhotos,
//         };
  
//         const updatedImages = {
//           ...selectedImages,
//           [category]: updatedCategory,
//         };
  
//         setSelectedImages(updatedImages);
//         setTasks(updatedImages);
  
//         setRooms((previous) =>
//           previous.map((room) =>
//             room.id === category
//               ? {
//                   ...room,
//                   photos: updatedPhotos,
//                 }
//               : room
//           )
//         );
  
//         const data = {
//           originalFilename,
//           heatmapFilename,
//           category,
//           scheduleId,
//         };
  
//         await userService.deleteSpaceAfterPhoto(data);
  
//         await fetchImages();
//       } catch (error) {
//         console.error('Photo deletion failed:', error);
  
//         await fetchImages();
  
//         Alert.alert(
//           tSafe('deletion_failed_title', 'Deletion Failed'),
//           error?.response?.data?.detail ||
//             tSafe(
//               'could_not_delete_photo',
//               'Could not delete photo'
//             )
//         );
//       }
//     };
  
//     // -------------------------------------------------------
//     // TaskItem
//     // -------------------------------------------------------
  
//     const TaskItem = React.memo(
//       ({ task, roomId }) => {
//         const handlePress = useCallback(() => {
//           if (isReadOnly) return;
  
//           handleTaskToggle(roomId, task.id);
//         }, [
//           roomId,
//           task.id,
//           isReadOnly,
//         ]);
  
//         return (
//           <TouchableOpacity
//             style={[
//               styles.taskItem,
//               task.value && styles.taskItemCompleted,
//               isReadOnly && styles.readOnlyTaskItem,
//             ]}
//             onPress={handlePress}
//             activeOpacity={isReadOnly ? 1 : 0.7}
//             disabled={isReadOnly}
//           >
//             <View style={styles.taskItemLeft}>
//               <Checkbox.Android
//                 status={
//                   task.value ? 'checked' : 'unchecked'
//                 }
//                 onPress={handlePress}
//                 color={colors.primary}
//                 uncheckedColor={colors.mutedText}
//                 disabled={isReadOnly}
//               />
  
//               <View style={styles.taskTextContainer}>
//                 <Text
//                   style={[
//                     styles.taskLabel,
//                     task.value && styles.taskLabelCompleted,
//                   ]}
//                 >
//                   {task.label}
//                 </Text>
  
//                 {(task.time || task.price) && (
//                   <View style={styles.taskMeta}>
//                     {task.time ? (
//                       <View style={styles.taskMetaItem}>
//                         <Ionicons
//                           name="time-outline"
//                           size={12}
//                           color={colors.secondaryText}
//                         />
  
//                         <Text style={styles.taskMetaText}>
//                           {task.time} {tSafe('min', 'min')}
//                           {task.time > 1 ? 's' : ''}
//                         </Text>
//                       </View>
//                     ) : null}
  
//                     {task.price ? (
//                       <View style={styles.taskMetaItem}>
//                         <Ionicons
//                           name="cash-outline"
//                           size={12}
//                           color={colors.success}
//                         />
  
//                         <Text style={styles.taskMetaText}>
//                           ${task.price}
//                         </Text>
//                       </View>
//                     ) : null}
//                   </View>
//                 )}
//               </View>
  
//               {task.value ? (
//                 <View style={styles.completedIndicator}>
//                   <Ionicons
//                     name="checkmark-circle"
//                     size={20}
//                     color={colors.success}
//                   />
//                 </View>
//               ) : (
//                 <Ionicons
//                   name="ellipse-outline"
//                   size={20}
//                   color={colors.mutedText}
//                 />
//               )}
//             </View>
//           </TouchableOpacity>
//         );
//       }
//     );
  
//     // -------------------------------------------------------
//     // Room progress
//     // -------------------------------------------------------
  
//     const getRoomProgress = useCallback(
//       (room) => {
//         const roomData = selectedImages[room.id];
  
//         if (!roomData) return 0;
  
//         const isExtraRoom = room.id === 'Extra';
  
//         const roomTasks = roomData.tasks || [];
//         const roomPhotos = roomData.photos || [];
  
//         const taskProgress =
//           roomTasks.length > 0
//             ? (roomTasks.filter((task) => task.value).length /
//                 roomTasks.length) *
//               (isExtraRoom ? 100 : 50)
//             : 0;
  
//         const photoProgress = isExtraRoom
//           ? 0
//           : Math.min(
//               (roomPhotos.length / MINIMUM_ROOM_PHOTOS) * 50,
//               50
//             );
  
//         return Math.min(taskProgress + photoProgress, 100);
//       },
//       [selectedImages]
//     );
  
//     // -------------------------------------------------------
//     // Check whether room is complete
//     // -------------------------------------------------------
  
//     const isRoomComplete = useCallback(
//       (room) => {
//         const roomData = selectedImages[room.id];
  
//         if (!roomData) return false;
  
//         const isExtraRoom = room.id === 'Extra';
  
//         const roomTasks = roomData.tasks || [];
//         const roomPhotos = roomData.photos || [];
  
//         const tasksComplete = roomTasks.every(
//           (task) => task.value === true
//         );
  
//         const photosComplete =
//           isExtraRoom ||
//           roomPhotos.length >= MINIMUM_ROOM_PHOTOS;
  
//         return tasksComplete && photosComplete;
//       },
//       [selectedImages]
//     );
  
//     const completedRoomCount = rooms.filter((room) =>
//       isRoomComplete(room)
//     ).length;
  
//     const roomCompletionPercentage =
//       rooms.length > 0
//         ? (completedRoomCount / rooms.length) * 100
//         : 0;
  
//     const allRoomsComplete =
//       rooms.length > 0 &&
//       rooms.every((room) => isRoomComplete(room));
  
//     // -------------------------------------------------------
//     // Mark room complete
//     // -------------------------------------------------------
  
//     const markRoomComplete = (roomId) => {
//       if (isReadOnly) return;
  
//       const room = rooms.find((item) => item.id === roomId);
  
//       if (!room || !isRoomComplete(room)) return;
  
//       Alert.alert(
//         tSafe('mark_room_complete_title', 'Mark Room Complete'),
//         tSafe(
//           'mark_room_complete_confirmation',
//           'Are you sure this room is fully cleaned and all photos are taken?'
//         ),
//         [
//           {
//             text: tSafe('cancel', 'Cancel'),
//             style: 'cancel',
//           },
//           {
//             text: tSafe('mark_complete', 'Mark Complete'),
//             onPress: () => {
//               setRooms((previous) =>
//                 previous.map((item) =>
//                   item.id === roomId
//                     ? { ...item, completed: true }
//                     : item
//                 )
//               );
  
//               Alert.alert(
//                 tSafe('success_title', 'Success'),
//                 tSafe(
//                   'room_marked_complete',
//                   'Room marked as complete!'
//                 )
//               );
//             },
//           },
//         ]
//       );
//     };
  
//     // -------------------------------------------------------
//     // Room icons
//     // -------------------------------------------------------
  
//     const getRoomIcon = (type) => {
//       switch ((type || '').toLowerCase()) {
//         case 'bedroom':
//           return 'bed';
  
//         case 'bathroom':
//           return 'shower';
  
//         case 'kitchen':
//           return 'silverware-fork-knife';
  
//         case 'livingroom':
//         case 'living':
//           return 'sofa';
  
//         case 'extra':
//           return 'plus-circle';
  
//         default:
//           return 'home';
//       }
//     };
  
//     // -------------------------------------------------------
//     // Submit cleaning completion
//     // -------------------------------------------------------
  
//     const submitCompletion = useCallback(async () => {
//       if (isReadOnly) {
//         Alert.alert(
//           tSafe('read_only', 'Read Only'),
//           tSafe(
//             'read_only_message',
//             'You cannot submit after this job has been completed.'
//           )
//         );
  
//         return;
//       }
  
//       if (!allRoomsComplete) {
//         Alert.alert(
//           tSafe('incomplete_rooms_title', 'Incomplete Rooms'),
//           tSafe(
//             'complete_all_rooms_first',
//             'Please complete all rooms before finishing cleaning.'
//           )
//         );
  
//         return;
//       }
  
//       if (!validateTasks()) return;
  
//       setIsLoading(true);
  
//       try {
//         await userService.finishCleaning({
//           scheduleId,
//           cleanerId: currentUserId,
//           completed_tasks: selectedImages,
//           fee: parseFloat(cleaningFee) || 0,
//           completionTime: new Date(),
//         });
  
//         const firstName = currentUser?.firstname || '';
//         const lastName = currentUser?.lastname || '';
  
//         try {
//           if (hostTokens.length > 0) {
//             await sendPushNotifications(
//               hostTokens,
//               tSafe(
//                 'cleaner_completed_cleaning_title',
//                 '{name} Completed Cleaning',
//                 { name: firstName }
//               ),
//               tSafe(
//                 'cleaner_completed_cleaning_message',
//                 '{firstname} {lastname} has completed the cleaning.',
//                 {
//                   firstname: firstName,
//                   lastname: lastName,
//                 }
//               ),
//               {
//                 screen: ROUTES.host_task_progress,
//                 params: { scheduleId },
//               }
//             );
//           }
//         } catch (notificationError) {
//           console.error(
//             'Unable to notify host:',
//             notificationError
//           );
//         }
  
//         Alert.alert(
//           tSafe('success_title', 'Success'),
//           tSafe(
//             'cleaning_completed',
//             'Cleaning completed successfully!'
//           )
//         );
  
//         await fetchImages();
//       } catch (error) {
//         console.error(
//           'Error completing cleaning:',
//           error
//         );
  
//         Alert.alert(
//           tSafe('error_title', 'Error'),
//           error?.response?.data?.detail ||
//             tSafe(
//               'completion_failed',
//               'Unable to complete cleaning. Please try again.'
//             )
//         );
//       } finally {
//         setIsLoading(false);
//       }
//     }, [
//       isReadOnly,
//       allRoomsComplete,
//       validateTasks,
//       scheduleId,
//       currentUserId,
//       selectedImages,
//       cleaningFee,
//       currentUser,
//       hostTokens,
//       fetchImages,
//     ]);
  
//     // -------------------------------------------------------
//     // RoomCard
//     // -------------------------------------------------------
  
//     const RoomCard = ({ room }) => {
//       const progress = getRoomProgress(room);
//       const complete = isRoomComplete(room);
  
//       const roomData = selectedImages[room.id] || {};
  
//       const totalTasks = roomData.tasks?.length || 0;
  
//       const completedTasks =
//         roomData.tasks?.filter((task) => task.value).length || 0;
  
//       const photoCount = roomData.photos?.length || 0;
  
//       const photoTarget = room.isExtra
//         ? 0
//         : MINIMUM_ROOM_PHOTOS;
  
//       return (
//         <TouchableOpacity
//           style={[
//             styles.roomCard,
//             selectedRoom?.id === room.id &&
//               styles.selectedRoomCard,
//             complete && styles.completedRoomCard,
//           ]}
//           onPress={() => setSelectedRoom(room)}
//           activeOpacity={0.9}
//         >
//           <View style={styles.roomCardHeader}>
//             <View style={styles.roomIconWrapper}>
//               <View
//                 style={[
//                   styles.roomIcon,
//                   complete && styles.completedRoomIcon,
//                 ]}
//               >
//                 <MaterialCommunityIcons
//                   name={getRoomIcon(room.type)}
//                   size={24}
//                   color={
//                     complete
//                       ? colors.success
//                       : colors.primary
//                   }
//                 />
//               </View>
  
//               {complete && (
//                 <View
//                   style={[
//                     styles.completeBadge,
//                     {
//                       backgroundColor: colors.success,
//                     },
//                   ]}
//                 >
//                   <MaterialCommunityIcons
//                     name="check"
//                     size={12}
//                     color="#FFFFFF"
//                   />
//                 </View>
//               )}
//             </View>
  
//             <View style={styles.roomInfo}>
//               <Text style={styles.roomName}>
//                 {room.name}
//               </Text>
  
//               <View style={styles.roomMeta}>
//                 <View
//                   style={[
//                     styles.statusChip,
//                     complete
//                       ? styles.statusChipComplete
//                       : styles.statusChipInProgress,
//                   ]}
//                 >
//                   <View
//                     style={[
//                       styles.statusDot,
//                       {
//                         backgroundColor: complete
//                           ? colors.success
//                           : colors.warning,
//                       },
//                     ]}
//                   />
  
//                   <Text style={styles.statusChipText}>
//                     {complete
//                       ? tSafe('complete_status', 'Complete')
//                       : tSafe(
//                           'in_progress_status',
//                           'In Progress'
//                         )}
//                   </Text>
//                 </View>
//               </View>
//             </View>
  
//             <View style={styles.roomStats}>
//               <View style={styles.statItem}>
//                 <MaterialCommunityIcons
//                   name="camera-outline"
//                   size={14}
//                   color={colors.icon}
//                 />
  
//                 <Text style={styles.statText}>
//                   {photoCount}/
//                   {photoTarget === 0 ? '∞' : photoTarget}
//                 </Text>
//               </View>
  
//               <View style={styles.statDivider} />
  
//               <View style={styles.statItem}>
//                 <MaterialCommunityIcons
//                   name="check-circle-outline"
//                   size={14}
//                   color={colors.icon}
//                 />
  
//                 <Text style={styles.statText}>
//                   {completedTasks}/{totalTasks}
//                 </Text>
//               </View>
//             </View>
//           </View>
  
//           <View style={styles.progressContainer}>
//             <View style={styles.progressBar}>
//               <View
//                 style={[
//                   styles.progressFill,
//                   {
//                     width: `${progress}%`,
//                     backgroundColor: complete
//                       ? colors.success
//                       : colors.primary,
//                   },
//                 ]}
//               />
//             </View>
  
//             <View style={styles.progressLabel}>
//               <Text style={styles.progressPercent}>
//                 {Math.round(progress)}%
//               </Text>
  
//               <Text style={styles.progressText}>
//                 {tSafe('complete_percent', 'complete')}
//               </Text>
//             </View>
//           </View>
  
//           <View
//             style={[
//               styles.roomActionButton,
//               {
//                 backgroundColor: complete
//                   ? colors.success
//                   : colors.primary,
//               },
//             ]}
//           >
//             <Text style={styles.roomActionButtonText}>
//               {complete
//                 ? tSafe('review', 'Review')
//                 : tSafe('continue', 'Continue')}
//             </Text>
  
//             <Ionicons
//               name={
//                 complete
//                   ? 'chevron-forward'
//                   : 'arrow-forward'
//               }
//               size={18}
//               color="#FFFFFF"
//             />
//           </View>
//         </TouchableOpacity>
//       );
//     };
  
//     // -------------------------------------------------------
//     // RoomWorkspace
//     // -------------------------------------------------------
  
//     const RoomWorkspace = ({ room, onBack }) => {
//       const roomData = selectedImages[room.id] || {};
//       const isExtraRoom = room.id === 'Extra';
  
//       const scrollRef = useRef(null);
//       const scrollOffsetRef = useRef(0);
  
//       useEffect(() => {
//         if (
//           scrollRef.current &&
//           scrollOffsetRef.current > 0
//         ) {
//           requestAnimationFrame(() => {
//             scrollRef.current?.scrollTo({
//               y: scrollOffsetRef.current,
//               animated: false,
//             });
//           });
//         }
//       }, [room.id]);
  
//       const roomTasks = roomData.tasks || [];
//       const roomPhotos = roomData.photos || [];
  
//       const completedTasksCount = roomTasks.filter(
//         (task) => task.value
//       ).length;
  
//       const roomComplete = isRoomComplete(room);
  
//       return (
//         <View style={styles.workspace}>
//           <View style={styles.workspaceHeader}>
//             <TouchableOpacity
//               onPress={onBack}
//               style={styles.backButton}
//               accessibilityLabel="Back to rooms"
//             >
//               <Ionicons
//                 name="arrow-back"
//                 size={24}
//                 color={colors.primary}
//               />
//             </TouchableOpacity>
  
//             <View style={styles.roomTitleSection}>
//               <Text style={styles.workspaceRoomTitle}>
//                 {room.name}
//               </Text>
  
//               <Text style={styles.workspaceRoomSubtitle}>
//                 {roomComplete
//                   ? tSafe('completed', 'Completed')
//                   : tSafe('in_progress', 'In Progress')}
//               </Text>
//             </View>
  
//             <CircularProgress
//               value={getRoomProgress(room)}
//               radius={24}
//               duration={500}
//               progressValueColor={
//                 roomComplete
//                   ? colors.success
//                   : colors.primary
//               }
//               activeStrokeColor={
//                 roomComplete
//                   ? colors.success
//                   : colors.primary
//               }
//               activeStrokeWidth={4}
//               inActiveStrokeWidth={4}
//               inActiveStrokeColor={colors.border}
//               maxValue={100}
//             />
//           </View>
  
//           <ScrollView
//             ref={scrollRef}
//             onScroll={(event) => {
//               scrollOffsetRef.current =
//                 event.nativeEvent.contentOffset.y;
//             }}
//             scrollEventThrottle={16}
//             style={styles.workspaceContent}
//             showsVerticalScrollIndicator={false}
//             removeClippedSubviews={false}
//           >
//             {/* Photos */}
//             <View style={styles.section}>
//               <View style={styles.sectionHeader}>
//                 <Ionicons
//                   name="camera"
//                   size={22}
//                   color={colors.primary}
//                 />
  
//                 <Text style={styles.sectionTitleInline}>
//                   {isExtraRoom
//                     ? tSafe(
//                         'additional_photos_optional',
//                         'Additional Photos (Optional)'
//                       )
//                     : tSafe('after_photos', 'After Photos')}
//                 </Text>
  
//                 {!isExtraRoom && (
//                   <View style={styles.badge}>
//                     <Text style={styles.badgeText}>
//                       {roomPhotos.length}/
//                       {MINIMUM_ROOM_PHOTOS}
//                     </Text>
//                   </View>
//                 )}
//               </View>
  
//               <Text style={styles.sectionDescription}>
//                 {isExtraRoom
//                   ? tSafe(
//                       'extra_photos_description',
//                       'Take photos of any additional cleaning tasks if needed'
//                     )
//                   : tSafe(
//                       'after_photos_description',
//                       'Take photos of the same areas as your before photos'
//                     )}
//               </Text>
  
//               <View style={styles.photoGallery}>
//                 <FlatList
//                   data={roomPhotos}
//                   horizontal
//                   keyExtractor={(item, index) =>
//                     `${item.id || item.img_url || 'photo'}_${index}`
//                   }
//                   renderItem={({ item, index }) => (
//                     <ThumbnailItem
//                       photo={item}
//                       index={index}
//                       taskTitle={room.id}
//                       photosArray={roomPhotos}
//                       onDelete={handleDeletePhoto}
//                       openImageViewer={openImageViewer}
//                       invertPercentage={invertPercentage}
//                       isReadOnly={isReadOnly}
//                       styles={styles}
//                       colors={colors}
//                     />
//                   )}
//                   showsHorizontalScrollIndicator={false}
//                   contentContainerStyle={
//                     styles.previewContainer
//                   }
//                   ListEmptyComponent={
//                     <View style={styles.emptyPhotos}>
//                       <Ionicons
//                         name="camera-outline"
//                         size={40}
//                         color={colors.mutedText}
//                       />
  
//                       <Text style={styles.emptyPhotosText}>
//                         {tSafe('no_photos_yet', 'No photos yet')}
//                       </Text>
  
//                       <Text
//                         style={styles.emptyPhotosSubtext}
//                       >
//                         {isExtraRoom
//                           ? tSafe(
//                               'photos_optional_message',
//                               'Photos are optional for extra tasks'
//                             )
//                           : tSafe(
//                               'tap_to_add_photos',
//                               'Tap the button below to add photos'
//                             )}
//                       </Text>
//                     </View>
//                   }
//                 />
//               </View>
  
//               <TouchableOpacity
//                 style={[
//                   styles.addPhotosButton,
//                   isReadOnly && styles.disabledButton,
//                 ]}
//                 onPress={() => openCamera(room.id)}
//                 disabled={isReadOnly}
//               >
//                 <View style={styles.addButtonContent}>
//                   <Ionicons
//                     name="add-circle"
//                     size={24}
//                     color="#FFFFFF"
//                   />
  
//                   <View style={styles.addButtonTextContainer}>
//                     <Text style={styles.addButtonMainText}>
//                       {isExtraRoom
//                         ? tSafe(
//                             'add_optional_photos',
//                             'Add Optional Photos'
//                           )
//                         : roomPhotos.length >=
//                             MINIMUM_ROOM_PHOTOS
//                           ? tSafe(
//                               'add_more_photos',
//                               'Add More Photos'
//                             )
//                           : tSafe(
//                               'take_photos',
//                               'Take Photos'
//                             )}
//                     </Text>
  
//                     <Text style={styles.addButtonSubText}>
//                       {isReadOnly
//                         ? tSafe(
//                             'read_only_photos',
//                             'Read only – no changes allowed'
//                           )
//                         : isExtraRoom
//                           ? tSafe(
//                               'document_additional_work',
//                               'Document any additional cleaning work'
//                             )
//                           : roomPhotos.length >=
//                               MINIMUM_ROOM_PHOTOS
//                             ? tSafe(
//                                 'can_add_more_photos',
//                                 'You can add more photos if needed'
//                               )
//                             : tSafe(
//                                 'photos_needed',
//                                 '{count} more needed',
//                                 {
//                                   count: Math.max(
//                                     0,
//                                     MINIMUM_ROOM_PHOTOS -
//                                       roomPhotos.length
//                                   ),
//                                 }
//                               )}
//                     </Text>
//                   </View>
//                 </View>
//               </TouchableOpacity>
//             </View>
  
//             {/* Tasks */}
//             <View
//               style={[
//                 styles.section,
//                 isExtraRoom && styles.extraSection,
//               ]}
//             >
//               <View style={styles.sectionHeader}>
//                 <Ionicons
//                   name="checkmark-circle"
//                   size={22}
//                   color={colors.primary}
//                 />
  
//                 <Text style={styles.sectionTitleInline}>
//                   {isExtraRoom
//                     ? tSafe(
//                         'additional_tasks',
//                         'Additional Tasks'
//                       )
//                     : tSafe(
//                         'cleaning_tasks',
//                         'Cleaning Tasks'
//                       )}
//                 </Text>
  
//                 <View style={styles.badge}>
//                   <Text style={styles.badgeText}>
//                     {completedTasksCount}/{roomTasks.length}
//                   </Text>
//                 </View>
//               </View>
  
//               <View style={styles.taskProgress}>
//                 <View style={styles.taskProgressBar}>
//                   <View
//                     style={[
//                       styles.taskProgressFill,
//                       {
//                         width: `${
//                           roomTasks.length > 0
//                             ? (completedTasksCount /
//                                 roomTasks.length) *
//                               100
//                             : 0
//                         }%`,
//                         backgroundColor: colors.primary,
//                       },
//                     ]}
//                   />
//                 </View>
  
//                 <Text style={styles.taskProgressText}>
//                   {completedTasksCount}{' '}
//                   {tSafe('of', 'of')} {roomTasks.length}{' '}
//                   {tSafe('tasks_completed', 'tasks completed')}
//                 </Text>
//               </View>
  
//               <View style={styles.taskList}>
//                 {roomTasks.map((task) => (
//                   <TaskItem
//                     key={task.id}
//                     task={task}
//                     roomId={room.id}
//                   />
//                 ))}
  
//                 {roomTasks.length === 0 && (
//                   <View style={styles.noTasksContainer}>
//                     <Ionicons
//                       name="list-outline"
//                       size={40}
//                       color={colors.mutedText}
//                     />
  
//                     <Text style={styles.noTasksText}>
//                       {tSafe(
//                         'no_tasks_assigned',
//                         'No tasks assigned'
//                       )}
//                     </Text>
//                   </View>
//                 )}
//               </View>
//             </View>
  
//             {/* Requirements */}
//             <View style={styles.requirementsSection}>
//               <Text style={styles.requirementsTitle}>
//                 {tSafe(
//                   'to_complete',
//                   'To complete this {type}:',
//                   {
//                     type: isExtraRoom
//                       ? tSafe('section', 'section')
//                       : tSafe('room', 'room'),
//                   }
//                 )}
//               </Text>
  
//               {!isExtraRoom && (
//                 <View style={styles.requirementItem}>
//                   <Ionicons
//                     name={
//                       roomPhotos.length >= MINIMUM_ROOM_PHOTOS
//                         ? 'checkmark-circle'
//                         : 'ellipse-outline'
//                     }
//                     size={20}
//                     color={
//                       roomPhotos.length >= MINIMUM_ROOM_PHOTOS
//                         ? colors.success
//                         : colors.icon
//                     }
//                   />
  
//                   <Text
//                     style={[
//                       styles.requirementText,
//                       roomPhotos.length >= MINIMUM_ROOM_PHOTOS &&
//                         styles.requirementTextCompleted,
//                     ]}
//                   >
//                     {tSafe(
//                       'minimum_photos',
//                       'Minimum 3 photos ({count}/{total})',
//                       {
//                         count: roomPhotos.length,
//                         total: MINIMUM_ROOM_PHOTOS,
//                       }
//                     )}
//                   </Text>
//                 </View>
//               )}
  
//               <View style={styles.requirementItem}>
//                 <Ionicons
//                   name={
//                     roomTasks.every((task) => task.value)
//                       ? 'checkmark-circle'
//                       : 'ellipse-outline'
//                   }
//                   size={20}
//                   color={
//                     roomTasks.every((task) => task.value)
//                       ? colors.success
//                       : colors.icon
//                   }
//                 />
  
//                 <Text
//                   style={[
//                     styles.requirementText,
//                     roomTasks.every((task) => task.value) &&
//                       styles.requirementTextCompleted,
//                   ]}
//                 >
//                   {tSafe(
//                     'all_tasks_completed',
//                     'All tasks completed ({count}/{total})',
//                     {
//                       count: completedTasksCount,
//                       total: roomTasks.length,
//                     }
//                   )}
//                 </Text>
//               </View>
//             </View>
//           </ScrollView>
  
//           {/* Room completion action */}
//           <View style={styles.completionSection}>
//             {roomComplete ? (
//               room.completed ? (
//                 <View style={styles.alreadyCompleted}>
//                   <Ionicons
//                     name="checkmark-done-circle"
//                     size={24}
//                     color={colors.success}
//                   />
  
//                   <Text style={styles.alreadyCompletedText}>
//                     {room.name}{' '}
//                     {tSafe(
//                       'already_completed',
//                       'is already completed'
//                     )}
//                   </Text>
//                 </View>
//               ) : (
//                 <TouchableOpacity
//                   style={[
//                     styles.markCompleteButton,
//                     isReadOnly && styles.disabledButton,
//                   ]}
//                   onPress={() => markRoomComplete(room.id)}
//                   disabled={isReadOnly}
//                 >
//                   <Ionicons
//                     name="checkmark-done"
//                     size={24}
//                     color="#FFFFFF"
//                   />
  
//                   <View
//                     style={styles.markCompleteButtonTexts}
//                   >
//                     <Text
//                       style={styles.markCompleteButtonMain}
//                     >
//                       {tSafe(
//                         'mark_room_complete',
//                         'Mark {room} Complete',
//                         { room: room.name }
//                       )}
//                     </Text>
  
//                     <Text
//                       style={styles.markCompleteButtonSub}
//                     >
//                       {tSafe(
//                         'all_requirements_met',
//                         'All requirements are met ✓'
//                       )}
//                     </Text>
//                   </View>
//                 </TouchableOpacity>
//               )
//             ) : (
//               <View style={styles.incompleteRequirements}>
//                 <Ionicons
//                   name="alert-circle"
//                   size={24}
//                   color={colors.warning}
//                 />
  
//                 <View
//                   style={styles.incompleteRequirementsTexts}
//                 >
//                   <Text
//                     style={styles.incompleteRequirementsMain}
//                   >
//                     {tSafe(
//                       'complete_requirements_to_finish',
//                       'Complete requirements to finish'
//                     )}
//                   </Text>
  
//                   <Text
//                     style={styles.incompleteRequirementsSub}
//                   >
//                     {!isExtraRoom &&
//                       roomPhotos.length < MINIMUM_ROOM_PHOTOS &&
//                       tSafe(
//                         'more_photos_needed',
//                         '{count} more photos, ',
//                         {
//                           count: MINIMUM_ROOM_PHOTOS -
//                             roomPhotos.length,
//                         }
//                       )}
  
//                     {
//                       roomTasks.filter(
//                         (task) => !task.value
//                       ).length
//                     }{' '}
//                     {tSafe('more_tasks', 'more tasks')}
//                   </Text>
//                 </View>
//               </View>
//             )}
//           </View>
//         </View>
//       );
//     };
  
//     // -------------------------------------------------------
//     // Main render
//     // -------------------------------------------------------
  
//     return (
//       <SafeAreaView style={styles.container}>
//         {/* Image viewer */}
//         <RNModal
//           isVisible={isImageViewerVisible}
//           style={styles.fullScreenModal}
//           onBackdropPress={() =>
//             setImageViewerVisible(false)
//           }
//           onBackButtonPress={() =>
//             setImageViewerVisible(false)
//           }
//         >
//           <View style={styles.modalContainer}>
//             <ImageViewer
//               imageUrls={currentImages}
//               index={currentImageIndex}
//               backgroundColor="#000000"
//               enableSwipeDown
//               enableImageZoom
//               onSwipeDown={() =>
//                 setImageViewerVisible(false)
//               }
//               renderImage={(props) => (
//                 <Image
//                   source={props.source}
//                   style={styles.fullSizeImage}
//                   contentFit="contain"
//                 />
//               )}
//             />
  
//             {currentImages[currentImageIndex]?.cleanliness && (
//               <Animated.View
//                 style={[
//                   styles.analysisPanel,
//                   {
//                     transform: [
//                       { translateY: pan.y },
//                     ],
//                     opacity: overlayOpacity,
//                   },
//                 ]}
//                 {...panResponder.panHandlers}
//               >
//                 <View style={styles.dragHandle} />
  
//                 <View style={styles.analysisContent}>
//                   <Text style={styles.analysisTitle}>
//                     {tSafe(
//                       'cleanliness_analysis',
//                       'CLEANLINESS ANALYSIS'
//                     )}
//                   </Text>
  
//                   <View style={styles.scoreSection}>
//                     <Text style={styles.analysisSectionTitle}>
//                       {tSafe('this_photo', 'THIS PHOTO')}
//                     </Text>
  
//                     <View style={styles.scoreRow}>
//                       <View style={styles.scoreText}>
//                         <Text style={styles.scorePercentage}>
//                           {invertPercentage(
//                             currentImages[currentImageIndex]
//                               .cleanliness.individual_overall || 0
//                           ).toFixed(0)}
//                           %
//                         </Text>
  
//                         <Text style={styles.scoreLabel}>
//                           {getCleanlinessLabel(
//                             invertPercentage(
//                               currentImages[currentImageIndex]
//                                 .cleanliness.individual_overall || 0
//                             )
//                           )}
//                         </Text>
//                       </View>
  
//                       <CircularProgress
//                         value={invertPercentage(
//                           currentImages[currentImageIndex]
//                             .cleanliness.individual_overall || 0
//                         )}
//                         radius={35}
//                         activeStrokeColor={getCleanlinessColor(
//                           invertPercentage(
//                             currentImages[currentImageIndex]
//                               .cleanliness.individual_overall || 0
//                           )
//                         )}
//                         inActiveStrokeColor="#3A3A3A"
//                         maxValue={100}
//                       />
//                     </View>
//                   </View>
  
//                   <Text style={styles.analysisSectionTitle}>
//                     {tSafe('main_issues', 'MAIN ISSUES')}
//                   </Text>
  
//                   <View style={styles.issuesList}>
//                     {Object.entries(
//                       currentImages[currentImageIndex]
//                         .cleanliness.scores || {}
//                     )
//                       .sort(([, a], [, b]) => b - a)
//                       .slice(0, 3)
//                       .map(([factor, score]) => (
//                         <View
//                           key={factor}
//                           style={styles.issueItem}
//                         >
//                           <Text style={styles.issueName}>
//                             {factor
//                               .replace(/_/g, ' ')
//                               .toUpperCase()}
//                           </Text>
  
//                           <Text
//                             style={[
//                               styles.issueScore,
//                               {
//                                 color: getCleanlinessColor(
//                                   100 - score * 10
//                                 ),
//                               },
//                             ]}
//                           >
//                             {(100 - score * 10).toFixed(0)}%
//                           </Text>
//                         </View>
//                       ))}
//                   </View>
//                 </View>
//               </Animated.View>
//             )}
  
//             <TouchableOpacity
//               style={styles.modalCloseButton}
//               onPress={() =>
//                 setImageViewerVisible(false)
//               }
//             >
//               <Ionicons
//                 name="close"
//                 size={24}
//                 color="#FFFFFF"
//               />
//             </TouchableOpacity>
//           </View>
//         </RNModal>
  
//         {/* Camera modal */}
//         <RNModal
//           isVisible={cameraVisible}
//           style={styles.fullScreenModal}
//           onBackdropPress={onCloseCamera}
//           onBackButtonPress={onCloseCamera}
//         >
//           <View style={styles.cameraModalContainer}>
//             <View style={styles.cameraHeader}>
//               <TouchableOpacity
//                 style={styles.cameraCloseButton}
//                 onPress={onCloseCamera}
//               >
//                 <Ionicons
//                   name="chevron-down"
//                   size={28}
//                   color="#FFFFFF"
//                 />
//               </TouchableOpacity>
  
//               {!isSimulator && permission?.granted && (
//                 <TouchableOpacity
//                   style={styles.flipButton}
//                   onPress={flipCamera}
//                 >
//                   <Ionicons
//                     name="camera-reverse"
//                     size={24}
//                     color="#FFFFFF"
//                   />
//                 </TouchableOpacity>
//               )}
//             </View>
  
//             {isSimulator ? (
//               <View style={styles.simulatorContainer}>
//                 <Ionicons
//                   name="images-outline"
//                   size={64}
//                   color="#FFFFFF"
//                 />
  
//                 <Text style={styles.simulatorText}>
//                   {tSafe(
//                     'camera_not_available_simulator',
//                     'Camera not available in simulator'
//                   )}
//                 </Text>
  
//                 <Text style={styles.simulatorSubtext}>
//                   {tSafe(
//                     'use_pick_from_library',
//                     'Use "Pick from Library" button below to add photos'
//                   )}
//                 </Text>
//               </View>
//             ) : !permission ? (
//               <View style={styles.permissionContainer}>
//                 <ActivityIndicator
//                   size="large"
//                   color="#FFFFFF"
//                 />
  
//                 <Text style={styles.permissionText}>
//                   {tSafe(
//                     'requesting_camera_permission',
//                     'Requesting camera permission...'
//                   )}
//                 </Text>
//               </View>
//             ) : !permission.granted ? (
//               <View style={styles.permissionContainer}>
//                 <Ionicons
//                   name="camera-off"
//                   size={48}
//                   color="#FFFFFF"
//                 />
  
//                 <Text style={styles.permissionText}>
//                   {tSafe(
//                     'no_access_camera',
//                     'No access to camera'
//                   )}
//                 </Text>
  
//                 <TouchableOpacity
//                   style={styles.permissionButton}
//                   onPress={() => {
//                     setCameraVisible(false);
  
//                     Alert.alert(
//                       tSafe(
//                         'permission_required_title',
//                         'Permission Required'
//                       ),
//                       tSafe(
//                         'enable_camera_permissions',
//                         'Please enable camera permissions in your device settings.'
//                       ),
//                       [
//                         {
//                           text: tSafe('ok', 'OK'),
//                         },
//                       ]
//                     );
//                   }}
//                 >
//                   <Text style={styles.permissionButtonText}>
//                     {tSafe('ok', 'OK')}
//                   </Text>
//                 </TouchableOpacity>
//               </View>
//             ) : (
//               <CameraView
//                 style={styles.camera}
//                 facing={facing}
//                 ref={cameraRef}
//                 onCameraReady={() =>
//                   setIsCameraReady(true)
//                 }
//               >
//                 <View style={styles.photoCounter}>
//                   <Ionicons
//                     name="images-outline"
//                     size={16}
//                     color="#FFFFFF"
//                   />
  
//                   <Text style={styles.photoCounterText}>
//                     {photos.length}/{MAX_IMAGES_UPLOAD}
//                   </Text>
//                 </View>
  
//                 <View style={styles.cameraControls}>
//                   <TouchableOpacity
//                     style={styles.captureButton}
//                     onPress={takePicture}
//                     disabled={
//                       photos.length >= MAX_IMAGES_UPLOAD
//                     }
//                   >
//                     <View
//                       style={styles.captureButtonInner}
//                     >
//                       <Ionicons
//                         name="camera"
//                         size={32}
//                         color="#FFFFFF"
//                       />
//                     </View>
//                   </TouchableOpacity>
//                 </View>
//               </CameraView>
//             )}
  
//             <View style={styles.bottomSection}>
//               {photos.length === 0 &&
//                 !isReadOnly && (
//                   <TouchableOpacity
//                     style={styles.libraryButtonBottom}
//                     onPress={pickImageFromLibrary}
//                   >
//                     <Ionicons
//                       name="images"
//                       size={20}
//                       color="#FFFFFF"
//                     />
  
//                     <Text
//                       style={styles.libraryButtonBottomText}
//                     >
//                       {tSafe(
//                         'pick_from_library',
//                         'Pick from Library'
//                       )}
//                     </Text>
//                   </TouchableOpacity>
//                 )}
  
//               {photos.length > 0 && (
//                 <>
//                   <View style={styles.thumbnailSection}>
//                     <Text style={styles.thumbnailTitle}>
//                       {tSafe(
//                         'selected_photos',
//                         'Selected Photos'
//                       )}
//                     </Text>
  
//                     <FlatList
//                       data={photos}
//                       horizontal
//                       keyExtractor={(item, index) =>
//                         `${item.filename}_${index}`
//                       }
//                       renderItem={({ item, index }) => (
//                         <View
//                           style={styles.thumbnailWrapper}
//                         >
//                           <Image
//                             source={{
//                               uri: item.uri || item.file,
//                             }}
//                             style={styles.preview}
//                             contentFit="cover"
//                           />
  
//                           {!isReadOnly && (
//                             <TouchableOpacity
//                               onPress={() =>
//                                 removePhoto(index)
//                               }
//                               style={styles.removeButton}
//                             >
//                               <Ionicons
//                                 name="close-circle"
//                                 size={20}
//                                 color="#FFFFFF"
//                               />
//                             </TouchableOpacity>
//                           )}
  
//                           <View style={styles.previewNumber}>
//                             <Text
//                               style={styles.previewNumberText}
//                             >
//                               {index + 1}
//                             </Text>
//                           </View>
//                         </View>
//                       )}
//                       contentContainerStyle={
//                         styles.previewContainer
//                       }
//                       showsHorizontalScrollIndicator={false}
//                     />
//                   </View>
  
//                   <TouchableOpacity
//                     style={[
//                       styles.uploadButton,
//                       (isUploading || isReadOnly) &&
//                         styles.uploadButtonDisabled,
//                     ]}
//                     onPress={onSubmit}
//                     disabled={isUploading || isReadOnly}
//                   >
//                     {isUploading ? (
//                       <ActivityIndicator
//                         size="small"
//                         color="#FFFFFF"
//                       />
//                     ) : (
//                       <>
//                         <Ionicons
//                           name="cloud-upload-outline"
//                           size={22}
//                           color="#FFFFFF"
//                         />
  
//                         <Text style={styles.uploadButtonText}>
//                           {isReadOnly
//                             ? tSafe(
//                                 'read_only_upload',
//                                 'Read Only'
//                               )
//                             : tSafe(
//                                 'upload_photos',
//                                 'Upload {count} photo{plural}',
//                                 {
//                                   count: photos.length,
//                                   plural:
//                                     photos.length !== 1
//                                       ? 's'
//                                       : '',
//                                 }
//                               )}
//                         </Text>
//                       </>
//                     )}
//                   </TouchableOpacity>
//                 </>
//               )}
  
//               {photos.length === 0 &&
//                 !isReadOnly && (
//                   <Text style={styles.cameraInstructions}>
//                     {tSafe(
//                       'camera_instructions',
//                       'Tap the camera button to capture photos'
//                     )}
//                   </Text>
//                 )}
//             </View>
//           </View>
//         </RNModal>
  
//         {/* Main content */}
//         {cameraVisible ? null : (
//           <View style={styles.mainContent}>
//             {isLoading ? (
//               <View style={styles.loadingContainer}>
//               <ActivityIndicator
//                 size="large"
//                 color={colors.primary}
//               />
            
//               <Text style={styles.loadingText}>
//                 {tSafe('loading', 'Loading...')}
//               </Text>
//             </View>
//             ) : (
//               <>
//                 <View
//                   style={[
//                     styles.roomListContainer,
//                     roomToShow && styles.hiddenRoomList,
//                   ]}
//                   pointerEvents={
//                     roomToShow ? 'none' : 'auto'
//                   }
//                 >
//                   <View style={styles.header}>
//                     <Text style={styles.headline}>
//                       {tSafe(
//                         'after_photos_tasks',
//                         'After Photos & Tasks'
//                       )}
//                     </Text>
  
//                     <Text style={styles.subtitle}>
//                       {tSafe(
//                         'complete_rooms_order',
//                         'Complete rooms in any order. Each room needs 3+ photos (except Extra Tasks) and all tasks checked.'
//                       )}
//                     </Text>
  
//                     <View style={styles.minimalProgressRow}>
//                       <View style={styles.minimalProgressLeft}>
//                         <Text
//                           style={styles.minimalProgressTitle}
//                         >
//                           {tSafe('progress', 'Progress')}
//                         </Text>
  
//                         <View
//                           style={styles.minimalProgressBar}
//                         >
//                           <View
//                             style={[
//                               styles.minimalProgressFill,
//                               {
//                                 width: `${roomCompletionPercentage}%`,
//                                 backgroundColor: colors.primary,
//                               },
//                             ]}
//                           />
//                         </View>
//                       </View>
  
//                       <View
//                         style={styles.minimalProgressRight}
//                       >
//                         <Text
//                           style={styles.minimalProgressPercentage}
//                         >
//                           {Math.round(
//                             roomCompletionPercentage
//                           )}
//                           %
//                         </Text>
  
//                         <Text
//                           style={styles.minimalProgressText}
//                         >
//                           {completedRoomCount}/{rooms.length}{' '}
//                           {tSafe('rooms', 'rooms')}
//                         </Text>
//                       </View>
//                     </View>
//                   </View>
  
//                   <Text style={styles.allRoomsTitle}>
//                     {tSafe('all_rooms', 'All Rooms')}
//                   </Text>
  
//                   <ScrollView
//                     style={styles.roomsContainer}
//                     showsVerticalScrollIndicator={false}
//                   >
//                     {rooms.length > 0 ? (
//                       rooms.map((room) => (
//                         <RoomCard
//                           key={room.id}
//                           room={room}
//                         />
//                       ))
//                     ) : (
//                       <View style={styles.noRoomsContainer}>
//                         <Ionicons
//                           name="home-outline"
//                           size={48}
//                           color={colors.mutedText}
//                         />
  
//                         <Text style={styles.noRoomsText}>
//                           {tSafe(
//                             'no_rooms_assigned',
//                             'No rooms assigned'
//                           )}
//                         </Text>
//                       </View>
//                     )}
//                   </ScrollView>
  
//                   <TouchableOpacity
//                     style={[
//                       styles.finishButton,
//                       (!allRoomsComplete || isReadOnly) &&
//                         styles.disabledFinishButton,
//                     ]}
//                     onPress={submitCompletion}
//                     disabled={
//                       !allRoomsComplete ||
//                       isReadOnly ||
//                       isLoading
//                     }
//                   >
//                     <Ionicons
//                       name="checkmark-done-circle"
//                       size={24}
//                       color="#FFFFFF"
//                     />
  
//                     <View style={styles.finishButtonTexts}>
//                       <Text style={styles.finishButtonMain}>
//                         {isReadOnly
//                           ? tSafe(
//                               'read_only_submitted',
//                               'Submitted – Read Only'
//                             )
//                           : allRoomsComplete
//                             ? tSafe(
//                                 'finish_cleaning',
//                                 'Finish Cleaning'
//                               )
//                             : tSafe(
//                                 'complete_all_rooms_first',
//                                 'Complete All Rooms First'
//                               )}
//                       </Text>
  
//                       <Text style={styles.finishButtonSub}>
//                         {isReadOnly
//                           ? tSafe(
//                               'read_only_message',
//                               'This job has been submitted and is read only'
//                             )
//                           : allRoomsComplete
//                             ? tSafe(
//                                 'all_rooms_complete',
//                                 'All rooms are complete!'
//                               )
//                             : tSafe(
//                                 'rooms_remaining',
//                                 '{count} room(s) remaining',
//                                 {
//                                   count: rooms.filter(
//                                     (room) =>
//                                       !isRoomComplete(room)
//                                   ).length,
//                                 }
//                               )}
//                       </Text>
//                     </View>
  
//                     <Ionicons
//                       name="chevron-forward"
//                       size={20}
//                       color="#FFFFFF"
//                     />
//                   </TouchableOpacity>
//                 </View>
  
//                 {/* Animated room workspace */}
//                 {roomToShow && (
//                   <Animated.View
//                     style={[
//                       styles.workspaceContainer,
//                       {
//                         transform: [
//                           { translateX: slideAnim },
//                         ],
//                         opacity: fadeAnim,
//                       },
//                     ]}
//                   >
//                     <RoomWorkspace
//                       room={roomToShow}
//                       onBack={() => setSelectedRoom(null)}
//                     />
//                   </Animated.View>
//                 )}
//               </>
//             )}
//           </View>
//         )}
//       </SafeAreaView>
//     );
//   };
  
//   // ---------------------------------------------------------
//   // Theme-aware styles
//   // ---------------------------------------------------------
  
//   const createStyles = (theme) => {
//     const colors = getThemeColors(theme);
  
//     return StyleSheet.create({
//       container: {
//         flex: 1,
//         backgroundColor: colors.background,
//       },
  
//       mainContent: {
//         flex: 1,
//       },
  
//       loadingContainer: {
//         flex: 1,
//         justifyContent: 'center',
//         alignItems: 'center',
//         position: 'absolute',
//         top: 0,
//         left: 0,
//         right: 0,
//         bottom: 0,
//         backgroundColor: colors.background,
//         zIndex: 10,
//       },
  
//       header: {
//         padding: 20,
//         backgroundColor: colors.card,
//         borderBottomWidth: 1,
//         borderBottomColor: colors.border,
//       },
  
//       headline: {
//         fontSize: 24,
//         fontWeight: '700',
//         color: colors.text,
//         marginBottom: 4,
//       },
  
//       subtitle: {
//         fontSize: 14,
//         color: colors.secondaryText,
//         lineHeight: 20,
//       },
  
//       allRoomsTitle: {
//         fontSize: 18,
//         fontWeight: '600',
//         color: colors.text,
//         marginHorizontal: 16,
//         marginTop: 16,
//         marginBottom: 12,
//       },
  
//       roomsContainer: {
//         flex: 1,
//         paddingHorizontal: 16,
//       },
  
//       roomListContainer: {
//         flex: 1,
//       },
  
//       hiddenRoomList: {
//         opacity: 0,
//       },
  
//       roomCard: {
//         backgroundColor: colors.card,
//         borderRadius: 16,
//         padding: 16,
//         marginBottom: 14,
//         borderWidth: 1,
//         borderColor: colors.cardBorder,
//         shadowColor: colors.shadow,
//         shadowOffset: { width: 0, height: 2 },
//         shadowOpacity: colors.shadowOpacity,
//         shadowRadius: 8,
//         elevation: 2,
//       },
  
//       selectedRoomCard: {
//         borderColor: colors.primary,
//         backgroundColor: colors.selectedSurface,
//       },
  
//       completedRoomCard: {
//         borderColor: colors.success,
//       },
  
//       roomCardHeader: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         marginBottom: 14,
//       },
  
//       roomIconWrapper: {
//         position: 'relative',
//         marginRight: 12,
//       },
  
//       roomIcon: {
//         width: 48,
//         height: 48,
//         borderRadius: 24,
//         backgroundColor: colors.primaryLight,
//         justifyContent: 'center',
//         alignItems: 'center',
//       },
  
//       completedRoomIcon: {
//         backgroundColor: `${colors.success}20`,
//       },
  
//       completeBadge: {
//         position: 'absolute',
//         top: -4,
//         right: -4,
//         width: 20,
//         height: 20,
//         borderRadius: 10,
//         justifyContent: 'center',
//         alignItems: 'center',
//         borderWidth: 2,
//         borderColor: colors.card,
//       },
  
//       roomInfo: {
//         flex: 1,
//       },
  
//       roomName: {
//         fontSize: 16,
//         fontWeight: '600',
//         color: colors.text,
//         marginBottom: 4,
//       },
  
//       roomMeta: {
//         flexDirection: 'row',
//         alignItems: 'center',
//       },
  
//       statusChip: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         paddingHorizontal: 8,
//         paddingVertical: 4,
//         borderRadius: 12,
//         gap: 4,
//       },
  
//       statusChipComplete: {
//         backgroundColor: `${colors.success}20`,
//       },
  
//       statusChipInProgress: {
//         backgroundColor: `${colors.warning}20`,
//       },
  
//       statusDot: {
//         width: 6,
//         height: 6,
//         borderRadius: 3,
//       },
  
//       statusChipText: {
//         fontSize: 11,
//         fontWeight: '500',
//         color: colors.text,
//       },
  
//       roomStats: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: colors.background,
//         paddingHorizontal: 10,
//         paddingVertical: 6,
//         borderRadius: 12,
//       },
  
//       statItem: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         gap: 4,
//       },
  
//       statDivider: {
//         width: 1,
//         height: 16,
//         backgroundColor: colors.border,
//         marginHorizontal: 6,
//       },
  
//       statText: {
//         fontSize: 12,
//         fontWeight: '500',
//         color: colors.secondaryText,
//       },
  
//       progressContainer: {
//         marginBottom: 14,
//       },
  
//       progressBar: {
//         height: 6,
//         backgroundColor: colors.border,
//         borderRadius: 3,
//         overflow: 'hidden',
//         marginBottom: 6,
//       },
  
//       progressFill: {
//         height: '100%',
//         borderRadius: 3,
//       },
  
//       progressLabel: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'space-between',
//       },
  
//       progressPercent: {
//         fontSize: 13,
//         fontWeight: '600',
//         color: colors.text,
//       },
  
//       progressText: {
//         fontSize: 12,
//         color: colors.secondaryText,
//       },
  
//       roomActionButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         paddingVertical: 10,
//         paddingHorizontal: 16,
//         borderRadius: 10,
//         gap: 8,
//       },
  
//       roomActionButtonText: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '600',
//       },
  
//       workspace: {
//         flex: 1,
//         backgroundColor: colors.background,
//       },
  
//       workspaceHeader: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: colors.card,
//         padding: 16,
//         borderBottomWidth: 1,
//         borderBottomColor: colors.border,
//       },
  
//       backButton: {
//         marginRight: 12,
//       },
  
//       roomTitleSection: {
//         flex: 1,
//       },
  
//       workspaceRoomTitle: {
//         fontSize: 20,
//         fontWeight: '700',
//         color: colors.text,
//       },
  
//       workspaceRoomSubtitle: {
//         fontSize: 14,
//         color: colors.secondaryText,
//         marginTop: 2,
//       },
  
//       workspaceContent: {
//         flex: 1,
//         padding: 16,
//       },
  
//       section: {
//         backgroundColor: colors.card,
//         borderRadius: 12,
//         padding: 16,
//         marginBottom: 16,
//         borderWidth: 1,
//         borderColor: colors.cardBorder,
//         shadowColor: colors.shadow,
//         shadowOffset: { width: 0, height: 1 },
//         shadowOpacity: colors.shadowOpacity,
//         shadowRadius: 3,
//         elevation: 2,
//       },
  
//       extraSection: {
//         marginTop: 16,
//       },
  
//       sectionHeader: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         marginBottom: 12,
//         gap: 8,
//       },
  
//       sectionTitleInline: {
//         flex: 1,
//         fontSize: 16,
//         fontWeight: '600',
//         color: colors.text,
//       },
  
//       sectionDescription: {
//         fontSize: 13,
//         lineHeight: 19,
//         color: colors.secondaryText,
//         marginBottom: 14,
//       },
  
//       badge: {
//         marginLeft: 'auto',
//         backgroundColor: colors.primaryLight,
//         paddingHorizontal: 10,
//         paddingVertical: 4,
//         borderRadius: 12,
//       },
  
//       badgeText: {
//         fontSize: 12,
//         fontWeight: '600',
//         color: colors.primary,
//       },
  
//       photoGallery: {
//         marginBottom: 16,
//       },
  
//       addPhotosButton: {
//         backgroundColor: colors.buttonBackground,
//         borderRadius: 8,
//         padding: 16,
//       },
  
//       disabledButton: {
//         opacity: 0.5,
//       },
  
//       addButtonContent: {
//         flexDirection: 'row',
//         alignItems: 'center',
//       },
  
//       addButtonTextContainer: {
//         marginLeft: 12,
//         flex: 1,
//       },
  
//       addButtonMainText: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '600',
//         marginBottom: 2,
//       },
  
//       addButtonSubText: {
//         color: 'rgba(255,255,255,0.8)',
//         fontSize: 12,
//       },
  
//       taskProgress: {
//         marginBottom: 16,
//       },
  
//       taskProgressBar: {
//         height: 6,
//         backgroundColor: colors.border,
//         borderRadius: 3,
//         marginBottom: 8,
//         overflow: 'hidden',
//       },
  
//       taskProgressFill: {
//         height: '100%',
//         borderRadius: 3,
//       },
  
//       taskProgressText: {
//         fontSize: 12,
//         color: colors.secondaryText,
//         textAlign: 'center',
//       },
  
//       taskList: {
//         marginBottom: 8,
//       },
  
//       taskItem: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'space-between',
//         paddingVertical: 12,
//         borderBottomWidth: 1,
//         borderBottomColor: colors.divider,
//       },
  
//       taskItemCompleted: {
//         backgroundColor: colors.background,
//       },
  
//       readOnlyTaskItem: {
//         opacity: 0.8,
//       },
  
//       taskItemLeft: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         flex: 1,
//       },
  
//       taskTextContainer: {
//         marginLeft: 8,
//         flex: 1,
//       },
  
//       taskLabel: {
//         fontSize: 15,
//         fontWeight: '500',
//         color: colors.text,
//       },
  
//       taskLabelCompleted: {
//         color: colors.secondaryText,
//         textDecorationLine: 'line-through',
//       },
  
//       taskMeta: {
//         flexDirection: 'row',
//         marginTop: 4,
//         gap: 12,
//       },
  
//       taskMetaItem: {
//         flexDirection: 'row',
//         alignItems: 'center',
//       },
  
//       taskMetaText: {
//         fontSize: 12,
//         color: colors.secondaryText,
//         marginLeft: 4,
//       },
  
//       completedIndicator: {
//         marginLeft: 8,
//       },
  
//       noTasksContainer: {
//         alignItems: 'center',
//         padding: 20,
//       },
  
//       noTasksText: {
//         fontSize: 14,
//         color: colors.mutedText,
//         marginTop: 8,
//       },
  
//       requirementsSection: {
//         backgroundColor: colors.card,
//         borderRadius: 12,
//         padding: 16,
//         marginBottom: 16,
//         borderWidth: 1,
//         borderColor: colors.cardBorder,
//       },
  
//       requirementsTitle: {
//         fontSize: 16,
//         fontWeight: '600',
//         color: colors.text,
//         marginBottom: 12,
//       },
  
//       requirementItem: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         marginBottom: 8,
//       },
  
//       requirementText: {
//         fontSize: 14,
//         color: colors.secondaryText,
//         marginLeft: 8,
//         flex: 1,
//       },
  
//       requirementTextCompleted: {
//         color: colors.success,
//       },
  
//       completionSection: {
//         padding: 16,
//         backgroundColor: colors.card,
//         borderTopWidth: 1,
//         borderTopColor: colors.border,
//       },
  
//       markCompleteButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: colors.success,
//         paddingVertical: 16,
//         paddingHorizontal: 20,
//         borderRadius: 8,
//       },
  
//       markCompleteButtonTexts: {
//         marginLeft: 12,
//         flex: 1,
//       },
  
//       markCompleteButtonMain: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '600',
//       },
  
//       markCompleteButtonSub: {
//         color: 'rgba(255,255,255,0.8)',
//         fontSize: 12,
//         marginTop: 2,
//       },
  
//       alreadyCompleted: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         paddingVertical: 16,
//       },
  
//       alreadyCompletedText: {
//         fontSize: 16,
//         color: colors.success,
//         fontWeight: '600',
//         marginLeft: 8,
//         flexShrink: 1,
//       },
  
//       incompleteRequirements: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         paddingVertical: 16,
//       },
  
//       incompleteRequirementsTexts: {
//         marginLeft: 12,
//         flex: 1,
//       },
  
//       incompleteRequirementsMain: {
//         fontSize: 16,
//         color: colors.warning,
//         fontWeight: '600',
//       },
  
//       incompleteRequirementsSub: {
//         fontSize: 12,
//         color: colors.secondaryText,
//         marginTop: 4,
//       },
  
//       // Camera and modal
  
//       fullScreenModal: {
//         margin: 0,
//       },
  
//       cameraModalContainer: {
//         flex: 1,
//         backgroundColor: '#000000',
//       },
  
//       cameraHeader: {
//         position: 'absolute',
//         top: Platform.OS === 'ios' ? 50 : 30,
//         left: 20,
//         right: 20,
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'center',
//         zIndex: 10,
//       },
  
//       cameraCloseButton: {
//         backgroundColor: 'rgba(0,0,0,0.5)',
//         borderRadius: 20,
//         padding: 8,
//       },
  
//       flipButton: {
//         backgroundColor: 'rgba(0,0,0,0.5)',
//         borderRadius: 20,
//         padding: 8,
//       },
  
//       simulatorContainer: {
//         flex: 1,
//         justifyContent: 'center',
//         alignItems: 'center',
//         backgroundColor: '#000000',
//         paddingHorizontal: 20,
//       },
  
//       simulatorText: {
//         color: '#FFFFFF',
//         fontSize: 18,
//         fontWeight: '600',
//         marginTop: 20,
//         textAlign: 'center',
//       },
  
//       simulatorSubtext: {
//         color: '#CCCCCC',
//         fontSize: 14,
//         marginTop: 10,
//         textAlign: 'center',
//         marginBottom: 30,
//       },
  
//       permissionContainer: {
//         flex: 1,
//         justifyContent: 'center',
//         alignItems: 'center',
//         backgroundColor: '#000000',
//       },
  
//       permissionText: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         marginTop: 16,
//         textAlign: 'center',
//         paddingHorizontal: 20,
//       },
  
//       permissionButton: {
//         marginTop: 20,
//         backgroundColor: colors.primary,
//         paddingHorizontal: 20,
//         paddingVertical: 10,
//         borderRadius: 8,
//       },
  
//       permissionButtonText: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '600',
//       },
  
//       camera: {
//         flex: 1,
//       },
  
//       cameraControls: {
//         position: 'absolute',
//         bottom: 255,
//         alignSelf: 'center',
//       },
  
//       captureButton: {
//         alignItems: 'center',
//         justifyContent: 'center',
//       },
  
//       captureButtonInner: {
//         width: 70,
//         height: 70,
//         borderRadius: 35,
//         backgroundColor: 'rgba(255,255,255,0.3)',
//         justifyContent: 'center',
//         alignItems: 'center',
//         borderWidth: 3,
//         borderColor: '#FFFFFF',
//       },
  
//       photoCounter: {
//         position: 'absolute',
//         top: Platform.OS === 'ios' ? 100 : 80,
//         alignSelf: 'center',
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: 'rgba(0,0,0,0.7)',
//         paddingHorizontal: 12,
//         paddingVertical: 6,
//         borderRadius: 16,
//       },
  
//       photoCounterText: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '600',
//         marginLeft: 6,
//       },
  
//       bottomSection: {
//         position: 'absolute',
//         bottom: 0,
//         left: 0,
//         right: 0,
//         backgroundColor: 'rgba(0,0,0,0.85)',
//         paddingTop: 16,
//         paddingBottom: Platform.OS === 'ios' ? 34 : 16,
//         borderTopLeftRadius: 20,
//         borderTopRightRadius: 20,
//       },
  
//       thumbnailSection: {
//         marginBottom: 16,
//       },
  
//       thumbnailTitle: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '600',
//         marginLeft: 16,
//         marginBottom: 8,
//       },
  
//       thumbnailWrapper: {
//         marginHorizontal: 4,
//         position: 'relative',
//       },
  
//       preview: {
//         width: 70,
//         height: 70,
//         borderRadius: 8,
//         backgroundColor: colors.background,
//       },
  
//       removeButton: {
//         position: 'absolute',
//         top: -6,
//         right: -6,
//         backgroundColor: 'rgba(0,0,0,0.8)',
//         borderRadius: 12,
//         padding: 2,
//       },
  
//       previewNumber: {
//         position: 'absolute',
//         top: 4,
//         left: 4,
//         backgroundColor: 'rgba(0,0,0,0.7)',
//         paddingHorizontal: 6,
//         paddingVertical: 2,
//         borderRadius: 10,
//       },
  
//       previewNumberText: {
//         color: '#FFFFFF',
//         fontSize: 10,
//         fontWeight: '600',
//       },
  
//       previewContainer: {
//         paddingHorizontal: 12,
//       },
  
//       uploadButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         backgroundColor: colors.primary,
//         paddingVertical: 16,
//         marginHorizontal: 16,
//         borderRadius: 12,
//         marginTop: 8,
//       },
  
//       uploadButtonDisabled: {
//         backgroundColor: colors.disabled,
//       },
  
//       uploadButtonText: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '600',
//         marginLeft: 12,
//       },
  
//       libraryButtonBottom: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'center',
//         backgroundColor: 'rgba(255,255,255,0.2)',
//         paddingVertical: 12,
//         marginHorizontal: 16,
//         borderRadius: 12,
//         marginBottom: 12,
//       },
  
//       libraryButtonBottomText: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '500',
//         marginLeft: 8,
//       },
  
//       cameraInstructions: {
//         color: 'rgba(255,255,255,0.7)',
//         fontSize: 12,
//         textAlign: 'center',
//         marginTop: 8,
//         marginBottom: 4,
//       },
  
//       // Image viewer
  
//       modalContainer: {
//         flex: 1,
//         backgroundColor: '#000000',
//       },
  
//       modalCloseButton: {
//         position: 'absolute',
//         top: Platform.OS === 'ios' ? 50 : 30,
//         right: 24,
//         backgroundColor: 'rgba(0,0,0,0.5)',
//         borderRadius: 20,
//         padding: 8,
//       },
  
//       fullSizeImage: {
//         width: '100%',
//         height: '100%',
//       },
  
//       thumbnailContainer: {
//         marginRight: 12,
//         marginBottom: 0,
//         position: 'relative',
//       },
  
//       deleteButton: {
//         position: 'absolute',
//         top: 5,
//         right: 5,
//         backgroundColor: 'rgba(0,0,0,0.7)',
//         padding: 6,
//         borderRadius: 12,
//         shadowColor: '#000000',
//         shadowOffset: { width: 0, height: 1 },
//         shadowOpacity: 0.3,
//         shadowRadius: 2,
//         elevation: 2,
//       },
  
//       warningBadge: {
//         position: 'absolute',
//         top: 8,
//         left: 8,
//         backgroundColor: colors.error,
//         padding: 4,
//         borderRadius: 10,
//       },
  
//       photoNumber: {
//         position: 'absolute',
//         top: 8,
//         left: 8,
//         backgroundColor: 'rgba(0,0,0,0.7)',
//         paddingHorizontal: 6,
//         paddingVertical: 2,
//         borderRadius: 10,
//       },
  
//       photoNumberText: {
//         color: '#FFFFFF',
//         fontSize: 10,
//         fontWeight: '600',
//       },
  
//       emptyPhotos: {
//         width: 140,
//         minHeight: 120,
//         justifyContent: 'center',
//         alignItems: 'center',
//         backgroundColor: colors.background,
//         borderRadius: 12,
//         borderWidth: 1,
//         borderColor: colors.border,
//         borderStyle: 'dashed',
//         padding: 10,
//       },
  
//       emptyPhotosText: {
//         fontSize: 12,
//         color: colors.secondaryText,
//         marginTop: 4,
//       },
  
//       emptyPhotosSubtext: {
//         fontSize: 11,
//         color: colors.mutedText,
//         marginTop: 4,
//         textAlign: 'center',
//       },
  
//       analysisPanel: {
//         position: 'absolute',
//         bottom: 0,
//         left: 0,
//         right: 0,
//         backgroundColor: 'rgba(0,0,0,0.92)',
//         borderTopLeftRadius: 20,
//         borderTopRightRadius: 20,
//         padding: 20,
//         paddingBottom: 40,
//       },
  
//       dragHandle: {
//         width: 40,
//         height: 4,
//         backgroundColor: 'rgba(255,255,255,0.4)',
//         borderRadius: 2,
//         alignSelf: 'center',
//         marginBottom: 16,
//       },
  
//       analysisContent: {
//         maxHeight: 400,
//       },
  
//       analysisTitle: {
//         color: '#FFFFFF',
//         fontSize: 18,
//         fontWeight: '700',
//         textAlign: 'center',
//         marginBottom: 20,
//         letterSpacing: 0.5,
//       },
  
//       analysisSectionTitle: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         fontWeight: '600',
//         marginBottom: 12,
//       },
  
//       scoreSection: {
//         marginBottom: 20,
//       },
  
//       scoreRow: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'center',
//       },
  
//       scoreText: {
//         flex: 1,
//       },
  
//       scorePercentage: {
//         color: '#FFFFFF',
//         fontSize: 32,
//         fontWeight: '700',
//         marginBottom: 4,
//       },
  
//       scoreLabel: {
//         color: '#FFFFFF',
//         fontSize: 16,
//         fontWeight: '600',
//         opacity: 0.9,
//       },
  
//       issuesList: {
//         backgroundColor: 'rgba(255,255,255,0.05)',
//         borderRadius: 12,
//         padding: 8,
//       },
  
//       issueItem: {
//         flexDirection: 'row',
//         justifyContent: 'space-between',
//         alignItems: 'center',
//         paddingVertical: 10,
//         borderBottomWidth: 1,
//         borderBottomColor: 'rgba(255,255,255,0.1)',
//       },
  
//       issueName: {
//         color: '#FFFFFF',
//         fontSize: 14,
//         flex: 2,
//         opacity: 0.9,
//       },
  
//       issueScore: {
//         fontSize: 14,
//         fontWeight: '600',
//         flex: 1,
//         textAlign: 'right',
//       },
  
//       // Empty state
  
//       noRoomsContainer: {
//         alignItems: 'center',
//         padding: 40,
//         marginTop: 20,
//       },
  
//       noRoomsText: {
//         fontSize: 16,
//         color: colors.mutedText,
//         marginTop: 12,
//       },
  
//       // Overall progress
  
//       minimalProgressRow: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         justifyContent: 'space-between',
//         marginTop: 16,
//       },
  
//       minimalProgressLeft: {
//         flex: 1,
//         marginRight: 12,
//       },
  
//       minimalProgressTitle: {
//         fontSize: 14,
//         fontWeight: '600',
//         color: colors.text,
//         marginBottom: 6,
//       },
  
//       minimalProgressBar: {
//         height: 4,
//         backgroundColor: colors.border,
//         borderRadius: 2,
//         overflow: 'hidden',
//       },
  
//       minimalProgressFill: {
//         height: '100%',
//         borderRadius: 2,
//       },
  
//       minimalProgressRight: {
//         alignItems: 'flex-end',
//       },
  
//       minimalProgressPercentage: {
//         fontSize: 18,
//         fontWeight: '700',
//         color: colors.primary,
//         marginBottom: 2,
//       },
  
//       minimalProgressText: {
//         fontSize: 12,
//         color: colors.secondaryText,
//       },
  
//       // Finish cleaning
  
//       finishButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: colors.buttonBackground,
//         margin: 16,
//         padding: 18,
//         borderRadius: 12,
//         shadowColor: colors.shadow,
//         shadowOffset: { width: 0, height: 2 },
//         shadowOpacity: 0.1,
//         shadowRadius: 4,
//         elevation: 3,
//       },
  
//       disabledFinishButton: {
//         backgroundColor: colors.disabled,
//         opacity: 0.8,
//       },
  
//       finishButtonTexts: {
//         flex: 1,
//         marginLeft: 12,
//       },
  
//       finishButtonMain: {
//         color: colors.buttonText,
//         fontSize: 16,
//         fontWeight: '600',
//       },
  
//       finishButtonSub: {
//         color: colors.buttonText,
//         opacity: 0.8,
//         fontSize: 12,
//         marginTop: 2,
//       },
//       loadingText: {
//         marginTop: 12,
//         fontSize: 14,
//         fontWeight: '500',
//         color: colors.secondaryText,
//       },
  
//       workspaceContainer: {
//         position: 'absolute',
//         top: 0,
//         left: 0,
//         right: 0,
//         bottom: 0,
//         backgroundColor: colors.background,
//         zIndex: 10,
//       },
//     });
//   };
  
//   export default AfterPhoto;