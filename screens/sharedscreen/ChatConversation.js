import React, {
  useEffect,
  useState,
  useCallback,
  useContext,
  useRef,
  useLayoutEffect,
} from 'react';

import {
  View,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
  Image,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  TextInput,
  FlatList,
  AppState,
  Linking
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';
import {
  Ionicons,
  MaterialIcons,
} from '@expo/vector-icons';

import moment from 'moment';
import * as ImagePicker from 'expo-image-picker';
import {
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import ImageViewing from 'react-native-image-viewing';

import { AuthContext } from '../../context/AuthContext';
import { useWebSocket } from '../../context/WebsocketContext';

import {
  getMessages,
  markConversationRead,
  getConversations,
  uploadChatImage,
} from '../../services/connection/chatApi';



import { LanguageContext } from '../../context/LanguageContext';
import { useTheme } from '../../theme';

export default function ChatConversation({
  navigation,
  route,
}) {
  const { currentUser, currentUserId, userType } =
    useContext(AuthContext);

  const { language } =
    useContext(LanguageContext);

  const {
    sendMessage,
    addMessageHandler,
    removeMessageHandler,
    isConnected,
    sendRawMessage,
  } = useWebSocket();

  const { theme, isDark } = useTheme();

  const styles = createStyles(theme);

  // ---------------------------------------------------------------------------
  // CONVERSATION
  // ---------------------------------------------------------------------------

  const [conversation, setConversation] = useState(() => {
    const conv = route.params?.conversation;

    if (conv && !conv.schedule) {
      conv.schedule = {};
    }

    return conv || null;
  });

  const [loadingConversation, setLoadingConversation] =
    useState(
      !conversation &&
        !!route.params?.conversationId
    );

  // ---------------------------------------------------------------------------
  // CHAT STATE
  // ---------------------------------------------------------------------------

  const [messages, setMessages] = useState([]);
  const [flatData, setFlatData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [showEmojiPicker, setShowEmojiPicker] =
    useState(false);

  const [text, setText] = useState('');

  const [imageViewerVisible, setImageViewerVisible] =
    useState(false);

  const [currentImageIndex, setCurrentImageIndex] =
    useState(0);

  const [imagesForViewing, setImagesForViewing] =
    useState([]);

  const [inputHeight, setInputHeight] =
    useState(44);

  // ---------------------------------------------------------------------------
  // CAMERA
  // ---------------------------------------------------------------------------

  const [showCamera, setShowCamera] =
    useState(false);

  const [cameraType, setCameraType] =
    useState('back');

  const [isCameraReady, setIsCameraReady] =
    useState(false);

  const [permission, requestPermission] =
    useCameraPermissions();

  const [isSimulator, setIsSimulator] =
    useState(false);

  const [currentHeader, setCurrentHeader] =
    useState('');

  // ---------------------------------------------------------------------------
  // TYPING
  // ---------------------------------------------------------------------------

  const [isOtherUserTyping, setIsOtherUserTyping] =
    useState(false);

  const [isAiThinking, setIsAiThinking] = useState(false);


  const typingTimeoutRef =
    useRef(null);

  const lastTypingSentRef =
    useRef(0);

  const TYPING_DEBOUNCE_MS = 1000;

  // ---------------------------------------------------------------------------
  // REFS
  // ---------------------------------------------------------------------------

  const flatListRef = useRef(null);
  const textInputRef = useRef(null);
  const cameraRef = useRef(null);

  const fetchInProgressRef = useRef(false);
  const oldestIdRef = useRef(null);

  const isNearBottomRef = useRef(true);
  const loadingOlderRef = useRef(false);

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 50,
  }).current;

  const recentMessageIds =
    useRef(new Set());

  const initialLoadRef =
    useRef(false);

  // ---------------------------------------------------------------------------
  // PAGINATION
  // ---------------------------------------------------------------------------

  const [hasMore, setHasMore] =
    useState(true);

  const [loadingMore, setLoadingMore] =
    useState(false);

  // ---------------------------------------------------------------------------
  // GET CONVERSATION
  // ---------------------------------------------------------------------------

  const getConversationById = async (
    conversationId,
    userId,
    lang
  ) => {
    const allConvs =
      await getConversations(userId, lang);

    const found = allConvs.find(
      (c) => c.id === conversationId
    );

    if (!found) {
      throw new Error(
        'Conversation not found'
      );
    }

    if (!found.schedule) {
      found.schedule = {};
    }

    return found;
  };

  // ---------------------------------------------------------------------------
  // FETCH CONVERSATION FROM ID
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const fetchConversation = async () => {
      if (!route.params?.conversationId) {
        return;
      }

      try {
        const data =
          await getConversationById(
            route.params.conversationId,
            currentUserId,
            language
          );

        setConversation(data);
      } catch (error) {
        console.error(
          'Failed to fetch conversation:',
          error
        );

        Alert.alert(
          'Error',
          'Could not load conversation'
        );

        navigation.goBack();
      } finally {
        setLoadingConversation(false);
      }
    };

    if (
      !conversation &&
      route.params?.conversationId
    ) {
      fetchConversation();
    }
  }, [
    route.params?.conversationId,
    currentUserId,
    language,
  ]);

  // ---------------------------------------------------------------------------
  // NAVIGATION HEADER
  // ---------------------------------------------------------------------------

  // useLayoutEffect(() => {
  //   navigation.setOptions({
  //     headerTitle: 'Chat',
  //     headerStyle: {
  //       backgroundColor: theme.hero.background,
  //     },
  //     headerTintColor: theme.hero.foreground,
  //   });
  // }, [
  //   navigation,
  //   theme,
  // ]);

  // ---------------------------------------------------------------------------
// CUSTOM CHAT HEADER
// ---------------------------------------------------------------------------

// const getRecipientName = () => {
//   const recipient = conversation?.otherUser;

//   if (!recipient) return 'User';

//   const firstname = recipient.firstname || '';
//   const lastname = recipient.lastname || '';

//   const fullName = `${firstname} ${lastname}`.trim();

//   return (
//     fullName ||
//     recipient.name ||
//     'User'
//   );
// };

// const getRecipientInitials = () => {
//   const recipient = conversation?.otherUser;

//   if (!recipient) return 'U';

//   const firstname = recipient.firstname || '';
//   const lastname = recipient.lastname || '';

//   if (firstname || lastname) {
//     return (
//       `${firstname.charAt(0)}${lastname.charAt(0)}`
//         .toUpperCase() || 'U'
//     );
//   }

//   const name = recipient.name || 'User';

//   return name
//     .trim()
//     .split(/\s+/)
//     .slice(0, 2)
//     .map(part => part.charAt(0))
//     .join('')
//     .toUpperCase();
// };


const getRecipientName = () => {
  const recipient = conversation?.otherUser;

  if (!recipient) return 'User';

  if (recipient.id === 'freshsweeper_ai_agent') {
    return userType === 'cleaner'
      ? 'Freshsweeper Quality Coach'
      : 'Freshsweeper AI Concierge';
  }

  const firstname = recipient.firstname || '';
  const lastname = recipient.lastname || '';

  const fullName = `${firstname} ${lastname}`.trim();

  return (
    fullName ||
    recipient.name ||
    'User'
  );
};

const getRecipientInitials = () => {
  const recipient = conversation?.otherUser;

  if (!recipient) return 'U';

  if (recipient.id === 'freshsweeper_ai_agent') {
    return 'AI';
  }

  const firstname = recipient.firstname || '';
  const lastname = recipient.lastname || '';

  if (firstname || lastname) {
    return (
      `${firstname.charAt(0)}${lastname.charAt(0)}`
        .toUpperCase() || 'U'
    );
  }

  const name = recipient.name || 'User';

  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();
};



const getScheduleHeaderDetails = () => {
  const schedule = conversation?.schedule?.schedule;

  if (!schedule) {
    return {
      date: '',
      time: '',
      property: '',
      address: '',
    };
  }

  const cleaningDate = schedule.cleaning_date;
  const startTime = schedule.cleaning_time;
  const endTime = schedule.cleaning_end_time;

  // FORMAT CLEANING DATE
  const date = cleaningDate
    ? moment(cleaningDate, 'YYYY-MM-DD', true).isValid()
      ? moment(cleaningDate, 'YYYY-MM-DD').format('ddd, MMM D')
      : cleaningDate
    : '';

  // FORMAT CLEANING TIME
  const formatTime = (time) => {
    if (!time) return '';

    const parsed = moment(time, ['HH:mm:ss', 'HH:mm'], true);

    return parsed.isValid()
      ? parsed.format('h:mm A')
      : time;
  };

  const formattedStart = formatTime(startTime);
  const formattedEnd = formatTime(endTime);

  return {
    date,
    time:
      formattedStart && formattedEnd
        ? `${formattedStart} - ${formattedEnd}`
        : formattedStart || formattedEnd,
    property: schedule.apartment_name || '',
    address: schedule.address || '',
  };
};


useLayoutEffect(() => {
  const recipient = conversation?.otherUser;

  if (!recipient) {
    navigation.setOptions({
      headerTitle: 'Chat',
    });

    return;
  }

  const scheduleDetails = getScheduleHeaderDetails();


  navigation.setOptions({

    headerTitleAlign: 'left',
    headerTitleContainerStyle: {
      flex: 1,
      width: '100%',
    },
    headerTitleStyle: {
      flex: 1,
    },
    headerBackTitleVisible: false,

    headerTitle: () => {
      const avatar = recipient.avatar;

      return (
        <View style={styles.headerTitleContainer}>

          {/* RECIPIENT AVATAR */}
          {avatar ? (
            <Image
              source={{ uri: avatar }}
              style={styles.headerAvatar}
            />
          ) : (
            <View style={styles.headerInitialsAvatar}>
              <Text style={styles.headerInitialsText}>
                {getRecipientInitials()}
              </Text>
            </View>
          )}

          {/* HEADER INFORMATION */}
          <View style={styles.headerTitleTextContainer}>

            {/* RECIPIENT NAME */}
            <Text
              style={styles.headerName}
              numberOfLines={1}
            >
              {getRecipientName()}
            </Text>

            {/* CLEANING DATE AND TIME */}
            {/* <View style={styles.headerScheduleRow}>
              {!!scheduleDetails.date && (
                <Text
                  style={styles.headerScheduleText}
                  numberOfLines={1}
                >
                  {scheduleDetails.date}
                </Text>
              )}

              {!!scheduleDetails.time && (
                <>
                  {!!scheduleDetails.date && (
                    <Text style={styles.headerSeparator}>
                      ·
                    </Text>
                  )}

                  <Text
                    style={styles.headerScheduleText}
                    numberOfLines={1}
                  >
                    {scheduleDetails.time}
                  </Text>
                </>
              )}
            </View> */}

          {recipient.id === 'freshsweeper_ai_agent' ? (
            <Text
              style={styles.headerScheduleText}
              numberOfLines={1}
            >
              AI Cleaning & Inspection Assistant ✨
            </Text>
          ) : (
            <>
              {/* CLEANING DATE AND TIME */}
              <View style={styles.headerScheduleRow}>
                {!!scheduleDetails.date && (
                  <Text
                    style={styles.headerScheduleText}
                    numberOfLines={1}
                  >
                    {scheduleDetails.date}
                  </Text>
                )}

                {!!scheduleDetails.time && (
                  <>
                    {!!scheduleDetails.date && (
                      <Text style={styles.headerSeparator}>
                        ·
                      </Text>
                    )}

                    <Text
                      style={styles.headerScheduleText}
                      numberOfLines={1}
                    >
                      {scheduleDetails.time}
                    </Text>
                  </>
                )}
              </View>

              {/* APARTMENT AND ADDRESS */}
              <View style={styles.headerPropertyRow}>
                <Ionicons
                  name="location-outline"
                  size={12}
                  color={theme.hero.foreground}
                />

                <Text
                  style={styles.headerProperty}
                  numberOfLines={1}
                >
                  {scheduleDetails.property}
                  {scheduleDetails.address
                    ? ` · ${scheduleDetails.address}`
                    : ''}
                </Text>
              </View>
            </>
          )}


            

          </View>
        </View>
      );
    },

    headerStyle: {
      backgroundColor: theme.hero.background,
    },

    headerTintColor: theme.hero.foreground,
  });
}, [
  conversation,
  navigation,
  theme,
  styles,
]);

  

  // ---------------------------------------------------------------------------
  // TYPING EVENTS
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!conversation) {
      return;
    }

    const handleTypingEvent = (data) => {
      if (
        data.type === 'typing_start' &&
        data.sender_id ===
          conversation.otherUser?.id
      ) {
        setIsOtherUserTyping(true);

        if (typingTimeoutRef.current) {
          clearTimeout(
            typingTimeoutRef.current
          );
        }

        typingTimeoutRef.current =
          setTimeout(() => {
            setIsOtherUserTyping(false);
          }, 3000);
      }

      if (
        data.type === 'typing_stop' &&
        data.sender_id ===
          conversation.otherUser?.id
      ) {
        setIsOtherUserTyping(false);

        if (typingTimeoutRef.current) {
          clearTimeout(
            typingTimeoutRef.current
          );
        }
      }
    };

    addMessageHandler(handleTypingEvent);

    return () =>
      removeMessageHandler(
        handleTypingEvent
      );
  }, [
    conversation,
    addMessageHandler,
    removeMessageHandler,
  ]);

  // ---------------------------------------------------------------------------
  // INITIAL MESSAGE LOAD
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!conversation) {
      return;
    }

    if (!initialLoadRef.current) {
      initialLoadRef.current = true;

      markConversationRead(
        conversation.id,
        currentUserId
      ).catch(console.error);

      fetchMessages();
    }
  }, [conversation]);

  // ---------------------------------------------------------------------------
  // KEYBOARD
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const show = Keyboard.addListener(
      'keyboardWillShow',
      () => {}
    );

    const hide = Keyboard.addListener(
      'keyboardWillHide',
      () => {}
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // ---------------------------------------------------------------------------
  // CAMERA / SIMULATOR
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (Platform.OS === 'ios') {
      const checkSimulator = async () => {
        try {
          if (permission?.granted) {
            setIsSimulator(false);
          }
        } catch (error) {
          setIsSimulator(true);
        }
      };

      checkSimulator();
    }
  }, [permission]);

  // ---------------------------------------------------------------------------
  // APP STATE
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const subscription =
      AppState.addEventListener(
        'change',
        (nextAppState) => {
          if (nextAppState === 'active') {
            console.log(
              'App came to foreground'
            );
          }
        }
      );

    return () => subscription.remove();
  }, []);

  // ---------------------------------------------------------------------------
  // CLEANUP
  // ---------------------------------------------------------------------------

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(
          typingTimeoutRef.current
        );
      }

      if (
        isConnected &&
        conversation?.otherUser?.id
      ) {
        sendRawMessage?.({
          type: 'typing_stop',
          recipient_id:
            conversation.otherUser.id,
          conversation_id:
            conversation.id,
        });
      }
    };
  }, [
    isConnected,
    conversation,
    sendRawMessage,
  ]);

  // ---------------------------------------------------------------------------
  // DATE
  // ---------------------------------------------------------------------------

  const getDisplayDate = (date) => {
    const msgDate = moment(date);

    const today =
      moment().startOf('day');

    const yesterday =
      moment()
        .subtract(1, 'days')
        .startOf('day');

    if (msgDate.isSame(today, 'day')) {
      return 'Today';
    }

    if (
      msgDate.isSame(
        yesterday,
        'day'
      )
    ) {
      return 'Yesterday';
    }

    if (
      msgDate.isSame(
        moment(),
        'week'
      )
    ) {
      return msgDate.format('dddd');
    }

    return msgDate.format(
      'MMMM D, YYYY'
    );
  };


  const normalizeMessageImages = (msg) => {
    if (!msg) return [];
    if (Array.isArray(msg.images)) {
      return msg.images.filter((u) => typeof u === 'string' && u);
    }
    if (typeof msg.image === 'string' && msg.image) {
      return [msg.image];
    }
    return [];
  };

  // ---------------------------------------------------------------------------
  // FLATTEN MESSAGES
  // ---------------------------------------------------------------------------

  const flattenWithHeaders = (msgs) => {
    if (!msgs.length) {
      return [];
    }

    const sorted = [...msgs].sort(
      (a, b) =>
        a.createdAt - b.createdAt
    );

    const grouped = {};

    sorted.forEach((msg) => {
      const displayDate =
        getDisplayDate(
          msg.createdAt
        );

      if (!grouped[displayDate]) {
        grouped[displayDate] = [];
      }

      grouped[displayDate].push(msg);
    });

    const flat = [];

    Object.keys(grouped).forEach(
      (title) => {
        flat.push({
          type: 'header',
          title,
        });

        flat.push(
          ...grouped[title].map(
            (msg) => ({
              type: 'message',
              ...msg,
            })
          )
        );
      }
    );

    return flat;
  };

  // ---------------------------------------------------------------------------
  // FETCH MESSAGES
  // ---------------------------------------------------------------------------

  const fetchMessages = async (
    loadMore = false
  ) => {
    if (!conversation) {
      return;
    }

    if (fetchInProgressRef.current) {
      return;
    }

    if (
      loadMore &&
      (!hasMore || loadingMore)
    ) {
      return;
    }

    if (loadMore) {
      loadingOlderRef.current = true;
    }

    fetchInProgressRef.current = true;

    loadMore
      ? setLoadingMore(true)
      : setLoading(true);

    try {
      const params = {
        limit: 20,
      };

      if (
        loadMore &&
        oldestIdRef.current
      ) {
        params.last_id =
          oldestIdRef.current;
      }

      const data =
        await getMessages(
          conversation.id,
          currentUserId,
          params
        );

      if (
        !data ||
        !Array.isArray(data)
      ) {
        if (loadMore) {
          setHasMore(false);
        }

        return;
      }

      const transformed =
        data.map((msg) => ({
          id: msg.id,
          createdAt: new Date(msg.createdAt),
          text: msg.text,
          images: normalizeMessageImages(msg),
          roomGalleries: msg.room_galleries || msg.roomGalleries || [],
          sender: msg.senderId,
          isMe: msg.senderId === currentUserId,
          translations: msg.translations || {},
          user: {
            _id: msg.senderId,
            name:
              msg.senderId === currentUserId
                ? currentUser?.name
                : conversation.otherUser?.name,
            avatar:
              msg.senderId === currentUserId
                ? currentUser?.avatar
                : conversation.otherUser?.avatar,
          },
        }));

      // const transformed =
      //   data.map((msg) => ({
      //     id: msg.id,

      //     createdAt:
      //       new Date(msg.createdAt),

      //     text: msg.text,

      //     // image: msg.image,
      //     images: normalizeMessageImages(msg),

      //     sender: msg.senderId,

      //     isMe:
      //       msg.senderId ===
      //       currentUserId,

      //     translations:
      //       msg.translations || {},

      //     user: {
      //       _id: msg.senderId,

      //       name:
      //         msg.senderId ===
      //         currentUserId
      //           ? currentUser?.name
      //           : conversation.otherUser
      //               ?.name,

      //       avatar:
      //         msg.senderId ===
      //         currentUserId
      //           ? currentUser?.avatar
      //           : conversation.otherUser
      //               ?.avatar,
      //     },
      //   }));

      transformed.sort(
        (a, b) =>
          a.createdAt - b.createdAt
      );

      if (loadMore) {
        const existingIds =
          new Set(
            messages.map(
              (m) => m.id
            )
          );

        const newMessages =
          transformed.filter(
            (m) =>
              !existingIds.has(
                m.id
              )
          );

        if (
          newMessages.length === 0
        ) {
          setHasMore(false);
        } else {
          const newList = [
            ...newMessages,
            ...messages,
          ];

          setMessages(newList);

          setFlatData(
            flattenWithHeaders(
              newList
            )
          );

          oldestIdRef.current =
            newMessages[0]?.id;

          if (
            newMessages.length < 20
          ) {
            setHasMore(false);
          }
        }
      } else {
        setMessages(transformed);

        setFlatData(
          flattenWithHeaders(
            transformed
          )
        );

        if (
          transformed.length > 0
        ) {
          oldestIdRef.current =
            transformed[0].id;
        }

        setHasMore(
          transformed.length === 20
        );
      }
    } catch (err) {
      console.error(
        'Error fetching messages:',
        err
      );

      Alert.alert(
        'Error',
        'Could not load messages'
      );
    } finally {
      if (loadMore) {
        setLoadingMore(false);

        setTimeout(() => {
          loadingOlderRef.current =
            false;
        }, 500);
      } else {
        setLoading(false);
      }

      fetchInProgressRef.current =
        false;
    }
  };

  // ---------------------------------------------------------------------------
  // MARK READ
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (conversation) {
      markConversationRead(
        conversation.id,
        currentUserId
      ).catch(console.error);

      fetchMessages();
    }
  }, [conversation]);

  // ---------------------------------------------------------------------------
  // TRANSLATION UPDATE
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const handleTranslationUpdate =
      (data) => {
        if (
          data.type !==
          'translation_update'
        ) {
          return;
        }

        setMessages((prev) => {
          const updated =
            prev.map((msg) =>
              msg.id ===
              data.message_id
                ? {
                    ...msg,
                    translations:
                      data.translations,
                  }
                : msg
            );

          setFlatData(
            flattenWithHeaders(
              updated
            )
          );

          return updated;
        });
      };

    addMessageHandler(
      handleTranslationUpdate
    );

    return () =>
      removeMessageHandler(
        handleTranslationUpdate
      );
  }, [
    addMessageHandler,
    removeMessageHandler,
  ]);

  // ---------------------------------------------------------------------------
  // INCOMING WEBSOCKET MESSAGE
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!conversation) {
      return;
    }

    const handleIncoming = (data) => {
      if (
        data.type ===
        'translation_update'
      ) {
        return;
      }

      if (
        data.type ===
          'typing_start' ||
        data.type ===
          'typing_stop'
      ) {
        return;
      }

      if (data.type === 'error') {
        Alert.alert(
          'Error',
          data.message
        );

        return;
      }

      const messageConversationId =
        data.conversation_id ||
        data.conversationId;

      if (
        messageConversationId !==
        conversation.id
      ) {
        return;
      }

      const messageId =
        data._id || data.id;

      if (
        messageId &&
        recentMessageIds.current.has(
          messageId
        )
      ) {
        return;
      }

      if (messageId) {
        recentMessageIds.current.add(
          messageId
        );

        setTimeout(() => {
          recentMessageIds.current.delete(
            messageId
          );
        }, 2000);
      }

      // if (
      //   !data.text &&
      //   !data.image
      // ) 

      const incomingImages = Array.isArray(data.images)
        ? data.images.filter((u) => typeof u === 'string' && u)
        : typeof data.image === 'string' && data.image
          ? [data.image]
          : [];

      if (!data.text && incomingImages.length === 0) {
        return;
      }
      

      let newTimestamp = data.createdAt
        ? new Date(data.createdAt)
        : new Date();

      if (
        messages.length > 0 &&
        newTimestamp <=
          messages[
            messages.length - 1
          ]?.createdAt
      ) {
        newTimestamp =
          new Date(
            messages[
              messages.length - 1
            ].createdAt.getTime() + 1
          );
      }

      const senderId =
        data.sender_id ||
        data.senderId;

      const isMe =
        senderId === currentUserId;

      if (!isMe) {
        setIsAiThinking(false);
      }

      const newMsg = {
        id:
          messageId ||
          Date.now().toString(),

        createdAt: newTimestamp,

        text: data.text || '',

        images: incomingImages,
        roomGalleries: data.room_galleries || [],

        sender: senderId,

        isMe,

        translations:
          data.translations || {},

        user: {
          _id: senderId,

          name: isMe
            ? currentUser?.name
            : conversation.otherUser
                ?.name,

          avatar: isMe
            ? currentUser?.avatar
            : conversation.otherUser
                ?.avatar,
        },
      };

      setMessages((prev) => {
        if (
          prev.some(
            (msg) =>
              msg.id ===
              newMsg.id
          )
        ) {
          return prev;
        }

        const newList = [
          ...prev,
          newMsg,
        ];

        setFlatData(
          flattenWithHeaders(
            newList
          )
        );

        setTimeout(() => {
          if (
            flatListRef.current &&
            isNearBottomRef.current
          ) {
            flatListRef.current.scrollToEnd(
              {
                animated: true,
              }
            );
          }
        }, 100);

        return newList;
      });
    };

    addMessageHandler(
      handleIncoming
    );

    return () =>
      removeMessageHandler(
        handleIncoming
      );
  }, [
    conversation,
    currentUserId,
    currentUser,
    addMessageHandler,
    removeMessageHandler,
    messages.length,
  ]);

  // ---------------------------------------------------------------------------
  // AUTO SCROLL
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (
      !loading &&
      flatData.length > 0 &&
      flatListRef.current &&
      !loadingMore &&
      !loadingOlderRef.current &&
      isNearBottomRef.current
    ) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd(
          {
            animated: true,
          }
        );
      }, 200);
    }
  }, [
    flatData,
    loading,
    loadingMore,
  ]);

  // ---------------------------------------------------------------------------
  // SCROLL
  // ---------------------------------------------------------------------------

  const onScroll = (e) => {
    const {
      contentOffset,
      layoutMeasurement,
      contentSize,
    } = e.nativeEvent;

    isNearBottomRef.current =
      contentSize.height -
        (contentOffset.y +
          layoutMeasurement.height) <
      100;
  };

  // ---------------------------------------------------------------------------
  // VIEWABILITY
  // ---------------------------------------------------------------------------

  const onViewableItemsChanged =
    useCallback(
      ({ viewableItems }) => {
        if (
          !viewableItems ||
          viewableItems.length === 0
        ) {
          return;
        }

        const topItem =
          viewableItems[0];

        if (!topItem.item) {
          return;
        }

        if (
          topItem.item.type ===
          'header'
        ) {
          setCurrentHeader(
            topItem.item.title
          );
        } else {
          const index =
            topItem.index;

          for (
            let i = index;
            i >= 0;
            i--
          ) {
            if (
              flatData[i] &&
              flatData[i].type ===
                'header'
            ) {
              setCurrentHeader(
                flatData[i].title
              );
              break;
            }
          }
        }
      },
      [flatData]
    );

  // ---------------------------------------------------------------------------
  // TYPING
  // ---------------------------------------------------------------------------

  const handleTextChange = (
    newText
  ) => {
    setText(newText);

    if (!isConnected || !conversation) {
      return;
    }

    const now = Date.now();
    const isTyping =
      newText.length > 0;

    if (isTyping) {
      if (
        now -
          lastTypingSentRef.current >
        TYPING_DEBOUNCE_MS
      ) {
        lastTypingSentRef.current =
          now;

        sendRawMessage?.({
          type: 'typing_start',

          recipient_id:
            conversation.otherUser.id,

          conversation_id:
            conversation.id,

          sender_name:
            currentUser?.name ||
            'Someone',
        });
      }

      if (typingTimeoutRef.current) {
        clearTimeout(
          typingTimeoutRef.current
        );
      }

      typingTimeoutRef.current =
        setTimeout(() => {
          sendRawMessage?.({
            type: 'typing_stop',

            recipient_id:
              conversation
                .otherUser.id,

            conversation_id:
              conversation.id,
          });

          lastTypingSentRef.current =
            0;
        }, 2000);
    } else {
      if (
        lastTypingSentRef.current >
        0
      ) {
        sendRawMessage?.({
          type: 'typing_stop',

          recipient_id:
            conversation
              .otherUser.id,

          conversation_id:
            conversation.id,
        });

        lastTypingSentRef.current =
          0;
      }

      if (typingTimeoutRef.current) {
        clearTimeout(
          typingTimeoutRef.current
        );
      }
    }
  };

  // ---------------------------------------------------------------------------
  // CONTACT INFORMATION PROTECTION
  // ---------------------------------------------------------------------------

  const containsContactInfo = (
    value
  ) => {
    const patterns = [
      /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,

      /(\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/,

      /@[A-Za-z0-9_]+/,

      /\b\d{1,5}\s\w+\s(street|st|avenue|ave|road|rd|lane|ln|drive|dr|court|ct|boulevard|blvd)\b/i,
    ];

    return patterns.some(
      (pattern) =>
        pattern.test(value)
    );
  };

  // ---------------------------------------------------------------------------
  // SEND MESSAGE
  // ---------------------------------------------------------------------------

  const isAiConciergeChat =
  conversation?.otherUser?.id === 'freshsweeper_ai_agent';

  const quickPrompts =
    userType === 'cleaner'
      ? [
          'How did my room photos score today?',
          'What do I need to fix to pass inspection?',
          'Re-check my latest uploaded photos',
          'What jobs do I have scheduled next?',
        ]
      : [
          'How are my cleanings going today?',
          'Did any rooms fail AI inspection?',
          'Show me photos of flagged issues',
          'Message my cleaner to fix flagged spots',
          'Draft an AirCover damage claim report',
        ];

  const handleQuickPromptPress = (promptText) => {
    if (!isConnected) {
      Alert.alert('Error', 'Not connected to chat server');
      return;
    }

    // sendMessage(
    //   conversation.otherUser.id,
    //   promptText,
    //   conversation.id,
    //   null
    // );

    const sent = sendMessage(
      conversation.otherUser.id,
      promptText,
      conversation.id,
      null
    );
    if (sent) {
      setIsAiThinking(true);
    }
  
  };

  const handleSend = () => {
    const trimmed =
      text.trim();

    if (!trimmed) {
      return;
    }

    // if (
    //   containsContactInfo(trimmed)
    // ) {
    //   Alert.alert(
    //     'Warning',
    //     'Contact information is not allowed.'
    //   );

    //   return;
    // }

    if (!isConnected) {
      Alert.alert(
        'Error',
        'Not connected to chat server'
      );

      return;
    }


    const isAiChat =
      conversation?.otherUser?.id === 'freshsweeper_ai_agent';

    if (
      !isAiChat &&
      containsContactInfo(trimmed)
    ) {
      Alert.alert(
        'Warning',
        'Contact information is not allowed.'
      );

      return;
    }


    const sent = sendMessage(
      conversation.otherUser.id,
      trimmed,
      conversation.id,
      null
    );

    if (sent) {
      if (isAiChat) {
        setIsAiThinking(true);
      }
      setText('');

      if (
        lastTypingSentRef.current >
        0
      ) {
        sendRawMessage?.({
          type: 'typing_stop',
          recipient_id:
            conversation
              .otherUser.id,
          conversation_id:
            conversation.id,
        });

        lastTypingSentRef.current =
          0;
      }

      if (typingTimeoutRef.current) {
        clearTimeout(
          typingTimeoutRef.current
        );
      }
    }
  };

  // ---------------------------------------------------------------------------
  // IMAGE UPLOAD
  // ---------------------------------------------------------------------------

  const uploadImageAsync = async (
    uri
  ) => {
    try {
      if (
        typeof uploadChatImage !==
        'function'
      ) {
        throw new Error(
          'uploadChatImage is not configured in chatApi.'
        );
      }

      return await uploadChatImage(
        uri,
        conversation.id
      );
    } catch (error) {
      console.error(
        'Error uploading chat image:',
        error
      );

      throw error;
    }
  };

  // const uploadAndSendImage =
  //   async (uri) => {
  //     setUploading(true);

  //     try {
  //       const imageUrl =
  //         await uploadImageAsync(
  //           uri
  //         );

  //       sendMessage(
  //         conversation.otherUser.id,
  //         '',
  //         conversation.id,
  //         imageUrl
  //       );
  //     } catch (error) {
  //       console.error(
  //         'Failed to upload image:',
  //         error
  //       );

  //       Alert.alert(
  //         'Error',
  //         'Failed to upload image'
  //       );
  //     } finally {
  //       setUploading(false);
  //     }
  //   };


  const uploadAndSendImages = async (uris) => {
    const validUris = (uris || []).filter(Boolean);
    if (validUris.length === 0) return;
  
    setUploading(true);
  
    try {
      // Upload all images (parallel — compressed chat images are small)
      const imageUrls = (
        await Promise.all(
          validUris.map((uri) => uploadImageAsync(uri))
        )
      ).filter(Boolean);
  
      if (imageUrls.length === 0) {
        throw new Error('No images were uploaded.');
      }
  
      // Send as one message with `images: [...]`.
      // sendRawMessage is already exposed by the WebSocket context and
      // accepts arbitrary fields — we use it directly so we don't have to
      // change the shape of the `sendMessage` helper.
      if (!isConnected) {
        throw new Error('Not connected to chat server.');
      }
  
      sendRawMessage?.({
        type: 'message',
        to: conversation.otherUser.id,
        text: '',
        conversation_id: conversation.id,
        images: imageUrls,
      });
    } catch (error) {
      console.error('Failed to upload images:', error);
      Alert.alert('Error', 'Failed to upload images');
    } finally {
      setUploading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // IMAGE PICKER
  // ---------------------------------------------------------------------------

  // const pickImage = async () => {
  //   const result =
  //     await ImagePicker.launchImageLibraryAsync(
  //       {
  //         mediaTypes:
  //           ImagePicker.MediaTypeOptions.Images,

  //         allowsMultipleSelection: true,

  //         quality: 0.8,
  //       }
  //     );

  //   if (
  //     !result.canceled &&
  //     result.assets
  //   ) {
  //     for (
  //       const asset of result.assets
  //     ) {
  //       await uploadAndSendImage(
  //         asset.uri
  //       );
  //     }
  //   }
  // };


  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 10,   // cap per message
      quality: 0.8,
    });
  
    if (!result.canceled && result.assets) {
      const uris = result.assets.map((a) => a.uri).filter(Boolean);
      if (uris.length > 0) {
        await uploadAndSendImages(uris);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // CAMERA
  // ---------------------------------------------------------------------------

  const openCamera = () =>
    setShowCamera(true);

  const closeCamera = () =>
    setShowCamera(false);

  const toggleCameraType = () =>
    setCameraType((prev) =>
      prev === 'back'
        ? 'front'
        : 'back'
    );

  const onCameraReady = () =>
    setIsCameraReady(true);

  const takePhoto = async () => {
    if (
      isSimulator ||
      !permission?.granted
    ) {
      await pickImageFromLibrary();
      return;
    }

    if (
      cameraRef.current &&
      isCameraReady
    ) {
      try {
        const photo =
          await cameraRef.current.takePictureAsync(
            {
              quality: 0.8,
              skipProcessing: true,
            }
          );

        if (photo.uri) {
          closeCamera();

          await uploadAndSendImages([photo.uri]);
        }
      } catch (error) {
        console.error(
          'Failed to take photo:',
          error
        );

        Alert.alert(
          'Error',
          'Failed to take photo'
        );
      }
    } else {
      await pickImageFromLibrary();
    }
  };

  // const pickImageFromLibrary =
  //   async () => {
  //     const result =
  //       await ImagePicker.launchImageLibraryAsync(
  //         {
  //           mediaTypes:
  //             ImagePicker
  //               .MediaTypeOptions.Images,

  //           quality: 0.8,
  //         }
  //       );

  //     if (
  //       !result.canceled &&
  //       result.assets
  //     ) {
  //       await uploadAndSendImage(
  //         result.assets[0].uri
  //       );
  //     }
  //   };


  const pickImageFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });
  
    if (!result.canceled && result.assets) {
      const uris = result.assets.map((a) => a.uri).filter(Boolean);
      if (uris.length > 0) {
        closeCamera();
        await uploadAndSendImages(uris);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // EMOJI
  // ---------------------------------------------------------------------------

  const toggleEmojiPicker = () => {
    setShowEmojiPicker(
      !showEmojiPicker
    );

    if (!showEmojiPicker) {
      Keyboard.dismiss();
    }
  };

  // ---------------------------------------------------------------------------
  // IMAGE VIEWER
  // ---------------------------------------------------------------------------

  // const openImageViewer = (
  //   imageUrl,
  //   allImages = []
  // ) => {
  //   const images =
  //     allImages.length
  //       ? allImages
  //       : [{ uri: imageUrl }];

  //   const initialIndex =
  //     allImages.findIndex(
  //       (img) =>
  //         img.uri === imageUrl
  //     );

  //   setImagesForViewing(images);

  //   setCurrentImageIndex(
  //     initialIndex >= 0
  //       ? initialIndex
  //       : 0
  //   );

  //   setImageViewerVisible(true);
  // };

  // const closeImageViewer = () =>
  //   setImageViewerVisible(false);

  // const getAllImages = () =>
  //   messages
  //     .filter((m) => m.image)
  //     .map((m) => ({
  //       uri: m.image,
  //     }));

  const openImageViewer = (imageUrl, allImages = []) => {
    const images = allImages.length ? allImages : [{ uri: imageUrl }];
    const initialIndex = allImages.findIndex((img) => img.uri === imageUrl);
    setImagesForViewing(images);
    setCurrentImageIndex(initialIndex >= 0 ? initialIndex : 0);
    setImageViewerVisible(true);
  };
  
  const closeImageViewer = () => setImageViewerVisible(false);
  
  // Flatten every message's images into a single array of { uri }
  // so the viewer supports swiping across the whole conversation.
  const getAllImages = () => {
    const flat = [];
    messages.forEach((m) => {
      const urls = normalizeMessageImages(m);
      urls.forEach((uri) => flat.push({ uri }));
    });
    return flat;
  };

  // ---------------------------------------------------------------------------
  // AVATAR GROUPING
  // ---------------------------------------------------------------------------

  const shouldShowAvatar = (
    current,
    prevMessage,
    nextMessage
  ) => {
    if (current.isMe) {
      return false;
    }

    if (
      !prevMessage ||
      prevMessage.isMe
    ) {
      return true;
    }

    if (
      moment(current.createdAt).diff(
        moment(prevMessage.createdAt),
        'minutes'
      ) > 5
    ) {
      return true;
    }

    if (
      !nextMessage ||
      nextMessage.isMe
    ) {
      return true;
    }

    return false;
  };

  // ---------------------------------------------------------------------------
  // MESSAGE ITEM
  // ---------------------------------------------------------------------------

  

// const renderFormattedMessageText = (rawText, isMe) => {
//   if (!rawText) return null;

//   // Clean up markdown headers (###) and horizontal rules (---) for mobile bubbles
//   const cleanedText = rawText
//     .replace(/^###\s*/gm, '')
//     .replace(/^---$/gm, '');

//   // Matches [Label](url), raw https://... URLs, OR **bold text**
//   const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)|\*\*([^*]+)\*\*/g;
//   const parts = [];
//   let lastIndex = 0;
//   let match;

//   while ((match = tokenRegex.exec(cleanedText)) !== null) {
//     if (match.index > lastIndex) {
//       parts.push({
//         type: 'text',
//         content: cleanedText.slice(lastIndex, match.index),
//       });
//     }

//     if (match[1] && match[2]) {
//       parts.push({ type: 'link', label: match[1], url: match[2] });
//     } else if (match[3]) {
//       parts.push({ type: 'link', label: match[3], url: match[3] });
//     } else if (match[4]) {
//       parts.push({ type: 'bold', content: match[4] });
//     }

//     lastIndex = tokenRegex.lastIndex;
//   }

//   if (lastIndex < cleanedText.length) {
//     parts.push({
//       type: 'text',
//       content: cleanedText.slice(lastIndex),
//     });
//   }

//   const handleLinkPress = (url) => {
//     if (
//       url.includes('googleapis.com') ||
//       url.includes('digitaloceanspaces.com') ||
//       /\.(jpeg|jpg|png|webp)(\?|$)/i.test(url)
//     ) {
//       openImageViewer(url, [{ uri: url }]);
//     } else {
//       Linking.openURL(url).catch((err) =>
//         console.error('Failed to open URL:', err)
//       );
//     }
//   };

//   return (
//     <Text
//       style={[
//         styles.messageText,
//         isMe ? styles.myMessageText : styles.otherMessageText,
//       ]}
//     >
//       {parts.map((part, idx) => {
//         if (part.type === 'link') {
//           return (
//             <Text
//               key={`link-${idx}`}
//               onPress={() => handleLinkPress(part.url)}
//               style={{
//                 color: isMe ? '#FFFFFF' : theme.brand.primary,
//                 textDecorationLine: 'underline',
//                 fontWeight: '700',
//               }}
//             >
//               {part.label}
//             </Text>
//           );
//         }
//         if (part.type === 'bold') {
//           return (
//             <Text key={`bold-${idx}`} style={{ fontWeight: '700' }}>
//               {part.content}
//             </Text>
//           );
//         }
//         return <Text key={`txt-${idx}`}>{part.content}</Text>;
//       })}
//     </Text>
//   );
// };

// const renderFormattedMessageText = (rawText, isMe) => {
//   if (!rawText) return null;

//   // Clean up markdown headers (###) and horizontal rules (---) for mobile bubbles
//   const cleanedText = rawText
//     .replace(/^###\s*/gm, '')
//     .replace(/^---$/gm, '');

//   // Matches [Label](url), raw https://... URLs, OR **bold text**
//   const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)|\*\*([^*]+)\*\*/g;
//   const parts = [];
//   const allMessageImages = [];
//   let lastIndex = 0;
//   let match;

//   const isImageUrl = (url) =>
//     url.includes('googleapis.com') ||
//     url.includes('digitaloceanspaces.com') ||
//     /\.(jpeg|jpg|png|webp)(\?|$)/i.test(url);

//   while ((match = tokenRegex.exec(cleanedText)) !== null) {
//     if (match.index > lastIndex) {
//       parts.push({
//         type: 'text',
//         content: cleanedText.slice(lastIndex, match.index),
//       });
//     }

//     if (match[1] && match[2]) {
//       parts.push({ type: 'link', label: match[1], url: match[2] });
//       if (isImageUrl(match[2])) {
//         allMessageImages.push({ uri: match[2] });
//       }
//     } else if (match[3]) {
//       parts.push({ type: 'link', label: match[3], url: match[3] });
//       if (isImageUrl(match[3])) {
//         allMessageImages.push({ uri: match[3] });
//       }
//     } else if (match[4]) {
//       parts.push({ type: 'bold', content: match[4] });
//     }

//     lastIndex = tokenRegex.lastIndex;
//   }

//   if (lastIndex < cleanedText.length) {
//     parts.push({
//       type: 'text',
//       content: cleanedText.slice(lastIndex),
//     });
//   }

//   const handleLinkPress = (url) => {
//     if (isImageUrl(url)) {
//       // Opens the full-screen viewer with ALL photos from the report so the host can swipe through them!
//       openImageViewer(url, allMessageImages.length > 0 ? allMessageImages : [{ uri: url }]);
//     } else {
//       Linking.openURL(url).catch((err) =>
//         console.error('Failed to open URL:', err)
//       );
//     }
//   };

//   return (
//     <Text
//       style={[
//         styles.messageText,
//         isMe ? styles.myMessageText : styles.otherMessageText,
//       ]}
//     >
//       {parts.map((part, idx) => {
//         if (part.type === 'link') {
//           return (
//             <Text
//               key={`link-${idx}`}
//               onPress={() => handleLinkPress(part.url)}
//               style={{
//                 color: isMe ? '#FFFFFF' : theme.brand.primary,
//                 textDecorationLine: 'underline',
//                 fontWeight: '700',
//               }}
//             >
//               {part.label}
//             </Text>
//           );
//         }
//         if (part.type === 'bold') {
//           return (
//             <Text key={`bold-${idx}`} style={{ fontWeight: '700' }}>
//               {part.content}
//             </Text>
//           );
//         }
//         return <Text key={`txt-${idx}`}>{part.content}</Text>;
//       })}
//     </Text>
//   );
// };

// const renderFormattedMessageText = (rawText, isMe) => {
//   if (!rawText) return null;

//   // Normalize markdown headers, horizontal rules, and leading bullet asterisks into clean mobile text
//   const normalizedText = String(rawText)
//     .replace(/\r\n/g, '\n')
//     .replace(/^---+\s*$/gm, '────────────────────')
//     .replace(/^###\s+(.+)$/gm, '**$1**')
//     .replace(/^\s*[\*\-]\s+/gm, '  • ');

//   // Matches [Label](url), raw https://... URLs, OR **bold text**
//   const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s]+)|\*\*([^*]+)\*\*/g;
//   const parts = [];
//   const allMessageImages = [];
//   let lastIndex = 0;
//   let match;

//   const isImageUrl = (url) =>
//     url.includes('googleapis.com') ||
//     url.includes('digitaloceanspaces.com') ||
//     /\.(jpeg|jpg|png|webp)(\?|$)/i.test(url);

//   while ((match = tokenRegex.exec(normalizedText)) !== null) {
//     if (match.index > lastIndex) {
//       parts.push({
//         type: 'text',
//         content: normalizedText.slice(lastIndex, match.index),
//       });
//     }

//     if (match[1] && match[2]) {
//       const isImg = isImageUrl(match[2]);
//       parts.push({
//         type: 'link',
//         label: isImg ? `📷 ${match[1]}` : match[1],
//         url: match[2],
//       });
//       if (isImg) {
//         allMessageImages.push({ uri: match[2] });
//       }
//     } else if (match[3]) {
//       const isImg = isImageUrl(match[3]);
//       parts.push({
//         type: 'link',
//         label: isImg ? '📷 View Photo' : match[3],
//         url: match[3],
//       });
//       if (isImg) {
//         allMessageImages.push({ uri: match[3] });
//       }
//     } else if (match[4]) {
//       parts.push({ type: 'bold', content: match[4] });
//     }

//     lastIndex = tokenRegex.lastIndex;
//   }

//   if (lastIndex < normalizedText.length) {
//     parts.push({
//       type: 'text',
//       content: normalizedText.slice(lastIndex),
//     });
//   }

//   const handleLinkPress = (url) => {
//     if (isImageUrl(url)) {
//       openImageViewer(
//         url,
//         allMessageImages.length > 0 ? allMessageImages : [{ uri: url }]
//       );
//     } else {
//       Linking.openURL(url).catch((err) =>
//         console.error('Failed to open URL:', err)
//       );
//     }
//   };

//   return (
//     <Text
//       style={[
//         styles.messageText,
//         isMe ? styles.myMessageText : styles.otherMessageText,
//         { lineHeight: 22 },
//       ]}
//     >
//       {parts.map((part, idx) => {
//         if (part.type === 'link') {
//           return (
//             <Text
//               key={`link-${idx}`}
//               onPress={() => handleLinkPress(part.url)}
//               style={{
//                 color: isMe ? '#FFFFFF' : theme.brand.primary,
//                 textDecorationLine: 'underline',
//                 fontWeight: '700',
//               }}
//             >
//               {part.label}
//             </Text>
//           );
//         }
//         if (part.type === 'bold') {
//           return (
//             <Text
//               key={`bold-${idx}`}
//               style={{
//                 fontWeight: '800',
//                 color: isMe ? '#FFFFFF' : theme.text.primary,
//               }}
//             >
//               {part.content}
//             </Text>
//           );
//         }
//         return <Text key={`txt-${idx}`}>{part.content}</Text>;
//       })}
//     </Text>
//   );
// };


const renderFormattedMessageText = (rawText, isMe) => {
  if (!rawText) return null;

  // For user's own blue bubbles, keep simple clean text
  if (isMe) {
    return (
      <Text style={[styles.messageText, styles.myMessageText]}>
        {String(rawText)}
      </Text>
    );
  }

  // Helper to render inline **bold** segments cleanly
  const renderBoldInline = (textStr, keyPrefix) => {
    const parts = String(textStr).split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <Text
            key={`${keyPrefix}-b-${i}`}
            style={{ fontWeight: '800', color: theme.text.primary }}
          >
            {part.slice(2, -2)}
          </Text>
        );
      }
      return <Text key={`${keyPrefix}-t-${i}`}>{part}</Text>;
    });
  };

  // Parse lines into structured blocks (headers, bullets, dividers, paragraphs)
  // const lines = String(rawText).replace(/\r\n/g, '\n').split('\n');
  const lines = String(rawText)
  .replace(/\r\n/g, '\n')
  .replace(/\b([A-Za-z]+)_(\d+)\b/g, '$1 $2')
  .split('\n');


  return (
    <View>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();

        // Skip blank lines or raw '---' dividers (handled via spacing/borders)
        if (!line || /^---+$/.test(line) || /^\*\*\*+$/.test(line)) {
          return <View key={`sp-${idx}`} style={{ height: 6 }} />;
        }

        // 1. Section / Room Header (e.g., "### 🏠 Meadows Louge" or "### **Bathroom 1**")
        if (line.startsWith('###') || (/^\*\*[^*]+\*\*$/.test(line) && line.length < 60)) {
          const cleanTitle = line
            .replace(/^#+\s*/, '')
            .replace(/\*\*/g, '')
            .trim();

          // Extract optional score like "(9.5/10)" or "(7.5 / 10)" to render as a pill badge
          const scoreMatch = cleanTitle.match(/\((\d+(?:\.\d+)?\s*\/\s*10)\)/);
          const titleWithoutScore = scoreMatch
            ? cleanTitle.replace(scoreMatch[0], '').trim()
            : cleanTitle;

          const isFailHeader = /fail|action needed|flagged/i.test(cleanTitle);
          const isPassHeader = /pass|verified/i.test(cleanTitle);

          return (
            <View
              key={`hdr-${idx}`}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: idx === 0 ? 0 : 12,
                marginBottom: 6,
                paddingTop: idx === 0 ? 0 : 10,
                borderTopWidth: idx === 0 ? 0 : 1,
                borderTopColor: theme.divider,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 15.5,
                  fontWeight: '800',
                  color: theme.text.primary,
                  letterSpacing: -0.2,
                }}
              >
                {titleWithoutScore}
              </Text>

              {scoreMatch && (
                <View
                  style={{
                    marginLeft: 8,
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 8,
                    backgroundColor: isFailHeader
                      ? theme.status.error + '20'
                      : isPassHeader
                        ? theme.status.success + '20'
                        : theme.brand.primaryLight,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '800',
                      color: isFailHeader
                        ? theme.status.error
                        : isPassHeader
                          ? theme.status.success
                          : theme.brand.primary,
                    }}
                  >
                    {scoreMatch[1].replace(/\s+/g, '')}
                  </Text>
                </View>
              )}
            </View>
          );
        }

        // 2. Bullet Point Line (e.g., "* **Status:** Passed" or "- Hair near drain")
        if (/^[\*\-•]\s+/.test(line)) {
          const bulletText = line.replace(/^[\*\-•]\s+/, '').trim();
          const isPassed = /\b(passed|verified|complete)\b/i.test(bulletText);
          const isFailed = /\b(failed|flagged|issue|hair|streak|clutter|unmade|missing)\b/i.test(bulletText);

          const dotColor = isFailed
            ? theme.status.error
            : isPassed
              ? theme.status.success
              : theme.brand.primary;

          return (
            <View
              key={`bul-${idx}`}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                marginVertical: 3,
                paddingLeft: 4,
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: dotColor,
                  marginTop: 7,
                  marginRight: 9,
                }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 14,
                  lineHeight: 20,
                  color: theme.text.primary,
                }}
              >
                {renderBoldInline(bulletText, `b-${idx}`)}
              </Text>
            </View>
          );
        }

        // 3. Standard Intro / Summary Paragraph
        return (
          <Text
            key={`p-${idx}`}
            style={{
              fontSize: 14,
              lineHeight: 20,
              color: theme.text.secondary,
              marginBottom: 4,
            }}
          >
            {renderBoldInline(line, `p-${idx}`)}
          </Text>
        );
      })}
    </View>
  );
};



  



  const renderItem = ({
    item,
  }) => {
    if (
      !item ||
      item.type === 'header'
    ) {
      return null;
    }

    const msg = item;

    const showAvatar =
      shouldShowAvatar(
        msg,
        null,
        null
      );

    let displayText = msg.text;

    let isTranslated = false;

    if (
      !msg.isMe &&
      msg.translations &&
      msg.translations[language]
    ) {
      displayText =
        msg.translations[
          language
        ];

      isTranslated = true;
    }

    const timeString =
      moment(
        msg.createdAt
      ).format('h:mm A');

    return (
      <View
        style={[
          styles.messageRow,
          msg.isMe
            ? styles.messageRowRight
            : styles.messageRowLeft,
        ]}
      >
        {!msg.isMe &&
          (showAvatar ? (
            <Image
              source={{
                uri:
                  conversation
                    .otherUser?.avatar ||
                  'https://via.placeholder.com/40',
              }}
              style={styles.avatar}
            />
          ) : (
            <View
              style={
                styles.avatarSpacer
              }
            />
          ))}

        <View
          style={[
            styles.messageContainer,

            msg.isMe
              ? styles.myMessageContainer
              : styles.otherMessageContainer,

            !showAvatar &&
              styles.messageWithoutAvatar,
          ]}
        >
          {/* {msg.image ? (
            <TouchableOpacity
              onPress={() =>
                openImageViewer(
                  msg.image,
                  getAllImages()
                )
              }
              activeOpacity={0.7}
            >
              <Image
                source={{
                  uri: msg.image,
                }}
                style={
                  styles.messageImage
                }
                resizeMode="cover"
              />

              <View
                style={
                  styles.imageOverlay
                }
              >
                <Ionicons
                  name="expand"
                  size={16}
                  color={
                    theme.text.inverse
                  }
                />
              </View>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.messageBubble,

                msg.isMe
                  ? styles.myMessageBubble
                  : styles.otherMessageBubble,
              ]}
            >
              <Text
                style={[
                  styles.messageText,

                  msg.isMe
                    ? styles.myMessageText
                    : styles.otherMessageText,
                ]}
              >
                {displayText}
              </Text>

              {isTranslated && (
                <Text
                  style={
                    styles.translatedHint
                  }
                >
                  📝 Translated from{' '}
                  {msg.text}
                </Text>
              )}
            </View>
          )} */}


          {(() => {
            const images = normalizeMessageImages(msg);

            if (images.length === 1) {
              return (
                <TouchableOpacity
                  onPress={() => openImageViewer(images[0], getAllImages())}
                  activeOpacity={0.7}
                >
                  <Image
                    source={{ uri: images[0] }}
                    style={styles.messageImage}
                    resizeMode="cover"
                  />
                  <View style={styles.imageOverlay}>
                    <Ionicons name="expand" size={16} color={theme.text.inverse} />
                  </View>
                </TouchableOpacity>
              );
            }

            if (images.length > 1) {
              return (
                <View style={styles.messageImageGrid}>
                  {images.slice(0, 4).map((url, idx) => (
                    <TouchableOpacity
                      key={`${msg.id}-img-${idx}`}
                      style={styles.messageImageGridItem}
                      onPress={() => openImageViewer(url, getAllImages())}
                      activeOpacity={0.85}
                    >
                      <Image
                        source={{ uri: url }}
                        style={styles.messageImageGridImage}
                        resizeMode="cover"
                      />
                      {idx === 3 && images.length > 4 && (
                        <View style={styles.imageMoreOverlay}>
                          <Text style={styles.imageMoreText}>
                            +{images.length - 4}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              );
            }

            return (
              <View
                style={[
                  styles.messageBubble,
                  msg.isMe ? styles.myMessageBubble : styles.otherMessageBubble,
                ]}
              >
                {/* <Text
                  style={[
                    styles.messageText,
                    msg.isMe ? styles.myMessageText : styles.otherMessageText,
                  ]}
                >
                  {displayText}
                </Text> */}
                {renderFormattedMessageText(displayText, msg.isMe)}


                {isTranslated && (
                  <Text style={styles.translatedHint}>
                    📝 Translated from {msg.text}
                  </Text>
                )}

                
              </View>
              
            );
          })()}
          {/* 👇 PASTE YOUR roomGalleries BLOCK RIGHT HERE (above styles.messageFooter) */}
          {Array.isArray(msg.roomGalleries) && msg.roomGalleries.length > 0 && (
            <View style={{ marginTop: 8, width: '100%' }}>
              {msg.roomGalleries.map((gallery, gIdx) => (
                <View
                  key={`${msg.id}-gal-${gIdx}`}
                  style={{
                    backgroundColor: theme.surface.elevated,
                    borderRadius: 14,
                    padding: 10,
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: theme.status.error + '40',
                  }}
                >
                  {/* Room Name + Failed Score Badge */}
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: theme.text.primary,
                      }}
                    >
                      ⚠️ {gallery.room_name}
                    </Text>
                    <View
                      style={{
                        backgroundColor: theme.status.error + '20',
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: theme.status.error,
                        }}
                      >
                        {gallery.score}/10 • Failed
                      </Text>
                    </View>
                  </View>

                  {/* Horizontal Swipeable Thumbnails */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {gallery.photos.map((photoUrl, pIdx) => (
                      <TouchableOpacity
                        key={`${msg.id}-gal-${gIdx}-p-${pIdx}`}
                        activeOpacity={0.85}
                        onPress={() =>
                          openImageViewer(
                            photoUrl,
                            gallery.photos.map((uri) => ({ uri }))
                          )
                        }
                        style={{
                          width: 72,
                          height: 72,
                          borderRadius: 10,
                          overflow: 'hidden',
                          borderWidth: 1,
                          borderColor: theme.border.default,
                        }}
                      >
                        <Image
                          source={{ uri: photoUrl }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                        <View
                          style={{
                            position: 'absolute',
                            bottom: 4,
                            right: 4,
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            borderRadius: 4,
                          }}
                        >
                          <Text
                            style={{
                              color: '#FFFFFF',
                              fontSize: 9,
                              fontWeight: '700',
                            }}
                          >
                            {pIdx + 1}/{gallery.photos.length}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ))}
            </View>
          )}
          <View
            style={[
              styles.messageFooter,

              msg.isMe
                ? styles.myMessageFooter
                : styles.otherMessageFooter,
            ]}
          >
            <Text
              style={[
                styles.messageTime,

                msg.isMe
                  ? styles.myMessageTime
                  : styles.otherMessageTime,
              ]}
            >
              {timeString}
            </Text>

            {msg.isMe && (
              <MaterialIcons
                name="done-all"
                size={14}
                color={
                  theme.status.success
                }
                style={
                  styles.deliveryIcon
                }
              />
            )}
          </View>
        </View>

        {msg.isMe &&
          (showAvatar ? (
            <Image
              source={{
                uri:
                  currentUser?.avatar ||
                  'https://via.placeholder.com/40',
              }}
              style={[
                styles.avatar,
                styles.myAvatar,
              ]}
            />
          ) : (
            <View
              style={
                styles.avatarSpacer
              }
            />
          ))}
      </View>
    );

    
  };

  // ---------------------------------------------------------------------------
  // MEDIA OPTIONS
  // ---------------------------------------------------------------------------

  const renderMessageOptions =
    () => {
      Alert.alert(
        'Send Media',
        'Choose an option',
        [
          {
            text: 'Choose from Library',
            onPress: pickImage,
          },
          {
            text: 'Take Photo',
            onPress: openCamera,
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );
    };

  // ---------------------------------------------------------------------------
  // CAMERA MODAL
  // ---------------------------------------------------------------------------

  const renderCameraModal =
    () => {
      if (isSimulator) {
        return (
          <View
            style={
              styles.cameraContainer
            }
          >
            <View
              style={
                styles.cameraHeader
              }
            >
              <TouchableOpacity
                style={
                  styles.cameraCloseButton
                }
                onPress={closeCamera}
              >
                <Ionicons
                  name="close"
                  size={30}
                  color={
                    theme.text.inverse
                  }
                />
              </TouchableOpacity>
            </View>

            <View
              style={
                styles.simulatorContainer
              }
            >
              <Ionicons
                name="camera-off"
                size={64}
                color={
                  theme.text.inverse
                }
              />

              <Text
                style={
                  styles.simulatorText
                }
              >
                Camera not available
                in simulator
              </Text>

              <TouchableOpacity
                style={
                  styles.libraryButton
                }
                onPress={
                  pickImageFromLibrary
                }
              >
                <Ionicons
                  name="images"
                  size={24}
                  color={
                    theme.text.inverse
                  }
                />

                <Text
                  style={
                    styles.libraryButtonText
                  }
                >
                  Pick from Library
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }

      if (!permission) {
        return (
          <View
            style={
              styles.cameraContainer
            }
          >
            <View
              style={
                styles.permissionContainer
              }
            >
              <ActivityIndicator
                size="large"
                color={
                  theme.text.inverse
                }
              />

              <Text
                style={
                  styles.permissionText
                }
              >
                Requesting camera
                permission...
              </Text>
            </View>
          </View>
        );
      }

      if (!permission.granted) {
        return (
          <View
            style={
              styles.cameraContainer
            }
          >
            <View
              style={
                styles.cameraHeader
              }
            >
              <TouchableOpacity
                style={
                  styles.cameraCloseButton
                }
                onPress={closeCamera}
              >
                <Ionicons
                  name="close"
                  size={30}
                  color={
                    theme.text.inverse
                  }
                />
              </TouchableOpacity>
            </View>

            <View
              style={
                styles.permissionContainer
              }
            >
              <Ionicons
                name="camera-off"
                size={48}
                color={
                  theme.text.inverse
                }
              />

              <Text
                style={
                  styles.permissionText
                }
              >
                No access to camera
              </Text>

              <TouchableOpacity
                style={
                  styles.permissionButton
                }
                onPress={() =>
                  requestPermission()
                }
              >
                <Text
                  style={
                    styles.permissionButtonText
                  }
                >
                  Grant Permission
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }

      return (
        <View
          style={
            styles.cameraContainer
          }
        >
          <CameraView
            style={styles.camera}
            facing={cameraType}
            ref={cameraRef}
            onCameraReady={
              onCameraReady
            }
          >
            <View
              style={
                styles.cameraHeader
              }
            >
              <TouchableOpacity
                style={
                  styles.cameraCloseButton
                }
                onPress={closeCamera}
              >
                <Ionicons
                  name="close"
                  size={30}
                  color={
                    theme.text.inverse
                  }
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={
                  styles.flipButton
                }
                onPress={
                  toggleCameraType
                }
              >
                <Ionicons
                  name="camera-reverse"
                  size={24}
                  color={
                    theme.text.inverse
                  }
                />
              </TouchableOpacity>
            </View>

            <View
              style={
                styles.cameraControls
              }
            >
              <TouchableOpacity
                style={
                  styles.captureButton
                }
                onPress={takePhoto}
              >
                <View
                  style={
                    styles.captureButtonOuter
                  }
                >
                  <View
                    style={
                      styles.captureButtonInner
                    }
                  />
                </View>
              </TouchableOpacity>
            </View>
          </CameraView>
        </View>
      );
    };

  // ---------------------------------------------------------------------------
  // LOADING STATES
  // ---------------------------------------------------------------------------

  if (loadingConversation) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />

        <Text
          style={
            styles.loadingText
          }
        >
          Loading conversation...
        </Text>
      </View>
    );
  }

  if (!conversation) {
    return (
      <View style={styles.centered}>
        <Text
          style={styles.errorText}
        >
          Conversation not found
        </Text>

        <TouchableOpacity
          onPress={() =>
            navigation.goBack()
          }
        >
          <Text
            style={
              styles.backButtonText
            }
          >
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />

        <Text
          style={
            styles.loadingText
          }
        >
          Loading messages...
        </Text>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // MAIN UI
  // ---------------------------------------------------------------------------

  return (
    <>
      <StatusBar
        barStyle={
          isDark
            ? 'light-content'
            : 'dark-content'
        }
        backgroundColor={
          theme.background.default
        }
      />

      <SafeAreaView
        style={styles.safeArea}
      >
        <KeyboardAvoidingView
          style={styles.container}
          behavior={
            Platform.OS === 'ios'
              ? 'padding'
              : undefined
          }
          keyboardVerticalOffset={
            Platform.OS === 'ios'
              ? 90
              : 0
          }
        >
          {/* Floating date */}
          {currentHeader !== '' &&
            flatData.length > 0 && (
              <View
                style={
                  styles.floatingHeader
                }
              >
                <View
                  style={
                    styles.dateChip
                  }
                >
                  <Text
                    style={
                      styles.dateChipText
                    }
                  >
                    {currentHeader}
                  </Text>
                </View>
              </View>
            )}

          {/* Messages */}
          <FlatList
            ref={flatListRef}
            data={flatData}
            renderItem={renderItem}
            keyExtractor={(
              item,
              index
            ) => {
              if (!item) {
                return `empty-${index}`;
              }

              if (
                item.type ===
                'header'
              ) {
                return `header-${item.title}-${index}`;
              }

              return `msg-${item.id}-${
                item.createdAt?.getTime() ||
                index
              }`;
            }}
            contentContainerStyle={
              styles.messagesList
            }
            showsVerticalScrollIndicator={
              false
            }
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            onViewableItemsChanged={
              onViewableItemsChanged
            }
            viewabilityConfig={
              viewabilityConfig
            }
            ListHeaderComponent={
              loadingMore ? (
                <View
                  style={
                    styles.loadingMoreContainer
                  }
                >
                  <ActivityIndicator
                    size="small"
                    color={
                      theme.brand.primary
                    }
                  />

                  <Text
                    style={
                      styles.loadingMoreText
                    }
                  >
                    Loading older
                    messages...
                  </Text>
                </View>
              ) : hasMore ? (
                <TouchableOpacity
                  onPress={() =>
                    fetchMessages(true)
                  }
                  style={
                    styles.loadMoreButton
                  }
                  disabled={
                    loadingMore
                  }
                >
                  <Text
                    style={
                      styles.loadMoreText
                    }
                  >
                    Load Older Messages
                  </Text>
                </TouchableOpacity>
              ) : null
            }
            ListFooterComponent={
              isAiThinking && isAiConciergeChat ? (
                <View
                  style={[
                    styles.messageRow,
                    styles.messageRowLeft,
                    { marginTop: 6, marginBottom: 14 },
                  ]}
                >
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 16,
                      backgroundColor: theme.brand.primary,
                      justifyContent: 'center',
                      alignItems: 'center',
                      marginHorizontal: 8,
                    }}
                  >
                    <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                  </View>

                  <View
                    style={[
                      styles.messageBubble,
                      styles.otherMessageBubble,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 12,
                        paddingHorizontal: 16,
                      },
                    ]}
                  >
                    <ActivityIndicator
                      size="small"
                      color={theme.brand.primary}
                    />
                    <Text
                      style={{
                        marginLeft: 10,
                        fontSize: 13.5,
                        fontWeight: '600',
                        color: theme.text.secondary,
                      }}
                    >
                      {userType === 'cleaner'
                        ? 'Quality Coach is checking your photos...'
                        : 'AI Concierge is checking schedules...'}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={{ height: 10 }} />
              )
            }

          />

          {/* Typing */}
          {isOtherUserTyping && (
            <View
              style={
                styles.typingIndicator
              }
            >
              <Text
                style={
                  styles.typingText
                }
              >
                {conversation.otherUser
                  ?.name ||
                  'User'}{' '}
                is typing...
              </Text>
            </View>
          )}

          {/* Input */}
          {/* Quick Prompt Chips (AI Concierge & Quality Coach) */}
          {isAiConciergeChat && (
            <View
              style={{
                backgroundColor: theme.surface.elevated,
                borderTopWidth: 1,
                borderTopColor: theme.divider,
                paddingVertical: 8,
              }}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 12,
                  gap: 8,
                }}
              >
                {quickPrompts.map((prompt, idx) => (
                  <TouchableOpacity
                    key={`qp-${idx}`}
                    activeOpacity={0.8}
                    onPress={() => handleQuickPromptPress(prompt)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: theme.brand.primaryLight,
                      borderWidth: 1,
                      borderColor: theme.brand.primary + '50',
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 18,
                    }}
                  >
                    <Ionicons
                      name="sparkles-outline"
                      size={13}
                      color={theme.brand.primary}
                      style={{ marginRight: 5 }}
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: theme.brand.primary,
                      }}
                    >
                      {prompt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}

          <View
            style={
              styles.inputToolbar
            }
          >
            <TouchableOpacity
              style={
                styles.actionButton
              }
              onPress={
                toggleEmojiPicker
              }
            >
              <Ionicons
                name={
                  showEmojiPicker
                    ? 'close'
                    : 'happy'
                }
                size={26}
                color={
                  showEmojiPicker
                    ? theme.status.error
                    : theme.brand.primary
                }
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={
                styles.actionButton
              }
              onPress={
                renderMessageOptions
              }
            >
              <Ionicons
                name="camera"
                size={26}
                color={
                  theme.brand.primary
                }
              />
            </TouchableOpacity>

            <View
              style={
                styles.inputContainer
              }
            >
              <TextInput
                ref={textInputRef}
                style={[
                  styles.textInput,
                  {
                    height: Math.max(
                      44,
                      Math.min(
                        100,
                        inputHeight
                      )
                    ),
                  },
                ]}
                value={text}
                onChangeText={
                  handleTextChange
                }
                placeholder="Type a message..."
                placeholderTextColor={
                  theme.input.placeholder
                }
                multiline
                maxLength={1000}
                onContentSizeChange={(
                  e
                ) =>
                  setInputHeight(
                    e.nativeEvent
                      .contentSize
                      .height
                  )
                }
              />
            </View>

            <TouchableOpacity
              style={[
                styles.sendButton,
                !text.trim() &&
                  styles.sendButtonDisabled,
              ]}
              onPress={
                handleSend
              }
              disabled={
                !text.trim()
              }
            >
              <Ionicons
                name="send"
                size={24}
                color={
                  text.trim()
                    ? theme.brand.primary
                    : theme.text.disabled
                }
              />
            </TouchableOpacity>
          </View>

          
        </KeyboardAvoidingView>

        {/* Camera */}
        <Modal
          animationType="slide"
          transparent={false}
          visible={showCamera}
          onRequestClose={
            closeCamera
          }
        >
          {renderCameraModal()}
        </Modal>

        {/* Image viewer */}
        <ImageViewing
          images={
            imagesForViewing
          }
          imageIndex={
            currentImageIndex
          }
          visible={
            imageViewerVisible
          }
          onRequestClose={
            closeImageViewer
          }
          backgroundColor="rgba(0,0,0,0.95)"
          swipeToCloseEnabled
          doubleTapToZoomEnabled
          HeaderComponent={({
            imageIndex,
          }) => (
            <View
              style={
                styles.imageViewerHeader
              }
            >
              <Text
                style={
                  styles.imageViewerText
                }
              >
                {imageIndex + 1} /{' '}
                {imagesForViewing.length}
              </Text>

              <TouchableOpacity
                onPress={
                  closeImageViewer
                }
                style={
                  styles.closeButton
                }
              >
                <Ionicons
                  name="close"
                  size={28}
                  color={
                    theme.text.inverse
                  }
                />
              </TouchableOpacity>
            </View>
          )}
        />

        {/* Upload overlay */}
        {uploading && (
          <View
            style={
              styles.uploadingContainer
            }
          >
            <ActivityIndicator
              size="large"
              color={
                theme.brand.primary
              }
            />

            <Text
              style={
                styles.uploadingText
              }
            >
              Uploading image...
            </Text>
          </View>
        )}
      </SafeAreaView>
    </>
  );
}

// =============================================================================
// THEME-AWARE STYLES
// =============================================================================

const createStyles = (theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor:
        theme.background.default,
    },

    container: {
      flex: 1,
      backgroundColor:
        theme.background.default,
      paddingTop: 26,
    },

    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor:
        theme.background.default,
      padding: 24,
    },

    loadingText: {
      marginTop: 10,
      fontSize: 16,
      color: theme.text.secondary,
    },

    errorText: {
      fontSize: 18,
      color: theme.status.error,
      marginBottom: 20,
      fontWeight: '600',
    },

    backButtonText: {
      color: theme.brand.primary,
      fontSize: 16,
      fontWeight: '600',
    },

    // -------------------------------------------------------------------------
    // CUSTOM CHAT HEADER
    // -------------------------------------------------------------------------

    headerTitleContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      width: '100%',
      minWidth: 0,
    },

    
    headerTitleTextContainer: {
      flex: 1,
      marginLeft: 10,
      minWidth: 0,
      justifyContent: 'center',
      paddingVertical: 4,
    },

    headerAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.surface.elevated,
      marginBottom:8
    },

    headerInitialsAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.brand.primary,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 2,
      borderColor: theme.hero.foreground,
    },

    headerInitialsText: {
      fontSize: 15,
      fontWeight: '800',
      color: theme.text.inverse,
      letterSpacing: 0.5,
    },

    headerTitleTextContainer: {
      flex: 1,
      minWidth: 0,
      marginLeft: 10,
      justifyContent: 'center',
    },
    

    headerName: {
      fontWeight: '800',
      fontSize: 15,
      color: theme.hero.foreground,
      marginBottom: 3,
    },

    headerScheduleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'nowrap',
    },

    headerScheduleText: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.hero.foreground,
    },

    headerSeparator: {
      marginHorizontal: 5,
      fontSize: 12,
      color: theme.hero.foreground,
      opacity: 0.7,
    },

    headerPropertyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 3,
      minWidth: 0,paddingBottom: 6,
    },

    headerProperty: {
      flex: 1,
      fontSize: 11,
      fontWeight: '500',
      color: theme.hero.foreground,
      marginLeft: 3,
    },

    // -------------------------------------------------------------------------
    // MESSAGES
    // -------------------------------------------------------------------------

    messagesList: {
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 80,
    },

    floatingHeader: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10,
      alignItems: 'center',
      paddingTop: 12,
      pointerEvents: 'none',
    },

    dateChip: {
      backgroundColor:
        theme.surface.elevated,
      paddingHorizontal: 16,
      paddingVertical: 6,
      borderRadius: 20,

      borderWidth: 1,
      borderColor:
        theme.border.default,

      shadowColor:
        theme.shadow?.color ||
        '#000000',

      shadowOffset: {
        width: 0,
        height: 2,
      },

      shadowOpacity:
        theme.shadow?.opacity ||
        0.15,

      shadowRadius: 4,

      elevation: 5,
    },

    dateChipText: {
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
      letterSpacing: 0.3,
    },

    // -------------------------------------------------------------------------
    // TYPING
    // -------------------------------------------------------------------------

    typingIndicator: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor:
        theme.surface.elevated,

      borderTopWidth: 1,
      borderTopColor:
        theme.divider,

      borderBottomWidth: 1,
      borderBottomColor:
        theme.divider,
    },

    typingText: {
      fontSize: 12,
      color: theme.text.secondary,
      fontStyle: 'italic',
    },

    // -------------------------------------------------------------------------
    // MESSAGE ROW
    // -------------------------------------------------------------------------

    messageRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      marginBottom: 4,
    },

    messageRowLeft: {
      justifyContent: 'flex-start',
    },

    messageRowRight: {
      justifyContent: 'flex-end',
    },

    avatar: {
      width: 32,
      height: 32,
      borderRadius: 16,
      marginHorizontal: 8,
      marginBottom: 4,
      backgroundColor:
        theme.surface.elevated,
    },

    myAvatar: {
      marginLeft: 8,
      marginRight: 0,
    },

    avatarSpacer: {
      width: 32,
      marginHorizontal: 8,
    },

    messageContainer: {
      maxWidth: '87%',
      marginBottom: 4,
    },

    myMessageContainer: {
      alignItems: 'flex-end',
    },

    otherMessageContainer: {
      alignItems: 'flex-start',
    },

    messageWithoutAvatar: {
      marginLeft: 48,
    },

    // -------------------------------------------------------------------------
    // MESSAGE BUBBLES
    // -------------------------------------------------------------------------

    messageBubble: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 20,
      maxWidth: '100%',
    },

    myMessageBubble: {
      backgroundColor:
        theme.brand.primary,
      borderBottomRightRadius: 4,
    },

    otherMessageBubble: {
      backgroundColor:
        theme.surface.elevated,
      borderBottomLeftRadius: 4,

      borderWidth: 1,
      borderColor:
        theme.card.border,

      shadowColor:
        theme.shadow?.color ||
        '#000000',

      shadowOffset: {
        width: 0,
        height: 1,
      },

      shadowOpacity:
        theme.shadow?.opacity ||
        0.05,

      shadowRadius: 2,

      elevation: 2,
    },

    messageText: {
      fontSize: 16,
      lineHeight: 22,
    },

    myMessageText: {
      color: theme.text.inverse,
    },

    otherMessageText: {
      color: theme.text.primary,
    },

    translatedHint: {
      fontSize: 10,
      color: theme.text.muted,
      marginTop: 4,
      fontStyle: 'italic',
    },

    // -------------------------------------------------------------------------
    // MESSAGE FOOTER
    // -------------------------------------------------------------------------

    messageFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 4,
      paddingHorizontal: 8,
    },

    myMessageFooter: {
      justifyContent: 'flex-end',
    },

    otherMessageFooter: {
      justifyContent: 'flex-start',
    },

    messageTime: {
      fontSize: 11,
      color: theme.text.muted,
    },

    myMessageTime: {
      color: theme.text.muted,
    },

    otherMessageTime: {
      color: theme.text.muted,
    },

    deliveryIcon: {
      marginLeft: 2,
    },

    // -------------------------------------------------------------------------
    // IMAGES
    // -------------------------------------------------------------------------

    // imageOverlay: {
    //   position: 'absolute',
    //   top: 8,
    //   right: 8,

    //   backgroundColor:
    //     'rgba(0,0,0,0.5)',

    //   borderRadius: 12,
    //   width: 24,
    //   height: 24,

    //   justifyContent: 'center',
    //   alignItems: 'center',
    // },

    // (existing)
    messageImage: {
      width: 200,
      height: 150,
      borderRadius: 12,
      overflow: 'hidden',
    },

    imageOverlay: {
      position: 'absolute',
      top: 8,
      right: 8,
      backgroundColor: 'rgba(0,0,0,0.5)',
      borderRadius: 12,
      width: 24,
      height: 24,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // (new — multi-image grid)
    messageImageGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      width: 216,             // 2 × 108
      borderRadius: 12,
      overflow: 'hidden',
    },

    messageImageGridItem: {
      width: 108,
      height: 108,
      padding: 1,
      position: 'relative',
    },

    messageImageGridImage: {
      width: '100%',
      height: '100%',
      borderRadius: 8,
    },

    imageMoreOverlay: {
      position: 'absolute',
      top: 1,
      left: 1,
      right: 1,
      bottom: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      borderRadius: 8,
      justifyContent: 'center',
      alignItems: 'center',
    },

    imageMoreText: {
      color: '#FFFFFF',
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.3,
    },

    // -------------------------------------------------------------------------
    // INPUT
    // -------------------------------------------------------------------------

    inputToolbar: {
      flexDirection: 'row',
      alignItems: 'flex-end',

      backgroundColor:
        theme.surface.elevated,

      borderTopWidth: 1,
      borderTopColor:
        theme.divider,

      paddingHorizontal: 12,
      paddingVertical: 10,

      minHeight: 60,
    },

    inputContainer: {
      flex: 1,
      marginHorizontal: 8,
    },

    textInput: {
      backgroundColor:
        theme.input.background,

      borderRadius: 20,

      borderWidth: 1,
      borderColor:
        theme.input.border,

      paddingHorizontal: 16,
      paddingVertical: 10,

      fontSize: 16,
      color: theme.input.text,

      maxHeight: 100,
      minHeight: 40,
    },

    actionButton: {
      width: 44,
      height: 44,
      borderRadius: 22,

      backgroundColor:
        theme.background.sunken,

      justifyContent: 'center',
      alignItems: 'center',

      marginRight: 8,
    },

    sendButton: {
      width: 44,
      height: 44,
      borderRadius: 22,

      backgroundColor:
        theme.background.sunken,

      justifyContent: 'center',
      alignItems: 'center',

      marginLeft: 8,
    },

    sendButtonDisabled: {
      opacity: 0.5,
    },

    // -------------------------------------------------------------------------
    // CAMERA
    // -------------------------------------------------------------------------

    cameraContainer: {
      flex: 1,
      backgroundColor: '#000000',
    },

    camera: {
      flex: 1,
    },

    cameraHeader: {
      position: 'absolute',
      top:
        Platform.OS === 'ios'
          ? 50
          : 30,

      left: 20,
      right: 20,

      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',

      zIndex: 10,
    },

    cameraCloseButton: {
      backgroundColor:
        'rgba(0,0,0,0.45)',

      borderRadius: 20,
      padding: 8,
    },

    flipButton: {
      backgroundColor:
        'rgba(0,0,0,0.45)',

      borderRadius: 20,
      padding: 8,
    },

    cameraControls: {
      position: 'absolute',
      bottom: 40,
      alignSelf: 'center',
    },

    captureButton: {
      alignItems: 'center',
      justifyContent: 'center',
    },

    captureButtonOuter: {
      width: 70,
      height: 70,
      borderRadius: 35,

      backgroundColor:
        'rgba(255,255,255,0.3)',

      justifyContent: 'center',
      alignItems: 'center',

      borderWidth: 3,
      borderColor: '#FFFFFF',
    },

    captureButtonInner: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: '#FFFFFF',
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

    libraryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',

      backgroundColor:
        theme.brand.primary,

      paddingHorizontal: 24,
      paddingVertical: 14,

      borderRadius: 12,
      marginTop: 20,
    },

    libraryButtonText: {
      color: theme.text.inverse,
      fontSize: 16,
      fontWeight: '600',
      marginLeft: 10,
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

      backgroundColor:
        theme.brand.primary,

      paddingHorizontal: 20,
      paddingVertical: 10,

      borderRadius: 8,
    },

    permissionButtonText: {
      color: theme.text.inverse,
      fontSize: 16,
      fontWeight: '600',
    },

    // -------------------------------------------------------------------------
    // UPLOAD
    // -------------------------------------------------------------------------

    uploadingContainer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,

      backgroundColor:
        'rgba(0,0,0,0.7)',

      justifyContent: 'center',
      alignItems: 'center',
    },

    uploadingText: {
      color: '#FFFFFF',
      marginTop: 10,
      fontSize: 16,
    },

    // -------------------------------------------------------------------------
    // IMAGE VIEWER
    // -------------------------------------------------------------------------

    imageViewerHeader: {
      position: 'absolute',
      top: 40,
      left: 0,
      right: 0,

      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',

      paddingHorizontal: 20,
      paddingVertical: 10,

      zIndex: 1,
    },

    imageViewerText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '600',
    },

    closeButton: {
      padding: 5,
    },

    // -------------------------------------------------------------------------
    // PAGINATION
    // -------------------------------------------------------------------------

    loadingMoreContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      paddingVertical: 10,
    },

    loadingMoreText: {
      marginLeft: 8,
      fontSize: 12,
      color: theme.text.secondary,
    },

    loadMoreButton: {
      backgroundColor:
        theme.brand.primary,

      paddingVertical: 10,
      paddingHorizontal: 16,

      borderRadius: 20,

      alignSelf: 'center',
      marginVertical: 10,
    },

    loadMoreText: {
      color: theme.text.inverse,
      fontWeight: '600',
      fontSize: 14,
    },
  });




  