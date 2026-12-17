// import React, {
//   useCallback,
//   useContext,
//   useEffect,
//   useMemo,
//   useRef,
//   useState,
// } from 'react';

// import {
//   View,
//   ScrollView,
//   StyleSheet,
//   TouchableOpacity,
//   ActivityIndicator,
//   RefreshControl,
//   Image,
//   Modal,
//   Animated,
//   Dimensions,
//   Platform,
// } from 'react-native';

// import { MaterialCommunityIcons } from '@expo/vector-icons';

// import {
//   useNavigation,
//   useFocusEffect,
// } from '@react-navigation/native';

// import userService from '../../../services/connection/userService';
// import { AuthContext } from '../../../context/AuthContext';
// import ROUTES from '../../../constants/routes';

// import { formatAmountWithSymbol } from '../../../utils/formatAmountWithSymbol';
// import { minutesToDuration } from '../../../utils/minuteToDuration';
// import { tSafe } from '../../../utils/tSafe';

// import { useTheme } from '../../../theme';
// import { AppText } from '../../../ui';

// const { height: SCREEN_HEIGHT } = Dimensions.get('window');

// const Earnings = () => {
//   const navigation = useNavigation();

//   const {
//     currentUserId,
//     currency,
//     currentUser,
//   } = useContext(AuthContext);

//   const { theme, isDark } = useTheme();

//   const styles = useMemo(
//     () => createStyles(theme, isDark),
//     [theme, isDark]
//   );

//   // ------------------------------------------------------------
//   // STATE
//   // ------------------------------------------------------------

//   const [selectedPeriod, setSelectedPeriod] = useState('week');

//   const [earningsData, setEarningsData] = useState(null);

//   const [loading, setLoading] = useState(true);

//   const [refreshing, setRefreshing] = useState(false);

//   const [modalVisible, setModalVisible] = useState(false);

//   const [selectedPayment, setSelectedPayment] = useState(null);

//   const slideAnim = useRef(
//     new Animated.Value(SCREEN_HEIGHT)
//   ).current;

//   const requestIdRef = useRef(0);

//   const isMountedRef = useRef(true);

//   /*
//    * Mirror of earningsData for use inside async callbacks.
//    * Reading the ref avoids putting earningsData in the
//    * dependency list of fetchEarningsData, which is what
//    * previously caused an infinite fetch/render loop.
//    */
//   const earningsDataRef = useRef(null);

//   const setEarnings = useCallback(data => {
//     earningsDataRef.current = data;
//     setEarningsData(data);
//   }, []);

//   // ------------------------------------------------------------
//   // PERIODS
//   // ------------------------------------------------------------

//   const periods = useMemo(
//     () => [
//       {
//         id: 'week',
//         label: tSafe('this_week', 'This Week'),
//       },
//       {
//         id: 'month',
//         label: tSafe('this_month', 'This Month'),
//       },
//       {
//         id: 'quarter',
//         label: tSafe('this_quarter', 'This Quarter'),
//       },
//       {
//         id: 'year',
//         label: tSafe('this_year', 'This Year'),
//       },
//     ],
//     []
//   );

//   // ------------------------------------------------------------
//   // EARNING TYPE
//   // ------------------------------------------------------------

//   const getEarningType = useCallback(payment => {
//     if (
//       payment?.type === 'replacement_compensation' ||
//       payment?.service === 'Replacement Compensation'
//     ) {
//       return 'replacement_compensation';
//     }

//     return 'completed_cleaning';
//   }, []);

//   const isReplacementCompensation = useCallback(
//     payment => (
//       getEarningType(payment) === 'replacement_compensation'
//     ),
//     [getEarningType]
//   );

//   const getEarningTypeLabel = useCallback(
//     payment => {
//       if (isReplacementCompensation(payment)) {
//         return tSafe(
//           'replacement_compensation',
//           'Replacement Compensation'
//         );
//       }

//       return tSafe(
//         'completed_cleaning_job',
//         'Completed Cleaning Job'
//       );
//     },
//     [isReplacementCompensation]
//   );

//   const getEarningTypeIcon = useCallback(
//     payment => (
//       isReplacementCompensation(payment)
//         ? 'cash-refund'
//         : 'broom'
//     ),
//     [isReplacementCompensation]
//   );

//   const getEarningTypeColor = useCallback(
//     payment => (
//       isReplacementCompensation(payment)
//         ? theme.status.info
//         : theme.status.success
//     ),
//     [isReplacementCompensation, theme]
//   );

//   // ------------------------------------------------------------
//   // REPLACEMENT SOURCE
//   // ------------------------------------------------------------

//   const getReplacementSourceLabel = useCallback(source => {
//     switch (String(source || '').toLowerCase()) {
//       case 'ical':
//       case 'ical_date_change':
//         return tSafe('ical_change', 'iCal Change');

//       case 'host_manual':
//       case 'manual_schedule_change':
//       case 'manual':
//         return tSafe('manual_change', 'Manual Schedule Change');

//       case 'cleaner_cancellation':
//         return tSafe(
//           'cleaner_cancellation',
//           'Cleaner Cancellation'
//         );

//       case 'host_removal':
//         return tSafe('host_removal', 'Host Removal');

//       default:
//         return tSafe('replacement', 'Replacement');
//     }
//   }, []);

//   // ------------------------------------------------------------
//   // PAYMENT IDENTITY
//   // ------------------------------------------------------------

//   const getPaymentIdentity = useCallback(payment => {
//     /*
//      * A Stripe PaymentIntent is the strongest transaction
//      * identifier when it is available.
//      */
//     if (payment?.paymentIntentId) {
//       return `intent:${payment.paymentIntentId}`;
//     }

//     /*
//      * Otherwise use the payment record ID.
//      */
//     if (payment?.id) {
//       return `payment:${payment.id}`;
//     }

//     /*
//      * Last-resort fallback for records without identifiers.
//      */
//     return [
//       payment?.type || payment?.service || 'payment',
//       payment?.replacementRequestId || '',
//       payment?.scheduleId || '',
//       payment?.date || '',
//       payment?.amount ?? '',
//     ].join(':');
//   }, []);

//   // ------------------------------------------------------------
//   // NORMALIZE AND DEDUPLICATE
//   // ------------------------------------------------------------

//   const normalizeEarningsData = useCallback(data => {
//     const completedPayments = Array.isArray(data?.recentPayments)
//       ? data.recentPayments.map(payment => ({
//           ...payment,
//           type: payment?.type || 'completed_cleaning',
//           service: payment?.service || 'Completed Cleaning Job',
//         }))
//       : [];

//     const replacementPayments = Array.isArray(
//       data?.replacementPayments
//     )
//       ? data.replacementPayments.map(payment => ({
//           ...payment,
//           type: 'replacement_compensation',
//           service: 'Replacement Compensation',
//           status: payment?.status || 'paid',
//         }))
//       : [];

//     const combinedPayments = [
//       ...completedPayments,
//       ...replacementPayments,
//     ];

//     const seenTransactions = new Set();

//     const allPayments = combinedPayments.filter(payment => {
//       const identity = getPaymentIdentity(payment);

//       if (seenTransactions.has(identity)) {
//         console.warn(
//           '[EARNINGS] Duplicate transaction excluded:',
//           identity
//         );

//         return false;
//       }

//       seenTransactions.add(identity);

//       return true;
//     });

//     return {
//       ...data,

//       recentPayments: completedPayments,

//       replacementPayments,

//       allEarnings: allPayments,
//     };
//   }, [getPaymentIdentity]);

//   // ------------------------------------------------------------
//   // FALLBACK DATA
//   // ------------------------------------------------------------

//   const getFallbackData = useCallback(() => {
//     const cleanerName = currentUser
//       ? `${currentUser.firstname || ''} ${
//           currentUser.lastname || ''
//         }`.trim()
//       : tSafe('cleaner', 'Cleaner');

//     return {
//       totalEarnings: 0,
//       cleaningEarnings: 0,
//       replacementCompensation: 0,

//       completedJobs: 0,
//       averageRating: 0,
//       averageEarningsPerJob: 0,

//       monthlyGrowth: 0,
//       upcomingPayout: 0,

//       payoutDate: new Date().toISOString().split('T')[0],

//       earningsBreakdown: {
//         week: 0,
//         month: 0,
//         quarter: 0,
//         year: 0,
//       },

//       replacementCompensationBreakdown: {
//         week: 0,
//         month: 0,
//         quarter: 0,
//         year: 0,
//       },

//       recentPayments: [],
//       replacementPayments: [],
//       allEarnings: [],

//       performance: {
//         jobsCompleted: 0,
//         repeatClients: 0,
//         cancellationRate: 0,
//         responseTime: 0,
//         acceptanceRate: 0,
//       },

//       cleanerInfo: {
//         name: cleanerName,
//         avatar: currentUser?.avatar || '',
//         badges: currentUser?.badges || [],
//         rankingScore: currentUser?.ranking_score || 0,
//       },
//     };
//   }, [currentUser]);

//   // ------------------------------------------------------------
//   // FETCH EARNINGS
//   // ------------------------------------------------------------

//   const fetchEarningsData = useCallback(
//     async ({ refresh = false } = {}) => {
//       if (!currentUserId) {
//         if (isMountedRef.current) {
//           setLoading(false);
//           setRefreshing(false);
//         }

//         return;
//       }

//       const requestId = ++requestIdRef.current;

//       if (refresh) {
//         setRefreshing(true);
//       } else if (!earningsDataRef.current) {
//         setLoading(true);
//       }

//       try {
//         const response = await userService.getCleanerEarnings(
//           currentUserId
//         );

//         /*
//          * Ignore responses from older requests.
//          */
//         if (
//           !isMountedRef.current ||
//           requestId !== requestIdRef.current
//         ) {
//           return;
//         }

//         const responseData = response?.data || response || null;

//         if (!responseData || typeof responseData !== 'object') {
//           throw new Error('Invalid earnings API response');
//         }

//         const normalizedData = normalizeEarningsData(responseData);

//         setEarnings(normalizedData);
//       } catch (error) {
//         console.error(
//           '[EARNINGS] Failed to fetch earnings:',
//           error?.response?.data || error?.message || error
//         );

//         if (
//           isMountedRef.current &&
//           requestId === requestIdRef.current
//         ) {
//           /*
//            * Keep previously loaded data if a refresh fails.
//            */
//           if (!earningsDataRef.current) {
//             setEarnings(getFallbackData());
//           }
//         }
//       } finally {
//         if (
//           isMountedRef.current &&
//           requestId === requestIdRef.current
//         ) {
//           setLoading(false);
//           setRefreshing(false);
//         }
//       }
//     },
//     [
//       currentUserId,
//       normalizeEarningsData,
//       getFallbackData,
//       setEarnings,
//       // NOTE: earningsData intentionally removed from deps
//     ]
//   );

//   /*
//    * Keep a stable ref to the latest fetch function so the
//    * focus effect never needs to re-run when the fetch
//    * callback changes identity.
//    */
//   const fetchEarningsDataRef = useRef(fetchEarningsData);

//   useEffect(() => {
//     fetchEarningsDataRef.current = fetchEarningsData;
//   }, [fetchEarningsData]);

//   // ------------------------------------------------------------
//   // SCREEN FOCUS
//   // ------------------------------------------------------------

//   useFocusEffect(
//     useCallback(() => {
//       isMountedRef.current = true;

//       fetchEarningsDataRef.current();

//       return () => {
//         /*
//          * Invalidate any request still running when leaving
//          * this screen.
//          */
//         isMountedRef.current = false;
//         requestIdRef.current += 1;
//       };
//     }, [])
//   );

//   // ------------------------------------------------------------
//   // PULL TO REFRESH
//   // ------------------------------------------------------------

//   const onRefresh = useCallback(() => {
//     fetchEarningsData({ refresh: true });
//   }, [fetchEarningsData]);

//   // ------------------------------------------------------------
//   // CURRENCY
//   // ------------------------------------------------------------

//   const formatCurrency = useCallback(
//     amount => formatAmountWithSymbol(
//       Number(amount || 0),
//       currency
//     ),
//     [currency]
//   );

//   // ------------------------------------------------------------
//   // DATES
//   // ------------------------------------------------------------

//   const formatDate = useCallback(dateString => {
//     if (!dateString) {
//       return tSafe('date_unknown', 'Date unknown');
//     }

//     const date = new Date(dateString);

//     if (Number.isNaN(date.getTime())) {
//       return tSafe('invalid_date', 'Invalid date');
//     }

//     return date.toLocaleDateString('en-US', {
//       month: 'short',
//       day: 'numeric',
//       year: 'numeric',
//     });
//   }, []);

//   const formatDateTime = useCallback(dateString => {
//     if (!dateString) {
//       return tSafe('date_unknown', 'Date unknown');
//     }

//     const date = new Date(dateString);

//     if (Number.isNaN(date.getTime())) {
//       return tSafe('invalid_date', 'Invalid date');
//     }

//     return date.toLocaleString('en-US', {
//       month: 'long',
//       day: 'numeric',
//       year: 'numeric',
//       hour: '2-digit',
//       minute: '2-digit',
//     });
//   }, []);

//   // ------------------------------------------------------------
//   // PERIOD CALCULATIONS
//   // ------------------------------------------------------------

//   const getPeriodJobEarnings = useCallback(() => {
//     return Number(
//       earningsData?.earningsBreakdown?.[selectedPeriod] || 0
//     );
//   }, [earningsData, selectedPeriod]);

//   const getPeriodCompensation = useCallback(() => {
//     return Number(
//       earningsData?.replacementCompensationBreakdown?.[
//         selectedPeriod
//       ] || 0
//     );
//   }, [earningsData, selectedPeriod]);

//   const getPeriodEarnings = useCallback(() => {
//     /*
//      * The total is derived from the two breakdowns so the
//      * displayed total reconciles with the displayed categories.
//      */
//     return (
//       getPeriodJobEarnings() +
//       getPeriodCompensation()
//     );
//   }, [getPeriodJobEarnings, getPeriodCompensation]);


//   console.log('========== EARNINGS DEBUG ==========');

// console.log(
//   'Selected Period:',
//   selectedPeriod
// );

// console.log(
//   'Earnings Breakdown:',
//   earningsData?.earningsBreakdown
// );

// console.log(
//   'Period Job Earnings:',
//   getPeriodJobEarnings()
// );

// console.log(
//   'Period Compensation:',
//   getPeriodCompensation()
// );

// console.log(
//   'Period Total:',
//   getPeriodEarnings()
// );

// console.log('====================================');

//   // ------------------------------------------------------------
//   // CLEANER INFORMATION
//   // ------------------------------------------------------------

//   const cleanerInfo = useMemo(() => {
//     const fallbackName = currentUser
//       ? `${currentUser.firstname || ''} ${
//           currentUser.lastname || ''
//         }`.trim()
//       : tSafe('cleaner', 'Cleaner');

//     return {
//       name: earningsData?.cleanerInfo?.name || fallbackName,
//       avatar:
//         earningsData?.cleanerInfo?.avatar ||
//         currentUser?.avatar ||
//         '',
//       badges: earningsData?.cleanerInfo?.badges || [],
//       rankingScore:
//         earningsData?.cleanerInfo?.rankingScore ??
//         currentUser?.ranking_score ??
//         0,
//     };
//   }, [earningsData, currentUser]);

//   const recentEarnings = useMemo(
//     () => earningsData?.allEarnings || [],
//     [earningsData]
//   );

//   const currentPeriodLabel = useMemo(
//     () => periods.find(
//       period => period.id === selectedPeriod
//     )?.label || '',
//     [periods, selectedPeriod]
//   );

//   // ------------------------------------------------------------
//   // PAYMENT MODAL
//   // ------------------------------------------------------------

//   const openPaymentModal = useCallback(payment => {
//     setSelectedPayment(payment);
//     setModalVisible(true);

//     slideAnim.setValue(SCREEN_HEIGHT);

//     Animated.timing(slideAnim, {
//       toValue: 0,
//       duration: 300,
//       useNativeDriver: true,
//     }).start();
//   }, [slideAnim]);

//   const closePaymentModal = useCallback(() => {
//     Animated.timing(slideAnim, {
//       toValue: SCREEN_HEIGHT,
//       duration: 250,
//       useNativeDriver: true,
//     }).start(({ finished }) => {
//       if (finished) {
//         setModalVisible(false);
//         setSelectedPayment(null);
//       }
//     });
//   }, [slideAnim]);

//   // ------------------------------------------------------------
//   // BADGES
//   // ------------------------------------------------------------

//   const renderBadges = () => {
//     const badges = cleanerInfo.badges || [];

//     if (!badges.length) {
//       return null;
//     }

//     return (
//       <View style={styles.badgesContainer}>
//         {badges.slice(0, 3).map((badge, index) => (
//           <View
//             key={`badge-${String(badge)}-${index}`}
//             style={styles.badge}
//           >
//             <MaterialCommunityIcons
//               name="trophy"
//               size={12}
//               color={theme.status.warning}
//             />

//             <AppText
//               variant="caption"
//               style={styles.badgeText}
//             >
//               {badge}
//             </AppText>
//           </View>
//         ))}

//         {badges.length > 3 && (
//           <AppText
//             variant="caption"
//             style={styles.moreBadgesText}
//           >
//             {tSafe('more_badges', '+{count} more', {
//               count: badges.length - 3,
//             })}
//           </AppText>
//         )}
//       </View>
//     );
//   };

//   // ------------------------------------------------------------
//   // PAYMENT DETAIL ROW
//   // ------------------------------------------------------------

//   const renderDetailRow = (icon, label, value, valueStyle) => (
//     <View style={styles.detailRow}>
//       <MaterialCommunityIcons
//         name={icon}
//         size={20}
//         color={theme.icon.muted}
//       />

//       <View style={styles.detailTextContainer}>
//         <AppText
//           variant="caption"
//           style={styles.detailLabel}
//         >
//           {label}
//         </AppText>

//         <AppText
//           variant="body"
//           style={[styles.detailValue, valueStyle]}
//         >
//           {value || '—'}
//         </AppText>
//       </View>
//     </View>
//   );

//   // ------------------------------------------------------------
//   // LOADING
//   // ------------------------------------------------------------

//   if (loading && !earningsData) {
//     return (
//       <View style={styles.loadingContainer}>
//         <ActivityIndicator
//           size="large"
//           color={theme.brand.primary}
//         />

//         <AppText
//           variant="body"
//           style={styles.loadingText}
//         >
//           {tSafe(
//             'loading_earnings',
//             'Loading earnings data...'
//           )}
//         </AppText>
//       </View>
//     );
//   }

//   // ------------------------------------------------------------
//   // SELECTED PAYMENT TYPE
//   // ------------------------------------------------------------

//   const selectedIsCompensation = selectedPayment
//     ? isReplacementCompensation(selectedPayment)
//     : false;

//   const selectedPaymentColor = selectedPayment
//     ? getEarningTypeColor(selectedPayment)
//     : theme.status.success;

//   // ------------------------------------------------------------
//   // MAIN RENDER
//   // ------------------------------------------------------------

//   return (
//     <View style={styles.container}>

//       {/* HEADER */}

//       <View style={styles.header}>
//         <TouchableOpacity
//           style={styles.backButton}
//           onPress={() => navigation.goBack()}
//           activeOpacity={0.7}
//         >
//           <MaterialCommunityIcons
//             name="arrow-left"
//             size={24}
//             color={theme.icon.active}
//           />
//         </TouchableOpacity>

//         <View style={styles.headerUserInfo}>
//           {cleanerInfo.avatar ? (
//             <Image
//               source={{ uri: cleanerInfo.avatar }}
//               style={styles.userAvatar}
//             />
//           ) : (
//             <View style={styles.userAvatarPlaceholder}>
//               <MaterialCommunityIcons
//                 name="account"
//                 size={20}
//                 color={theme.text.inverse}
//               />
//             </View>
//           )}

//           <View style={styles.userTextContainer}>
//             <AppText
//               variant="body"
//               style={styles.userName}
//               numberOfLines={1}
//             >
//               {cleanerInfo.name}
//             </AppText>

//             <AppText
//               variant="caption"
//               style={styles.userSubtitle}
//             >
//               {tSafe('ranking_label', 'Ranking: {score}', {
//                 score: Number(
//                   cleanerInfo.rankingScore || 0
//                 ).toFixed(1),
//               })}
//             </AppText>
//           </View>
//         </View>
//       </View>

//       {/* CONTENT */}

//       <ScrollView
//         style={styles.scrollView}
//         contentContainerStyle={styles.content}
//         showsVerticalScrollIndicator={false}
//         refreshControl={
//           <RefreshControl
//             refreshing={refreshing}
//             onRefresh={onRefresh}
//             tintColor={theme.brand.primary}
//             colors={[theme.brand.primary]}
//             progressBackgroundColor={theme.surface.elevated}
//           />
//         }
//       >

//         {/* PERIOD SELECTOR */}

//         <View style={styles.periodSelector}>
//           {periods.map(period => (
//             <TouchableOpacity
//               key={period.id}
//               style={[
//                 styles.periodButton,
//                 selectedPeriod === period.id &&
//                   styles.periodButtonActive,
//               ]}
//               onPress={() => setSelectedPeriod(period.id)}
//               activeOpacity={0.8}
//             >
//               <AppText
//                 variant="caption"
//                 style={[
//                   styles.periodButtonText,
//                   selectedPeriod === period.id &&
//                     styles.periodButtonTextActive,
//                 ]}
//               >
//                 {period.label}
//               </AppText>
//             </TouchableOpacity>
//           ))}
//         </View>

//         {/* EARNINGS SUMMARY */}

//         <View style={styles.earningsCard}>
//           <AppText
//             variant="caption"
//             style={styles.earningsLabel}
//           >
//             {tSafe(
//               'total_earnings_label',
//               'Total Earnings ({period})',
//               { period: currentPeriodLabel }
//             )}
//           </AppText>

//           <AppText
//             variant="title"
//             style={styles.earningsAmount}
//           >
//             {formatCurrency(getPeriodEarnings())}
//           </AppText>

//           <View style={styles.earningsTypeBreakdown}>
//             <View style={styles.earningsTypeItem}>
//               <View style={[
//                 styles.earningsTypeIcon,
//                 { backgroundColor: `${theme.status.success}30` },
//               ]}>
//                 <MaterialCommunityIcons
//                   name="broom"
//                   size={18}
//                   color={theme.status.success}
//                 />
//               </View>

//               <View style={styles.earningsTypeInfo}>
//                 <AppText
//                   variant="caption"
//                   style={styles.earningsTypeLabel}
//                 >
//                   {tSafe('job_earnings', 'Job Earnings')}
//                 </AppText>

//                 <AppText
//                   variant="body"
//                   style={styles.earningsTypeAmount}
//                 >
//                   {formatCurrency(getPeriodJobEarnings())}
//                 </AppText>
//               </View>
//             </View>

//             <View style={styles.earningsTypeItem}>
//               <View style={[
//                 styles.earningsTypeIcon,
//                 { backgroundColor: `${theme.status.info}30` },
//               ]}>
//                 <MaterialCommunityIcons
//                   name="cash-refund"
//                   size={18}
//                   color={theme.status.info}
//                 />
//               </View>

//               <View style={styles.earningsTypeInfo}>
//                 <AppText
//                   variant="caption"
//                   style={styles.earningsTypeLabel}
//                 >
//                   {tSafe('compensation', 'Compensation')}
//                 </AppText>

//                 <AppText
//                   variant="body"
//                   style={styles.earningsTypeAmount}
//                 >
//                   {formatCurrency(getPeriodCompensation())}
//                 </AppText>
//               </View>
//             </View>
//           </View>

//           <View style={styles.earningsStats}>
//             <View style={styles.stat}>
//               <MaterialCommunityIcons
//                 name="check-circle"
//                 size={16}
//                 color={theme.status.success}
//               />

//               <AppText
//                 variant="caption"
//                 style={styles.statText}
//               >
//                 {tSafe('jobs_count', '{count} jobs', {
//                   count: earningsData?.completedJobs || 0,
//                 })}
//               </AppText>
//             </View>

//             <View style={styles.stat}>
//               <MaterialCommunityIcons
//                 name="star"
//                 size={16}
//                 color={theme.status.warning}
//               />

//               <AppText
//                 variant="caption"
//                 style={styles.statText}
//               >
//                 {tSafe('rating_label', '{rating} rating', {
//                   rating: Number(
//                     earningsData?.averageRating || 0
//                   ).toFixed(1),
//                 })}
//               </AppText>
//             </View>

//             <View style={styles.stat}>
//               <MaterialCommunityIcons
//                 name="trending-up"
//                 size={16}
//                 color={theme.status.success}
//               />

//               <AppText
//                 variant="caption"
//                 style={styles.statText}
//               >
//                 {tSafe('per_job', '{amount}/job', {
//                   amount: formatCurrency(
//                     earningsData?.averageEarningsPerJob || 0
//                   ),
//                 })}
//               </AppText>
//             </View>
//           </View>

//           {renderBadges()}
//         </View>

//         {/* UPCOMING PAYOUT */}

//         <View style={styles.payoutCard}>
//           <View style={styles.payoutHeader}>
//             <MaterialCommunityIcons
//               name="cash-fast"
//               size={24}
//               color={theme.icon.active}
//             />

//             <View style={styles.payoutInfo}>
//               <AppText
//                 variant="caption"
//                 style={styles.payoutLabel}
//               >
//                 {tSafe('next_payout', 'Next Payout')}
//               </AppText>

//               <AppText
//                 variant="title"
//                 style={styles.payoutAmount}
//               >
//                 {formatCurrency(earningsData?.upcomingPayout || 0)}
//               </AppText>
//             </View>
//           </View>

//           <View style={styles.payoutDetails}>
//             <AppText
//               variant="caption"
//               style={styles.payoutDate}
//             >
//               {tSafe('processing_on', 'Processing on {date}', {
//                 date: formatDate(earningsData?.payoutDate),
//               })}
//             </AppText>

//             {Number(earningsData?.monthlyGrowth || 0) !== 0 && (
//               <AppText
//                 variant="caption"
//                 style={
//                   earningsData.monthlyGrowth > 0
//                     ? styles.growthText
//                     : styles.growthTextNegative
//                 }
//               >
//                 {earningsData.monthlyGrowth > 0 ? '↑ ' : '↓ '}
//                 {Number(
//                   earningsData.monthlyGrowth
//                 ).toFixed(1)}%
//               </AppText>
//             )}
//           </View>
//         </View>

//         {/* PERFORMANCE */}

//         <View style={styles.section}>
//           <AppText
//             variant="title"
//             style={styles.sectionTitle}
//           >
//             {tSafe('performance_metrics', 'Performance Metrics')}
//           </AppText>

//           <View style={styles.metricsGrid}>
//             {[
//               {
//                 value: earningsData?.performance?.jobsCompleted || 0,
//                 label: tSafe('jobs_completed', 'Jobs Completed'),
//               },
//               {
//                 value: earningsData?.performance?.repeatClients || 0,
//                 label: tSafe('repeat_clients', 'Repeat Clients'),
//               },
//               {
//                 value: `${(
//                   Number(
//                     earningsData?.performance?.cancellationRate || 0
//                   ) * 100
//                 ).toFixed(1)}%`,
//                 label: tSafe('cancellation_rate', 'Cancellation Rate'),
//               },
//               {
//                 value: minutesToDuration(
//                   earningsData?.performance?.responseTime
//                 ) || '0 min',
//                 label: tSafe('avg_response', 'Avg. Response'),
//               },
//               {
//                 value: `${(
//                   Number(
//                     earningsData?.performance?.acceptanceRate || 0
//                   ) * 100
//                 ).toFixed(0)}%`,
//                 label: tSafe(
//                   'job_acceptance_rate',
//                   'Job Acceptance Rate'
//                 ),
//                 fullWidth: true,
//               },
//             ].map((metric, index) => (
//               <View
//                 key={`metric-${index}`}
//                 style={[
//                   styles.metricCard,
//                   metric.fullWidth && styles.fullWidthMetric,
//                 ]}
//               >
//                 <AppText
//                   variant="title"
//                   style={styles.metricValue}
//                 >
//                   {metric.value}
//                 </AppText>

//                 <AppText
//                   variant="caption"
//                   style={styles.metricLabel}
//                 >
//                   {metric.label}
//                 </AppText>
//               </View>
//             ))}
//           </View>
//         </View>

//         {/* RECENT EARNINGS */}

//         <View style={styles.section}>
//           <View style={styles.sectionHeader}>
//             <AppText
//               variant="title"
//               style={styles.sectionTitle}
//             >
//               {tSafe('recent_earnings', 'Recent Earnings')}
//             </AppText>

//             <TouchableOpacity
//               onPress={() => navigation.navigate(
//                 ROUTES.cleaner_payment_history
//               )}
//             >
//               <AppText
//                 variant="caption"
//                 style={styles.seeAllText}
//               >
//                 {tSafe('see_all', 'See All')}
//               </AppText>
//             </TouchableOpacity>
//           </View>

//           {recentEarnings.length > 0 ? (
//             recentEarnings.slice(0, 3).map(payment => {
//               const compensation =
//                 isReplacementCompensation(payment);

//               const typeColor =
//                 getEarningTypeColor(payment);

//               const identity =
//                 getPaymentIdentity(payment);

//               const paymentKey =
//                 `${getEarningType(payment)}-${identity}`;

//               return (
//                 <TouchableOpacity
//                   key={paymentKey}
//                   style={styles.paymentItem}
//                   onPress={() => openPaymentModal(payment)}
//                   activeOpacity={0.7}
//                 >
//                   <View style={[
//                     styles.paymentIcon,
//                     { backgroundColor: `${typeColor}18` },
//                   ]}>
//                     <MaterialCommunityIcons
//                       name={getEarningTypeIcon(payment)}
//                       size={20}
//                       color={typeColor}
//                     />
//                   </View>

//                   <View style={styles.paymentDetails}>
//                     <AppText
//                       variant="body"
//                       style={styles.paymentService}
//                       numberOfLines={1}
//                     >
//                       {getEarningTypeLabel(payment)}
//                     </AppText>

//                     <AppText
//                       variant="caption"
//                       style={styles.paymentClient}
//                       numberOfLines={1}
//                     >
//                       {compensation
//                         ? getReplacementSourceLabel(payment.source)
//                         : payment.apartment_name ||
//                           tSafe('cleaning_service', 'Cleaning Service')}
//                     </AppText>

//                     <AppText
//                       variant="caption"
//                       style={styles.paymentDate}
//                     >
//                       {formatDate(payment.date)}
//                       {!compensation && payment.duration
//                         ? ` • ${minutesToDuration(payment.duration)}`
//                         : ''}
//                     </AppText>
//                   </View>

//                   <View style={styles.paymentAmountContainer}>
//                     <AppText
//                       variant="body"
//                       style={[
//                         styles.paymentAmount,
//                         { color: typeColor },
//                       ]}
//                     >
//                       +{formatCurrency(payment.amount)}
//                     </AppText>

//                     <MaterialCommunityIcons
//                       name="chevron-right"
//                       size={20}
//                       color={theme.icon.muted}
//                     />
//                   </View>
//                 </TouchableOpacity>
//               );
//             })
//           ) : (
//             <View style={styles.emptyState}>
//               <MaterialCommunityIcons
//                 name="cash-remove"
//                 size={48}
//                 color={theme.icon.muted}
//               />

//               <AppText
//                 variant="body"
//                 style={styles.emptyStateText}
//               >
//                 {tSafe('no_recent_payments', 'No recent earnings')}
//               </AppText>

//               <AppText
//                 variant="caption"
//                 style={styles.emptyStateSubtext}
//               >
//                 {tSafe(
//                   'complete_jobs_to_see_earnings',
//                   'Complete jobs to see your earnings here'
//                 )}
//               </AppText>
//             </View>
//           )}
//         </View>

//         {/* QUICK ACTIONS */}

//         <View style={styles.quickActions}>
//           <TouchableOpacity
//             style={styles.actionButton}
//             onPress={() => navigation.navigate(
//               ROUTES.cleaner_earning_detail_report
//             )}
//           >
//             <MaterialCommunityIcons
//               name="chart-box"
//               size={24}
//               color={theme.icon.active}
//             />

//             <AppText
//               variant="caption"
//               style={styles.actionText}
//             >
//               {tSafe('detailed_reports', 'Detailed Reports')}
//             </AppText>
//           </TouchableOpacity>

//           <TouchableOpacity
//             style={styles.actionButton}
//             onPress={() => navigation.navigate(
//               ROUTES.cleaner_payout_settings
//             )}
//           >
//             <MaterialCommunityIcons
//               name="bank-outline"
//               size={24}
//               color={theme.icon.active}
//             />

//             <AppText
//               variant="caption"
//               style={styles.actionText}
//             >
//               {tSafe('payout_settings', 'Payout Settings')}
//             </AppText>
//           </TouchableOpacity>

//           <TouchableOpacity
//             style={styles.actionButton}
//             onPress={() => navigation.navigate(
//               ROUTES.cleaner_tax_document
//             )}
//           >
//             <MaterialCommunityIcons
//               name="file-document"
//               size={24}
//               color={theme.icon.active}
//             />

//             <AppText
//               variant="caption"
//               style={styles.actionText}
//             >
//               {tSafe('tax_documents', 'Tax Documents')}
//             </AppText>
//           </TouchableOpacity>
//         </View>

//         {/* LIFETIME EARNINGS */}

//         <View style={styles.lifetimeEarnings}>
//           <View style={styles.lifetimeHeader}>
//             <MaterialCommunityIcons
//               name="trophy"
//               size={20}
//               color={theme.status.warning}
//             />

//             <AppText
//               variant="body"
//               style={styles.lifetimeTitle}
//             >
//               {tSafe('lifetime_earnings', 'Lifetime Earnings')}
//             </AppText>
//           </View>

//           <AppText
//             variant="title"
//             style={styles.lifetimeAmount}
//           >
//             {formatCurrency(earningsData?.totalEarnings || 0)}
//           </AppText>

//           <AppText
//             variant="caption"
//             style={styles.lifetimeSubtitle}
//           >
//             {tSafe(
//               'total_from_jobs_and_compensation',
//               'Total from completed jobs and replacement compensation'
//             )}
//           </AppText>

//           <View style={styles.lifetimeBreakdown}>
//             <View style={styles.lifetimeBreakdownItem}>
//               <View style={[
//                 styles.lifetimeDot,
//                 { backgroundColor: theme.status.success },
//               ]} />

//               <AppText
//                 variant="caption"
//                 style={styles.lifetimeBreakdownLabel}
//               >
//                 {tSafe('completed_jobs', 'Completed Jobs')}
//               </AppText>

//               <AppText
//                 variant="body"
//                 style={styles.lifetimeBreakdownAmount}
//               >
//                 {formatCurrency(earningsData?.cleaningEarnings || 0)}
//               </AppText>
//             </View>

//             <View style={styles.lifetimeBreakdownItem}>
//               <View style={[
//                 styles.lifetimeDot,
//                 { backgroundColor: theme.status.info },
//               ]} />

//               <AppText
//                 variant="caption"
//                 style={styles.lifetimeBreakdownLabel}
//               >
//                 {tSafe(
//                   'replacement_compensation',
//                   'Replacement Compensation'
//                 )}
//               </AppText>

//               <AppText
//                 variant="body"
//                 style={styles.lifetimeBreakdownAmount}
//               >
//                 {formatCurrency(
//                   earningsData?.replacementCompensation || 0
//                 )}
//               </AppText>
//             </View>
//           </View>
//         </View>

//       </ScrollView>

//       {/* PAYMENT DETAILS MODAL */}

//       <Modal
//         visible={modalVisible}
//         transparent
//         animationType="fade"
//         onRequestClose={closePaymentModal}
//         statusBarTranslucent
//       >
//         <View
//           style={styles.modalOverlay}
//           activeOpacity={1}
//           onPress={closePaymentModal}
//         >
//           <View style={styles.modalOverlay}>
//         <Animated.View
//           style={[
//             styles.modalContainer,
//             {
//               transform: [{ translateY: slideAnim }],
//             },
//           ]}
//         >
//           <TouchableOpacity
//             style={styles.modalCloseButton}
//             onPress={closePaymentModal}
//             activeOpacity={0.7}
//             hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
//             accessibilityRole="button"
//             accessibilityLabel={tSafe('close', 'Close')}
//           >
//             <MaterialCommunityIcons
//               name="close"
//               size={22}
//               color={theme.icon.default}
//             />
//           </TouchableOpacity>

//           <View style={styles.dragHandleContainer}>
//             <View style={styles.dragHandle} />
//           </View>

//             <ScrollView
//               style={styles.modalContent}
//               showsVerticalScrollIndicator={false}
//               bounces={false}
//             >
//               {selectedPayment && (
//                 <>
//                   <View style={styles.modalHeader}>
//                     <View style={[
//                       styles.modalPaymentIcon,
//                       {
//                         backgroundColor:
//                           `${selectedPaymentColor}18`,
//                       },
//                     ]}>
//                       <MaterialCommunityIcons
//                         name={getEarningTypeIcon(selectedPayment)}
//                         size={32}
//                         color={selectedPaymentColor}
//                       />
//                     </View>

//                     <AppText
//                       variant="title"
//                       style={styles.modalPaymentAmount}
//                     >
//                       +{formatCurrency(selectedPayment.amount)}
//                     </AppText>

//                     <AppText
//                       variant="caption"
//                       style={[
//                         styles.modalPaymentStatus,
//                         {
//                           color: selectedPaymentColor,
//                           backgroundColor:
//                             `${selectedPaymentColor}18`,
//                         },
//                       ]}
//                     >
//                       {getEarningTypeLabel(selectedPayment)}
//                     </AppText>
//                   </View>

//                   <View style={styles.divider} />

//                   <View style={styles.detailsSection}>
//                     <AppText
//                       variant="body"
//                       style={styles.sectionLabel}
//                     >
//                       {tSafe('earning_details', 'Earning Details')}
//                     </AppText>

//                     {renderDetailRow(
//                       getEarningTypeIcon(selectedPayment),
//                       tSafe('earning_type', 'Earning Type'),
//                       getEarningTypeLabel(selectedPayment),
//                       { color: selectedPaymentColor }
//                     )}

//                     {selectedIsCompensation && (
//                       <>
//                         {renderDetailRow(
//                           'swap-horizontal',
//                           tSafe('reason', 'Reason'),
//                           getReplacementSourceLabel(
//                             selectedPayment.source
//                           )
//                         )}

//                         <View style={styles.compensationNotice}>
//                           <MaterialCommunityIcons
//                             name="information-outline"
//                             size={20}
//                             color={theme.status.info}
//                           />

//                           <AppText
//                             variant="caption"
//                             style={styles.compensationNoticeText}
//                           >
//                             {tSafe(
//                               'replacement_compensation_explanation',
//                               'This payment is compensation associated with a replacement cleaning event.'
//                             )}
//                           </AppText>
//                         </View>
//                       </>
//                     )}

//                     {renderDetailRow(
//                       'home',
//                       tSafe('property', 'Property'),
//                       selectedPayment.apartment_name ||
//                         selectedPayment.property_name ||
//                         tSafe('unknown_property', 'Unknown Property')
//                     )}

//                     {renderDetailRow(
//                       'account',
//                       tSafe('client', 'Client'),
//                       selectedPayment.client ||
//                         tSafe('anonymous', 'Anonymous')
//                     )}

//                     {!selectedIsCompensation && (
//                       renderDetailRow(
//                         'clock-outline',
//                         tSafe('duration', 'Duration'),
//                         minutesToDuration(selectedPayment.duration) ||
//                           tSafe('two_hours', '2 hours')
//                       )
//                     )}

//                     {renderDetailRow(
//                       'calendar',
//                       tSafe('date_time', 'Date & Time'),
//                       formatDateTime(selectedPayment.date)
//                     )}

//                     {renderDetailRow(
//                       'check-circle',
//                       tSafe('status', 'Status'),
//                       selectedIsCompensation
//                         ? tSafe('paid', 'Paid')
//                         : tSafe('completed', 'Completed'),
//                       styles.statusCompleted
//                     )}

//                     {selectedPayment.paymentIntentId &&
//                       renderDetailRow(
//                         'credit-card-check',
//                         'Payment Intent',
//                         selectedPayment.paymentIntentId,
//                         styles.detailValueSmall
//                       )}
//                   </View>

//                   {selectedIsCompensation && (
//                     <View style={styles.detailsSection}>
//                       <AppText
//                         variant="body"
//                         style={styles.sectionLabel}
//                       >
//                         {tSafe(
//                           'replacement_information',
//                           'Replacement Information'
//                         )}
//                       </AppText>

//                       {selectedPayment.policyVersion &&
//                         renderDetailRow(
//                           'shield-check',
//                           tSafe('policy_version', 'Policy Version'),
//                           selectedPayment.policyVersion,
//                           styles.detailValueSmall
//                         )}

//                       {selectedPayment.policyRuleId &&
//                         renderDetailRow(
//                           'file-document-outline',
//                           tSafe('policy_rule', 'Policy Rule'),
//                           selectedPayment.policyRuleId,
//                           styles.detailValueSmall
//                         )}

//                       {selectedPayment.replacementRequestId &&
//                         renderDetailRow(
//                           'swap-horizontal',
//                           tSafe(
//                             'replacement_request',
//                             'Replacement Request'
//                           ),
//                           selectedPayment.replacementRequestId,
//                           styles.detailValueSmall
//                         )}

//                       {selectedPayment.scheduleId &&
//                         renderDetailRow(
//                           'calendar-check',
//                           tSafe('schedule_id', 'Schedule ID'),
//                           selectedPayment.scheduleId,
//                           styles.detailValueSmall
//                         )}
//                     </View>
//                   )}

//                   {selectedPayment.notes && (
//                     <View style={styles.detailsSection}>
//                       <AppText
//                         variant="body"
//                         style={styles.sectionLabel}
//                       >
//                         {tSafe('notes', 'Notes')}
//                       </AppText>

//                       <View style={styles.notesContainer}>
//                         <AppText
//                           variant="caption"
//                           style={styles.notesText}
//                         >
//                           {selectedPayment.notes}
//                         </AppText>
//                       </View>
//                     </View>
//                   )}

//                   <View style={styles.modalActions}>
//                     <TouchableOpacity
//                       style={[
//                         styles.modalActionButton,
//                         styles.secondaryAction,
//                       ]}
//                       onPress={closePaymentModal}
//                     >
//                       <AppText
//                         variant="body"
//                         style={styles.secondaryActionText}
//                       >
//                         {tSafe('close', 'Close')}
//                       </AppText>
//                     </TouchableOpacity>
//                   </View>
//                 </>
//               )}
//             </ScrollView>
//           </Animated.View>
//           </View>
//         </View>
        
//       </Modal>
//     </View>
//   );
// };

// // ============================================================
// // THEME-AWARE STYLES
// // ============================================================

// const createStyles = (theme, isDark) => StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: theme.background.default,
//   },

//   header: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingHorizontal: 16,
//     paddingTop: 60,
//     paddingBottom: 16,
//     backgroundColor: theme.surface.default,
//     borderBottomWidth: 1,
//     borderBottomColor: theme.divider,
//   },

//   backButton: {
//     padding: 8,
//   },

//   headerUserInfo: {
//     flex: 1,
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginLeft: 12,
//   },

//   userTextContainer: {
//     flex: 1,
//   },

//   userAvatar: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     marginRight: 12,
//   },

//   userAvatarPlaceholder: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     backgroundColor: theme.brand.primary,
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 12,
//   },

//   userName: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: theme.text.primary,
//   },

//   userSubtitle: {
//     fontSize: 12,
//     color: theme.text.secondary,
//     marginTop: 2,
//   },

//   scrollView: {
//     flex: 1,
//   },

//   content: {
//     padding: 16,
//     paddingBottom: 32,
//   },

//   loadingContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     backgroundColor: theme.background.default,
//   },

//   loadingText: {
//     marginTop: 16,
//     color: theme.text.secondary,
//   },

//   periodSelector: {
//     flexDirection: 'row',
//     marginBottom: 20,
//     backgroundColor: theme.surface.elevated,
//     borderRadius: 14,
//     padding: 4,
//     borderWidth: 1,
//     borderColor: theme.border.default,
//   },

//   periodButton: {
//     flex: 1,
//     paddingVertical: 10,
//     paddingHorizontal: 4,
//     borderRadius: 10,
//     alignItems: 'center',
//   },

//   periodButtonActive: {
//     backgroundColor: theme.brand.primary,
//   },

//   periodButtonText: {
//     fontSize: 12,
//     fontWeight: '500',
//     color: theme.text.secondary,
//     textAlign: 'center',
//   },

//   periodButtonTextActive: {
//     color: theme.text.inverse,
//     fontWeight: '600',
//   },

//   earningsCard: {
//     backgroundColor: theme.brand.secondary,
//     borderRadius: 18,
//     padding: 20,
//     marginBottom: 16,
//     borderWidth: 1,
//     borderColor: `${theme.brand.primary}60`,
//   },

//   earningsLabel: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#FFFFFF',
//     marginBottom: 8,
//   },

//   earningsAmount: {
//     fontSize: 32,
//     fontWeight: '800',
//     color: '#FFFFFF',
//     marginBottom: 16,
//     lineHeight: 34,
//   },

//   earningsTypeBreakdown: {
//     backgroundColor: 'rgba(255,255,255,0.12)',
//     borderRadius: 12,
//     padding: 12,
//     marginBottom: 16,
//   },

//   earningsTypeItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 10,
//   },

//   earningsTypeIcon: {
//     width: 34,
//     height: 34,
//     borderRadius: 17,
//     justifyContent: 'center',
//     alignItems: 'center',
//   },

//   earningsTypeInfo: {
//     marginLeft: 10,
//     flex: 1,
//   },

//   earningsTypeLabel: {
//     fontSize: 12,
//     fontWeight: '600',
//     color: '#FFFFFF',
//   },

//   earningsTypeAmount: {
//     fontSize: 16,
//     color: '#FFFFFF',
//     fontWeight: '800',
//     marginTop: 3,
//   },

//   earningsStats: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     flexWrap: 'wrap',
//     gap: 8,
//     marginBottom: 12,
//   },

//   stat: {
//     flexDirection: 'row',
//     alignItems: 'center',
//   },

//   statText: {
//     fontSize: 12,
//     color: '#FFFFFF',
//     marginLeft: 4,
//     fontWeight: '600',
//   },

//   badgesContainer: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     marginTop: 8,
//   },

//   badge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: 'rgba(255,255,255,0.18)',
//     paddingHorizontal: 8,
//     paddingVertical: 5,
//     borderRadius: 12,
//     marginRight: 8,
//     marginBottom: 4,
//   },

//   badgeText: {
//     fontSize: 11,
//     color: '#FFFFFF',
//     marginLeft: 4,
//     fontWeight: '600',
//   },

//   moreBadgesText: {
//     fontSize: 11,
//     color: '#FFFFFF',
//     fontWeight: '600',
//   },

//   payoutCard: {
//     backgroundColor: theme.card.background,
//     borderRadius: 14,
//     padding: 16,
//     marginBottom: 20,
//     borderWidth: 1,
//     borderColor: theme.card.border,
//   },

//   payoutHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 12,
//   },

//   payoutInfo: {
//     marginLeft: 12,
//     flex: 1,
//   },

//   payoutLabel: {
//     fontSize: 14,
//     color: theme.text.secondary,
//     marginBottom: 4,
//   },

//   payoutAmount: {
//     fontSize: 24,
//     fontWeight: '700',
//     color: theme.text.primary,
//   },

//   payoutDetails: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//   },

//   payoutDate: {
//     fontSize: 12,
//     color: theme.text.muted,
//   },

//   growthText: {
//     fontSize: 12,
//     color: theme.status.success,
//     fontWeight: '600',
//   },

//   growthTextNegative: {
//     fontSize: 12,
//     color: theme.status.error,
//     fontWeight: '600',
//   },

//   section: {
//     marginBottom: 24,
//   },

//   sectionHeader: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     marginBottom: 16,
//   },

//   sectionTitle: {
//     fontSize: 18,
//     fontWeight: '600',
//     color: theme.text.primary,
//     marginBottom: 12,
//   },

//   seeAllText: {
//     fontSize: 14,
//     color: theme.brand.primary,
//     fontWeight: '600',
//   },

//   metricsGrid: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     gap: 12,
//   },

//   metricCard: {
//     flex: 1,
//     minWidth: '47%',
//     backgroundColor: theme.card.background,
//     borderRadius: 14,
//     padding: 16,
//     alignItems: 'center',
//     borderWidth: 1,
//     borderColor: theme.card.border,
//   },

//   fullWidthMetric: {
//     minWidth: '100%',
//   },

//   metricValue: {
//     fontSize: 20,
//     fontWeight: '700',
//     color: theme.text.primary,
//     marginBottom: 4,
//   },

//   metricLabel: {
//     fontSize: 12,
//     color: theme.text.secondary,
//     textAlign: 'center',
//   },

//   paymentItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingVertical: 16,
//     borderBottomWidth: 1,
//     borderBottomColor: theme.divider,
//   },

//   paymentIcon: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginRight: 12,
//   },

//   paymentDetails: {
//     flex: 1,
//     minWidth: 0,
//   },

//   paymentService: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: theme.text.primary,
//     marginBottom: 4,
//   },

//   paymentClient: {
//     fontSize: 13,
//     color: theme.text.secondary,
//     marginBottom: 2,
//   },

//   paymentDate: {
//     fontSize: 12,
//     color: theme.text.muted,
//   },

//   paymentAmountContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginLeft: 8,
//   },

//   paymentAmount: {
//     fontSize: 15,
//     fontWeight: '700',
//     marginRight: 8,
//   },

//   emptyState: {
//     alignItems: 'center',
//     padding: 40,
//     backgroundColor: theme.surface.sunken || theme.background.sunken,
//     borderRadius: 14,
//     marginTop: 8,
//   },

//   emptyStateText: {
//     fontSize: 16,
//     color: theme.text.secondary,
//     marginTop: 12,
//     fontWeight: '500',
//   },

//   emptyStateSubtext: {
//     fontSize: 14,
//     color: theme.text.muted,
//     marginTop: 4,
//     textAlign: 'center',
//   },

//   quickActions: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     marginBottom: 24,
//   },

//   actionButton: {
//     flex: 1,
//     alignItems: 'center',
//     padding: 12,
//     backgroundColor: theme.card.background,
//     borderRadius: 14,
//     marginHorizontal: 4,
//     borderWidth: 1,
//     borderColor: theme.card.border,
//   },

//   actionText: {
//     fontSize: 12,
//     color: theme.brand.primary,
//     marginTop: 8,
//     textAlign: 'center',
//     fontWeight: '600',
//   },

//   lifetimeEarnings: {
//     backgroundColor: theme.card.background,
//     borderRadius: 14,
//     padding: 20,
//     borderWidth: 1,
//     borderColor: theme.card.border,
//   },

//   lifetimeHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 8,
//   },

//   lifetimeTitle: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: theme.text.primary,
//     marginLeft: 8,
//   },

//   lifetimeAmount: {
//     fontSize: 28,
//     fontWeight: '700',
//     color: theme.text.primary,
//     marginBottom: 4,
//     lineHeight: 34,
//   },

//   lifetimeSubtitle: {
//     fontSize: 14,
//     color: theme.text.secondary,
//     marginBottom: 16,
//   },

//   lifetimeBreakdown: {
//     borderTopWidth: 1,
//     borderTopColor: theme.divider,
//     paddingTop: 14,
//   },

//   lifetimeBreakdownItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 10,
//   },

//   lifetimeDot: {
//     width: 8,
//     height: 8,
//     borderRadius: 4,
//     marginRight: 8,
//   },

//   lifetimeBreakdownLabel: {
//     flex: 1,
//     fontSize: 13,
//     color: theme.text.secondary,
//   },

//   lifetimeBreakdownAmount: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: theme.text.primary,
//   },

//   modalOverlay: {
//     flex: 1,
//     backgroundColor: 'rgba(0,0,0,0.55)',
//     justifyContent: 'flex-end',
//   },

//   modalContainer: {
//     backgroundColor: theme.surface.elevated,
//     borderTopLeftRadius: 24,
//     borderTopRightRadius: 24,
//     maxHeight: SCREEN_HEIGHT * 0.85,
//     paddingBottom: Platform.OS === 'ios' ? 34 : 24,
//   },

//   dragHandleContainer: {
//     alignItems: 'center',
//     paddingVertical: 12,
//   },

//   dragHandle: {
//     width: 40,
//     height: 4,
//     backgroundColor: theme.border.strong,
//     borderRadius: 2,
//   },

//   modalContent: {
//     paddingHorizontal: 24,
//     paddingBottom: 24,
//   },

//   modalHeader: {
//     alignItems: 'center',
//     paddingVertical: 24,
//   },

//   modalPaymentIcon: {
//     width: 64,
//     height: 64,
//     borderRadius: 32,
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginBottom: 16,
//   },

//   modalPaymentAmount: {
//     fontSize: 36,
//     fontWeight: '700',
//     color: theme.text.primary,
//     marginBottom: 8,
//     lineHeight:34
//   },

//   modalPaymentStatus: {
//     fontSize: 14,
//     fontWeight: '600',
//     paddingHorizontal: 12,
//     paddingVertical: 5,
//     borderRadius: 12,
//     overflow: 'hidden',
//   },

//   divider: {
//     height: 1,
//     backgroundColor: theme.divider,
//     marginVertical: 8,
//   },

//   detailsSection: {
//     marginTop: 24,
//   },

//   sectionLabel: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: theme.text.primary,
//     marginBottom: 16,
//   },

//   detailRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 20,
//   },

//   detailTextContainer: {
//     flex: 1,
//     marginLeft: 12,
//   },

//   detailLabel: {
//     fontSize: 14,
//     color: theme.text.muted,
//     marginBottom: 4,
//   },

//   detailValue: {
//     fontSize: 16,
//     color: theme.text.primary,
//     fontWeight: '500',
//   },

//   detailValueSmall: {
//     fontSize: 12,
//     color: theme.text.secondary,
//     fontWeight: '400',
//   },

//   statusCompleted: {
//     color: theme.status.success,
//   },

//   compensationNotice: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     backgroundColor: `${theme.status.info}14`,
//     borderRadius: 12,
//     padding: 14,
//     marginBottom: 20,
//     borderWidth: 1,
//     borderColor: `${theme.status.info}25`,
//   },

//   compensationNoticeText: {
//     flex: 1,
//     marginLeft: 10,
//     fontSize: 13,
//     lineHeight: 19,
//     color: theme.text.secondary,
//   },

//   notesContainer: {
//     backgroundColor: theme.surface.selected,
//     padding: 16,
//     borderRadius: 12,
//     borderWidth: 1,
//     borderColor: theme.border.default,
//   },

//   notesText: {
//     fontSize: 14,
//     color: theme.text.secondary,
//     lineHeight: 20,
//   },

//   modalActions: {
//     marginTop: 32,
//     gap: 12,
//   },

//   modalActionButton: {
//     flexDirection: 'row',
//     justifyContent: 'center',
//     alignItems: 'center',
//     borderRadius: 14,
//     paddingVertical: 16,
//     gap: 8,
//   },

//   secondaryAction: {
//     backgroundColor: theme.surface.selected,
//     borderWidth: 1,
//     borderColor: theme.border.default,
//   },

//   secondaryActionText: {
//     color: theme.text.secondary,
//     fontSize: 16,
//     fontWeight: '500',
//   },

//   modalCloseButton: {
//     position: 'absolute',
//     top: 12,
//     right: 12,
//     width: 36,
//     height: 36,
//     borderRadius: 18,
//     backgroundColor: theme.surface.elevated,
//     alignItems: 'center',
//     justifyContent: 'center',
//     zIndex: 10,
//     borderWidth: 1,
//     borderColor: theme.border.default,
//   },
// });

// export default Earnings;




import React, {
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Image,
  Modal,
  Dimensions,
  SafeAreaView,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  useNavigation,
  useFocusEffect,
} from '@react-navigation/native';

import userService from '../../../services/connection/userService';
import { AuthContext } from '../../../context/AuthContext';
import ROUTES from '../../../constants/routes';

import { formatAmountWithSymbol } from '../../../utils/formatAmountWithSymbol';
import { minutesToDuration } from '../../../utils/minuteToDuration';
import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import { AppText } from '../../../ui';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const PERIODS = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
];

const centsToDollars = value => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount / 100 : 0;
};

const getTransactionIdentity = transaction => {
  if (!transaction) return 'unknown';

  if (transaction.earningId) {
    return `earning:${transaction.earningId}`;
  }

  if (transaction.paymentIntentId) {
    return `intent:${transaction.paymentIntentId}`;
  }

  if (transaction._id) {
    return `id:${transaction._id}`;
  }

  return [
    transaction.earningType || '',
    transaction.scheduleId || '',
    transaction.assignmentId || '',
    transaction.createdAt || '',
    transaction.amountCents ?? '',
  ].join(':');
};

const getTransactionDate = transaction =>
  transaction?.createdAt ||
  transaction?.approvedAt ||
  transaction?.fundedAt ||
  transaction?.transferredAt ||
  null;

const formatDate = value => {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatDateTime = value => {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return date.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getStatusInfo = (transaction, theme) => {
  const approval = String(
    transaction?.approvalStatus || ''
  ).toLowerCase();

  const funding = String(
    transaction?.fundingStatus || ''
  ).toLowerCase();

  const transfer = String(
    transaction?.transferStatus || ''
  ).toLowerCase();

  const status = String(
    transaction?.status || ''
  ).toLowerCase();

  if (
    status === 'voided' ||
    status === 'reversed' ||
    status === 'rejected' ||
    status === 'failed' ||
    approval === 'rejected' ||
    transfer === 'failed'
  ) {
    return {
      label:
        status === 'voided'
          ? 'Voided'
          : status === 'reversed'
            ? 'Reversed'
            : 'Failed / Rejected',
      color: theme.status.error,
      icon: 'alert-circle-outline',
    };
  }

  if (transfer === 'succeeded') {
    return {
      label: 'Transferred',
      color: theme.status.success,
      icon: 'check-circle',
    };
  }

  if (
    transfer === 'processing' ||
    transfer === 'in_transit'
  ) {
    return {
      label: 'Transfer Processing',
      color: theme.status.info,
      icon: 'progress-clock',
    };
  }

  if (
    status === 'pending_approval' ||
    approval === 'pending'
  ) {
    return {
      label: 'Pending Approval',
      color: theme.status.warning,
      icon: 'clock-outline',
    };
  }

  if (
    status === 'pending_funding' ||
    funding === 'pending' ||
    funding === 'processing'
  ) {
    return {
      label: 'Pending Funding',
      color: theme.status.warning,
      icon: 'cash-clock',
    };
  }

  if (
    status === 'approved' &&
    funding === 'confirmed' &&
    (!transfer || transfer === 'pending')
  ) {
    return {
      label: 'Available for Transfer',
      color: theme.status.success,
      icon: 'wallet-check-outline',
    };
  }

  if (status === 'processing') {
    return {
      label: 'Processing',
      color: theme.status.info,
      icon: 'progress-clock',
    };
  }

  return {
    label: status
      ? status.replace(/_/g, ' ')
          .replace(/\b\w/g, character => character.toUpperCase())
      : 'Recorded',
    color: theme.text.secondary,
    icon: 'information-outline',
  };
};

const getEarningType = transaction =>
  transaction?.earningType === 'replacement_compensation'
    ? 'replacement_compensation'
    : 'cleaning_earning';

const getEarningTypeLabel = transaction =>
  getEarningType(transaction) === 'replacement_compensation'
    ? 'Replacement Compensation'
    : 'Cleaning Earnings';

const getReplacementSourceLabel = source => {
  switch (String(source || '').toLowerCase()) {
    case 'ical':
    case 'ical_date_change':
      return 'iCal Schedule Change';

    case 'host_manual':
    case 'manual_schedule_change':
    case 'manual':
      return 'Manual Schedule Change';

    case 'cleaner_cancellation':
      return 'Cleaner Cancellation';

    case 'host_removal':
      return 'Host Removal';

    default:
      return source
        ? source.replace(/_/g, ' ')
            .replace(/\b\w/g, character => character.toUpperCase())
        : 'Replacement';
  }
};

const normalizeApiResponse = response => {
  const data = response?.data || response;

  if (!data || data.success !== true) {
    throw new Error('The earnings service returned an invalid response.');
  }

  const summary = data.summary || {};
  const breakdown = data.periodBreakdown || {};

  const transactions = Array.isArray(data.transactions)
    ? data.transactions
    : [];

  const seen = new Set();

  const uniqueTransactions = transactions.filter(transaction => {
    const identity = getTransactionIdentity(transaction);

    if (seen.has(identity)) return false;

    seen.add(identity);
    return true;
  });

  return {
    currency: data.currency || 'usd',

    summary: {
      totalEarnings: centsToDollars(summary.totalEarningsCents),
      cleaningEarnings: centsToDollars(summary.cleaningEarningsCents),
      replacementCompensation: centsToDollars(
        summary.replacementCompensationCents
      ),
      pendingApproval: centsToDollars(summary.pendingApprovalCents),
      pendingFunding: centsToDollars(summary.pendingFundingCents),
      availableForTransfer: centsToDollars(
        summary.availableForTransferCents
      ),
      processingTransfer: centsToDollars(
        summary.processingTransferCents
      ),
      transferred: centsToDollars(summary.transferredCents),
      voided: centsToDollars(summary.voidedCents),
      reversed: centsToDollars(summary.reversedCents),
    },

    periodBreakdown: {
      week: {
        cleaning: centsToDollars(breakdown.week?.cleaningCents),
        compensation: centsToDollars(breakdown.week?.compensationCents),
        total: centsToDollars(breakdown.week?.totalCents),
      },
      month: {
        cleaning: centsToDollars(breakdown.month?.cleaningCents),
        compensation: centsToDollars(breakdown.month?.compensationCents),
        total: centsToDollars(breakdown.month?.totalCents),
      },
      quarter: {
        cleaning: centsToDollars(breakdown.quarter?.cleaningCents),
        compensation: centsToDollars(breakdown.quarter?.compensationCents),
        total: centsToDollars(breakdown.quarter?.totalCents),
      },
      year: {
        cleaning: centsToDollars(breakdown.year?.cleaningCents),
        compensation: centsToDollars(breakdown.year?.compensationCents),
        total: centsToDollars(breakdown.year?.totalCents),
      },
    },

    transactions: uniqueTransactions,

    pagination: {
      limit: Number(data.pagination?.limit || 50),
      skip: Number(data.pagination?.skip || 0),
      totalRecords: Number(
        data.pagination?.totalRecords ?? uniqueTransactions.length
      ),
      hasMore: Boolean(data.pagination?.hasMore),
    },

    averageRating: Number(data.averageRating || 0),

    performance: {
      jobsCompleted: Number(data.performance?.jobsCompleted || 0),
      repeatClients: Number(data.performance?.repeatClients || 0),
      cancellationRate: Number(data.performance?.cancellationRate || 0),
      responseTime: Number(data.performance?.responseTime || 0),
      acceptanceRate: Number(data.performance?.acceptanceRate || 0),
    },

    cleanerInfo: {
      name: data.cleanerInfo?.name || 'Cleaner',
      avatar: data.cleanerInfo?.avatar || '',
      badges: Array.isArray(data.cleanerInfo?.badges)
        ? data.cleanerInfo.badges
        : [],
      rankingScore: Number(data.cleanerInfo?.rankingScore || 0),
    },
  };
};

const Earnings = () => {
  const navigation = useNavigation();

  const {
    currentUserId,
    currency,
    currentUser,
  } = useContext(AuthContext);

  const { theme, isDark } = useTheme();

  const styles = useMemo(
    () => createStyles(theme, isDark),
    [theme, isDark]
  );

  const [selectedPeriod, setSelectedPeriod] = useState('week');

  const [earningsData, setEarningsData] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // All hooks are declared inside the component.
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const hasLoadedRef = useRef(false);

  const formatCurrency = useCallback(
    amount =>
      formatAmountWithSymbol(
        Number(amount || 0),
        currency || earningsData?.currency || 'usd'
      ),
    [currency, earningsData?.currency]
  );

  // Fetch earnings without depending on earningsData.
  // This keeps useFocusEffect stable and prevents repeated requests.
  const fetchEarnings = useCallback(
    async ({ refresh = false } = {}) => {
      if (!currentUserId) {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
        return;
      }

      const requestId = ++requestIdRef.current;

      if (refresh) {
        setRefreshing(true);
      } else if (!hasLoadedRef.current) {
        setLoading(true);
      }

      setErrorMessage('');

      try {
        const response = await userService.getCleanerEarnings(currentUserId);
        const normalized = normalizeApiResponse(response);

        // Ignore responses from requests that are no longer current.
        if (
          !mountedRef.current ||
          requestId !== requestIdRef.current
        ) {
          return;
        }

        hasLoadedRef.current = true;
        setEarningsData(normalized);
      } catch (error) {
        console.error(
          '[EARNINGS] Failed to load:',
          error?.response?.data || error?.message || error
        );

        if (
          mountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setErrorMessage(
            error?.response?.data?.detail ||
            error?.response?.data?.message ||
            error?.message ||
            'We could not load your earnings. Please try again.'
          );
        }
      } finally {
        if (
          mountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [currentUserId]
  );

  // Fetch once when the screen becomes active.
  // fetchEarnings has no earningsData dependency, so a state update
  // will not recreate this callback and restart the focus effect.
  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;

      fetchEarnings();

      return () => {
        mountedRef.current = false;

        // Invalidate any request still in progress.
        requestIdRef.current += 1;
      };
    }, [fetchEarnings])
  );

  const onRefresh = useCallback(() => {
    fetchEarnings({ refresh: true });
  }, [fetchEarnings]);

  const summary = earningsData?.summary;

  const selectedBreakdown =
    earningsData?.periodBreakdown?.[selectedPeriod] || {
      cleaning: 0,
      compensation: 0,
      total: 0,
    };

  const transactions = earningsData?.transactions || [];

  const cleanerName =
    earningsData?.cleanerInfo?.name ||
    `${currentUser?.firstname || ''} ${
      currentUser?.lastname || ''
    }`.trim() ||
    'Cleaner';

  const avatar =
    earningsData?.cleanerInfo?.avatar ||
    currentUser?.avatar ||
    '';

  const badges = earningsData?.cleanerInfo?.badges || [];

  const openTransaction = transaction => {
    setSelectedTransaction(transaction);
    setModalVisible(true);
  };

  const closeTransaction = () => {
    setModalVisible(false);
    setSelectedTransaction(null);
  };

  const navigateTo = route => {
    if (route) navigation.navigate(route);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        {avatar ? (
          <Image
            source={{ uri: avatar }}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <MaterialCommunityIcons
              name="account"
              size={24}
              color={theme.text.inverse}
            />
          </View>
        )}

        <View style={styles.headerText}>
          <AppText variant="caption" style={styles.welcomeText}>
            {tSafe('earnings_welcome', 'Your financial overview')}
          </AppText>

          <AppText
            variant="title"
            style={styles.name}
            numberOfLines={1}
          >
            {cleanerName}
          </AppText>

          <AppText variant="caption" style={styles.ranking}>
            {tSafe('ranking_label', 'Ranking: {score}', {
              score: Number(
                earningsData?.cleanerInfo?.rankingScore || 0
              ).toFixed(1),
            })}
          </AppText>
        </View>
      </View>

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={onRefresh}
        accessibilityRole="button"
        accessibilityLabel="Refresh earnings"
      >
        <MaterialCommunityIcons
          name="refresh"
          size={21}
          color={theme.icon.active}
        />
      </TouchableOpacity>
    </View>
  );

  const renderError = () => (
    <View style={styles.errorCard}>
      <MaterialCommunityIcons
        name="alert-circle-outline"
        size={32}
        color={theme.status.error}
      />

      <AppText variant="body" style={styles.errorTitle}>
        Unable to load earnings
      </AppText>

      <AppText variant="caption" style={styles.errorText}>
        {errorMessage}
      </AppText>

      <TouchableOpacity
        style={styles.retryButton}
        onPress={onRefresh}
      >
        <AppText style={styles.retryButtonText}>
          Try Again
        </AppText>
      </TouchableOpacity>
    </View>
  );

  const renderPeriodSelector = () => (
    <View style={styles.periodContainer}>
      <View style={styles.sectionHeading}>
        <AppText variant="title" style={styles.sectionTitle}>
          Earnings Overview
        </AppText>

        <AppText variant="caption" style={styles.mutedText}>
          Select a period
        </AppText>
      </View>

      <View style={styles.periodSelector}>
        {PERIODS.map(period => {
          const active = selectedPeriod === period.id;

          return (
            <TouchableOpacity
              key={period.id}
              style={[
                styles.periodButton,
                active && styles.periodButtonActive,
              ]}
              onPress={() => setSelectedPeriod(period.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <AppText
                style={[
                  styles.periodText,
                  active && styles.periodTextActive,
                ]}
              >
                {tSafe(`period_${period.id}`, period.label)}
              </AppText>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderMainEarnings = () => (
    <View style={styles.mainCard}>
      <View style={styles.mainCardTop}>
        <View>
          <AppText variant="caption" style={styles.mainCardLabel}>
            {tSafe('period_earnings', 'Earnings this period')}
          </AppText>

          <AppText variant="title" style={styles.mainAmount}>
            {formatCurrency(selectedBreakdown.total)}
          </AppText>
        </View>

        <View style={styles.mainCardIcon}>
          <MaterialCommunityIcons
            name="chart-line"
            size={25}
            color="#FFFFFF"
          />
        </View>
      </View>

      <View style={styles.mainDivider} />

      <View style={styles.breakdownRow}>
        <View style={styles.breakdownItem}>
          <View style={styles.breakdownLabelRow}>
            <View style={styles.greenDot} />
            <AppText style={styles.mainBreakdownLabel}>
              Cleaning
            </AppText>
          </View>

          <AppText style={styles.mainBreakdownAmount}>
            {formatCurrency(selectedBreakdown.cleaning)}
          </AppText>
        </View>

        <View style={styles.breakdownItem}>
          <View style={styles.breakdownLabelRow}>
            <View style={styles.blueDot} />
            <AppText style={styles.mainBreakdownLabel}>
              Compensation
            </AppText>
          </View>

          <AppText style={styles.mainBreakdownAmount}>
            {formatCurrency(selectedBreakdown.compensation)}
          </AppText>
        </View>
      </View>
    </View>
  );

  const renderBalanceCards = () => (
    <View style={styles.balanceSection}>
      <View style={styles.sectionHeading}>
        <AppText variant="title" style={styles.sectionTitle}>
          Earnings Balances
        </AppText>
      </View>

      <View style={styles.balanceGrid}>
        <BalanceCard
          title="Available for Transfer"
          amount={summary?.availableForTransfer}
          formatCurrency={formatCurrency}
          icon="wallet-outline"
          color={theme.status.success}
          styles={styles}
        />

        <BalanceCard
          title="Transferred"
          amount={summary?.transferred}
          formatCurrency={formatCurrency}
          icon="bank-transfer"
          color={theme.status.info}
          styles={styles}
        />

        <BalanceCard
          title="Pending Approval"
          amount={summary?.pendingApproval}
          formatCurrency={formatCurrency}
          icon="clock-outline"
          color={theme.status.warning}
          styles={styles}
        />

        <BalanceCard
          title="Pending Funding"
          amount={summary?.pendingFunding}
          formatCurrency={formatCurrency}
          icon="cash"
          color={theme.status.warning}
          styles={styles}
        />
      </View>

      <View style={styles.processingCard}>
        <View style={styles.processingIcon}>
          <MaterialCommunityIcons
            name="progress-clock"
            size={21}
            color={theme.status.info}
          />
        </View>

        <View style={styles.processingText}>
          <AppText style={styles.processingTitle}>
            Processing Transfers
          </AppText>

          <AppText style={styles.processingSubtitle}>
            Transfers currently being processed
          </AppText>
        </View>

        <AppText style={styles.processingAmount}>
          {formatCurrency(summary?.processingTransfer)}
        </AppText>
      </View>
    </View>
  );

  const renderLifetimeEarnings = () => (
    <View style={styles.lifetimeCard}>
      <View style={styles.lifetimeHeader}>
        <View style={styles.lifetimeIcon}>
          <MaterialCommunityIcons
            name="trophy-outline"
            size={22}
            color={theme.status.warning}
          />
        </View>

        <View style={styles.lifetimeHeadingText}>
          <AppText style={styles.lifetimeTitle}>
            Lifetime Earnings
          </AppText>

          <AppText style={styles.lifetimeSubtitle}>
            Total recorded earnings
          </AppText>
        </View>
      </View>

      <AppText style={styles.lifetimeAmount}>
        {formatCurrency(summary?.totalEarnings)}
      </AppText>

      <View style={styles.lifetimeDivider} />

      <LifetimeRow
        label="Cleaning Earnings"
        amount={summary?.cleaningEarnings}
        formatCurrency={formatCurrency}
        color={theme.status.success}
        styles={styles}
      />

      <LifetimeRow
        label="Replacement Compensation"
        amount={summary?.replacementCompensation}
        formatCurrency={formatCurrency}
        color={theme.status.info}
        styles={styles}
      />

      <LifetimeRow
        label="Voided"
        amount={summary?.voided}
        formatCurrency={formatCurrency}
        color={theme.status.error}
        styles={styles}
      />

      <LifetimeRow
        label="Reversed"
        amount={summary?.reversed}
        formatCurrency={formatCurrency}
        color={theme.status.error}
        styles={styles}
      />
    </View>
  );

  const renderPerformance = () => {
    const performance = earningsData?.performance || {};

    const acceptanceRate =
      Number(performance.acceptanceRate || 0) * 100;

    const cancellationRate =
      Number(performance.cancellationRate || 0) * 100;

    return (
      <View style={styles.performanceSection}>
        <View style={styles.sectionHeading}>
          <AppText variant="title" style={styles.sectionTitle}>
            Performance
          </AppText>
        </View>

        <View style={styles.performanceGrid}>
          <PerformanceCard
            icon="broom"
            label="Jobs Completed"
            value={performance.jobsCompleted || 0}
            styles={styles}
            theme={theme}
          />

          <PerformanceCard
            icon="account-group-outline"
            label="Repeat Clients"
            value={performance.repeatClients || 0}
            styles={styles}
            theme={theme}
          />

          <PerformanceCard
            icon="star-outline"
            label="Average Rating"
            value={Number(
              earningsData?.averageRating || 0
            ).toFixed(1)}
            styles={styles}
            theme={theme}
          />

          <PerformanceCard
            icon="clock-outline"
            label="Response Time"
            value={
              minutesToDuration(
                performance.responseTime
              ) || '0 min'
            }
            styles={styles}
            theme={theme}
          />

          <PerformanceCard
            icon="check-decagram-outline"
            label="Acceptance Rate"
            value={`${acceptanceRate.toFixed(0)}%`}
            styles={styles}
            theme={theme}
          />

          <PerformanceCard
            icon="cancel"
            label="Cancellation Rate"
            value={`${cancellationRate.toFixed(1)}%`}
            styles={styles}
            theme={theme}
          />
        </View>
      </View>
    );
  };

  const renderBadges = () => {
    if (!badges.length) return null;

    return (
      <View style={styles.badgesSection}>
        <AppText style={styles.badgesTitle}>
          Your Achievements
        </AppText>

        <View style={styles.badgesContainer}>
          {badges.map((badge, index) => (
            <View
              key={`${String(badge)}-${index}`}
              style={styles.badge}
            >
              <MaterialCommunityIcons
                name="medal-outline"
                size={15}
                color={theme.status.warning}
              />

              <AppText style={styles.badgeText}>
                {badge}
              </AppText>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderRecentTransactions = () => {
    const recent = transactions.slice(0, 5);

    return (
      <View style={styles.transactionsSection}>
        <View style={styles.sectionHeading}>
          <View>
            <AppText variant="title" style={styles.sectionTitle}>
              Recent Transactions
            </AppText>

            <AppText variant="caption" style={styles.mutedText}>
              Showing {recent.length} of{' '}
              {earningsData?.pagination?.totalRecords || 0} records
            </AppText>
          </View>

          <TouchableOpacity
            onPress={() =>
              navigateTo(ROUTES.cleaner_earning_detail_report)
            }
            style={styles.seeAllButton}
          >
            <AppText style={styles.seeAllText}>
              See All
            </AppText>

            <MaterialCommunityIcons
              name="chevron-right"
              size={18}
              color={theme.brand.primary}
            />
          </TouchableOpacity>
        </View>

        {recent.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={42}
              color={theme.icon.muted}
            />

            <AppText style={styles.emptyTitle}>
              No transactions yet
            </AppText>

            <AppText style={styles.emptySubtitle}>
              Your cleaning earnings and compensation will
              appear here when recorded.
            </AppText>
          </View>
        ) : (
          <View style={styles.transactionList}>
            {recent.map(transaction => {
              const isCompensation =
                getEarningType(transaction) ===
                'replacement_compensation';

              const status = getStatusInfo(transaction, theme);

              const amount = centsToDollars(
                transaction.amountCents
              );

              return (
                <TouchableOpacity
                  key={getTransactionIdentity(transaction)}
                  style={styles.transactionItem}
                  onPress={() => openTransaction(transaction)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.transactionIcon,
                      {
                        backgroundColor: isCompensation
                          ? `${theme.status.info}18`
                          : `${theme.status.success}18`,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={
                        isCompensation
                          ? 'cash-refund'
                          : 'broom'
                      }
                      size={22}
                      color={
                        isCompensation
                          ? theme.status.info
                          : theme.status.success
                      }
                    />
                  </View>

                  <View style={styles.transactionBody}>
                    <AppText
                      style={styles.transactionTitle}
                      numberOfLines={1}
                    >
                      {getEarningTypeLabel(transaction)}
                    </AppText>

                    <AppText style={styles.transactionDate}>
                      {formatDate(
                        getTransactionDate(transaction)
                      )}
                    </AppText>

                    <View style={styles.transactionStatus}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: status.color },
                        ]}
                      />

                      <AppText
                        style={[
                          styles.statusText,
                          { color: status.color },
                        ]}
                      >
                        {status.label}
                      </AppText>
                    </View>
                  </View>

                  <View style={styles.transactionRight}>
                    <AppText
                      style={[
                        styles.transactionAmount,
                        {
                          color: isCompensation
                            ? theme.status.info
                            : theme.text.primary,
                        },
                      ]}
                    >
                      {formatCurrency(amount)}
                    </AppText>

                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={20}
                      color={theme.icon.muted}
                    />
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  const renderQuickActions = () => (
    <View style={styles.quickActions}>
      <QuickAction
        icon="chart-box-outline"
        label="Detailed Reports"
        onPress={() =>
          navigateTo(ROUTES.cleaner_earning_detail_report)
        }
        styles={styles}
        theme={theme}
      />

      <QuickAction
        icon="bank-outline"
        label="Payout Settings"
        onPress={() =>
          navigateTo(ROUTES.cleaner_payout_settings)
        }
        styles={styles}
        theme={theme}
      />

      <QuickAction
        icon="file-document-outline"
        label="Tax Documents"
        onPress={() =>
          navigateTo(ROUTES.cleaner_tax_document)
        }
        styles={styles}
        theme={theme}
      />
    </View>
  );

  const renderTransactionModal = () => {
    if (!selectedTransaction) return null;

    const transaction = selectedTransaction;

    const isCompensation =
      getEarningType(transaction) ===
      'replacement_compensation';

    const status = getStatusInfo(transaction, theme);

    const amount = centsToDollars(
      transaction.amountCents
    );

    return (
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeTransaction}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={closeTransaction}
        >
          <Pressable
            style={styles.modalContainer}
            onPress={event => event.stopPropagation()}
          >
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderText}>
                <AppText style={styles.modalTitle}>
                  Transaction Details
                </AppText>

                <AppText style={styles.modalSubtitle}>
                  {getEarningTypeLabel(transaction)}
                </AppText>
              </View>

              <TouchableOpacity
                onPress={closeTransaction}
                style={styles.modalClose}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color={theme.icon.default}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalContent}
            >
              <View style={styles.modalAmountCard}>
                <AppText style={styles.modalAmountLabel}>
                  Transaction Amount
                </AppText>

                <AppText style={styles.modalAmount}>
                  {formatCurrency(amount)}
                </AppText>

                <View
                  style={[
                    styles.modalStatusBadge,
                    { backgroundColor: `${status.color}18` },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={status.icon}
                    size={15}
                    color={status.color}
                  />

                  <AppText
                    style={[
                      styles.modalStatusText,
                      { color: status.color },
                    ]}
                  >
                    {status.label}
                  </AppText>
                </View>
              </View>

              <View style={styles.modalSection}>
                <AppText style={styles.modalSectionTitle}>
                  Transaction Information
                </AppText>

                <DetailRow
                  label="Earning Type"
                  value={getEarningTypeLabel(transaction)}
                  styles={styles}
                />

                <DetailRow
                  label="Date Recorded"
                  value={formatDateTime(
                    getTransactionDate(transaction)
                  )}
                  styles={styles}
                />

                <DetailRow
                  label="Approval Status"
                  value={transaction.approvalStatus || 'Not provided'}
                  styles={styles}
                />

                <DetailRow
                  label="Funding Status"
                  value={transaction.fundingStatus || 'Not provided'}
                  styles={styles}
                />

                <DetailRow
                  label="Transfer Status"
                  value={transaction.transferStatus || 'Not provided'}
                  styles={styles}
                />

                {transaction.approvalSource ? (
                  <DetailRow
                    label="Approval Source"
                    value={transaction.approvalSource}
                    styles={styles}
                  />
                ) : null}

                {transaction.approvalReason ? (
                  <DetailRow
                    label="Approval Reason"
                    value={transaction.approvalReason}
                    styles={styles}
                  />
                ) : null}
              </View>

              <View style={styles.modalSection}>
                <AppText style={styles.modalSectionTitle}>
                  Amount Breakdown
                </AppText>

                <DetailRow
                  label="Gross Amount"
                  value={formatCurrency(
                    centsToDollars(
                      transaction.grossAmountCents
                    )
                  )}
                  styles={styles}
                />

                <DetailRow
                  label="Platform Fee"
                  value={formatCurrency(
                    centsToDollars(
                      transaction.platformFeeCents
                    )
                  )}
                  styles={styles}
                />

                <DetailRow
                  label="Net Earning"
                  value={formatCurrency(amount)}
                  styles={styles}
                />
              </View>

              {isCompensation ? (
                <View style={styles.modalSection}>
                  <AppText style={styles.modalSectionTitle}>
                    Replacement Information
                  </AppText>

                  <DetailRow
                    label="Compensation Authorization"
                    value={
                      transaction.compensationAuthorizationReference ||
                      'Not provided'
                    }
                    styles={styles}
                  />

                  <DetailRow
                    label="Authorization"
                    value={
                      transaction.compensationAuthorized === null
                        ? 'Not provided'
                        : transaction.compensationAuthorized
                          ? 'Authorized'
                          : 'Not authorized'
                    }
                    styles={styles}
                  />
                </View>
              ) : null}

              <View style={styles.modalSection}>
                <AppText style={styles.modalSectionTitle}>
                  References
                </AppText>

                <DetailRow
                  label="Schedule ID"
                  value={transaction.scheduleId || 'Not provided'}
                  styles={styles}
                />

                <DetailRow
                  label="Assignment ID"
                  value={transaction.assignmentId || 'Not provided'}
                  styles={styles}
                />

                <DetailRow
                  label="Payment Intent"
                  value={transaction.paymentIntentId || 'Not provided'}
                  styles={styles}
                />

                <DetailRow
                  label="Stripe Transfer"
                  value={transaction.stripeTransferId || 'Not provided'}
                  styles={styles}
                />
              </View>

              <View style={styles.modalNote}>
                <MaterialCommunityIcons
                  name="information-outline"
                  size={19}
                  color={theme.status.info}
                />

                <AppText style={styles.modalNoteText}>
                  A successful Stripe transfer means funds were
                  transferred to the cleaner's connected Stripe
                  account. It does not by itself confirm that the
                  bank deposit has arrived.
                </AppText>
              </View>

              <TouchableOpacity
                style={styles.modalDoneButton}
                onPress={closeTransaction}
              >
                <AppText style={styles.modalDoneText}>
                  Close
                </AppText>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  if (loading && !earningsData) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />

        <AppText style={styles.loadingText}>
          Loading your earnings...
        </AppText>
      </SafeAreaView>
    );
  }

  if (!earningsData && errorMessage) {
    return (
      <SafeAreaView style={styles.screen}>
        {renderHeader()}
        {renderError()}
      </SafeAreaView>
    );
  }

  if (!earningsData) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator
          size="large"
          color={theme.brand.primary}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.brand.primary}
            colors={[theme.brand.primary]}
          />
        }
      >
        {errorMessage ? (
          <View style={styles.inlineError}>
            <MaterialCommunityIcons
              name="alert-outline"
              size={17}
              color={theme.status.error}
            />

            <AppText style={styles.inlineErrorText}>
              Your latest refresh failed. Displaying the last
              successfully loaded data.
            </AppText>
          </View>
        ) : null}

        {renderPeriodSelector()}
        {renderMainEarnings()}
        {renderBalanceCards()}
        {renderLifetimeEarnings()}
        {renderPerformance()}
        {renderBadges()}
        {renderRecentTransactions()}
        {renderQuickActions()}

        <View style={styles.footer}>
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={17}
            color={theme.icon.muted}
          />

          <AppText style={styles.footerText}>
            Earnings information is based on recorded ledger
            transactions.
          </AppText>
        </View>
      </ScrollView>

      {renderTransactionModal()}
    </SafeAreaView>
  );
};

// ============================================================
// REUSABLE COMPONENTS
// ============================================================

const BalanceCard = ({
  title,
  amount,
  formatCurrency,
  icon,
  color,
  styles,
}) => (
  <View style={styles.balanceCard}>
    <View
      style={[
        styles.balanceIcon,
        { backgroundColor: `${color}18` },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={color}
      />
    </View>

    <AppText style={styles.balanceTitle}>
      {title}
    </AppText>

    <AppText style={styles.balanceAmount}>
      {formatCurrency(amount)}
    </AppText>
  </View>
);

const LifetimeRow = ({
  label,
  amount,
  formatCurrency,
  color,
  styles,
}) => (
  <View style={styles.lifetimeRow}>
    <View style={styles.lifetimeLabelContainer}>
      <View
        style={[
          styles.lifetimeDot,
          { backgroundColor: color },
        ]}
      />

      <AppText style={styles.lifetimeRowLabel}>
        {label}
      </AppText>
    </View>

    <AppText style={styles.lifetimeRowAmount}>
      {formatCurrency(amount)}
    </AppText>
  </View>
);

const PerformanceCard = ({
  icon,
  label,
  value,
  theme,
  styles,
}) => (
  <View style={styles.performanceCard}>
    <MaterialCommunityIcons
      name={icon}
      size={23}
      color={theme.brand.primary}
    />

    <AppText style={styles.performanceValue}>
      {value}
    </AppText>

    <AppText style={styles.performanceLabel}>
      {label}
    </AppText>
  </View>
);

const QuickAction = ({
  icon,
  label,
  onPress,
  theme,
  styles,
}) => (
  <TouchableOpacity
    style={styles.quickAction}
    onPress={onPress}
    activeOpacity={0.75}
  >
    <View style={styles.quickActionIcon}>
      <MaterialCommunityIcons
        name={icon}
        size={23}
        color={theme.brand.primary}
      />
    </View>

    <AppText style={styles.quickActionLabel}>
      {label}
    </AppText>
  </TouchableOpacity>
);

const DetailRow = ({ label, value, styles }) => (
  <View style={styles.detailRow}>
    <AppText style={styles.detailLabel}>
      {label}
    </AppText>

    <AppText style={styles.detailValue}>
      {String(value)}
    </AppText>
  </View>
);

// ============================================================
// THEME-AWARE STYLES
// ============================================================

const createStyles = (theme, isDark) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    loadingScreen: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.background.default,
    },

    loadingText: {
      marginTop: 14,
      color: theme.text.secondary,
      fontSize: 14,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 17,
      backgroundColor: theme.surface.default,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },

    headerLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },

    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      marginRight: 12,
    },

    avatarPlaceholder: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },

    headerText: {
      flex: 1,
    },

    welcomeText: {
      color: theme.text.secondary,
      fontSize: 11,
      marginBottom: 3,
    },

    name: {
      color: theme.text.primary,
      fontSize: 18,
      fontWeight: '700',
    },

    ranking: {
      color: theme.text.muted,
      fontSize: 11,
      marginTop: 3,
    },

    refreshButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.surface.elevated,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.border.default,
      marginLeft: 10,
    },

    scrollView: {
      flex: 1,
    },

    content: {
      padding: 16,
      paddingBottom: 40,
    },

    sectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 13,
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.text.primary,
    },

    mutedText: {
      fontSize: 12,
      color: theme.text.muted,
    },

    periodContainer: {
      marginBottom: 16,
    },

    periodSelector: {
      flexDirection: 'row',
      padding: 4,
      borderRadius: 13,
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    periodButton: {
      flex: 1,
      paddingVertical: 11,
      alignItems: 'center',
      borderRadius: 10,
    },

    periodButtonActive: {
      backgroundColor: theme.brand.primary,
    },

    periodText: {
      color: theme.text.secondary,
      fontSize: 12,
      fontWeight: '600',
    },

    periodTextActive: {
      color: theme.text.inverse,
    },

    mainCard: {
      backgroundColor: theme.brand.primary,
      borderRadius: 20,
      padding: 20,
      marginBottom: 22,
    },

    mainCardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    mainCardLabel: {
      color: '#FFFFFF',
      opacity: 0.85,
      fontSize: 13,
      marginBottom: 7,
    },

    mainAmount: {
      color: '#FFFFFF',
      fontSize: 33,
      fontWeight: '800',
      lineHeight:37
    },

    mainCardIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    mainDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.25)',
      marginVertical: 18,
    },

    breakdownRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 14,
    },

    breakdownItem: {
      flex: 1,
    },

    breakdownLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 7,
    },

    greenDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A8F0C0',
      marginRight: 7,
    },

    blueDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A8D9FF',
      marginRight: 7,
    },

    mainBreakdownLabel: {
      color: '#FFFFFF',
      fontSize: 12,
      opacity: 0.85,
    },

    mainBreakdownAmount: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },

    balanceSection: {
      marginBottom: 24,
    },

    balanceGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 11,
    },

    balanceCard: {
      width: '48%',
      flexGrow: 1,
      backgroundColor: theme.card.background,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: theme.card.border,
      padding: 15,
      minHeight: 132,
    },

    balanceIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },

    balanceTitle: {
      color: theme.text.secondary,
      fontSize: 12,
      minHeight: 30,
    },

    balanceAmount: {
      color: theme.text.primary,
      fontSize: 19,
      fontWeight: '800',
      marginTop: 5,
    },

    processingCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.elevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: 14,
      marginTop: 12,
    },

    processingIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: `${theme.status.info}18`,
      justifyContent: 'center',
      alignItems: 'center',
    },

    processingText: {
      flex: 1,
      marginLeft: 11,
    },

    processingTitle: {
      color: theme.text.primary,
      fontWeight: '600',
      fontSize: 13,
    },

    processingSubtitle: {
      color: theme.text.muted,
      fontSize: 11,
      marginTop: 3,
    },

    processingAmount: {
      color: theme.text.primary,
      fontWeight: '700',
      fontSize: 15,
      marginLeft: 8,
    },

    lifetimeCard: {
      backgroundColor: theme.card.background,
      borderWidth: 1,
      borderColor: theme.card.border,
      borderRadius: 18,
      padding: 18,
      marginBottom: 24,
    },

    lifetimeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    lifetimeIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: `${theme.status.warning}18`,
      justifyContent: 'center',
      alignItems: 'center',
    },

    lifetimeHeadingText: {
      marginLeft: 11,
    },

    lifetimeTitle: {
      color: theme.text.primary,
      fontSize: 15,
      fontWeight: '700',
    },

    lifetimeSubtitle: {
      color: theme.text.muted,
      fontSize: 11,
      marginTop: 3,
    },

    lifetimeAmount: {
      color: theme.text.primary,
      fontSize: 30,
      fontWeight: '800',
      marginTop: 17,
      lineHeight:37
    },

    lifetimeDivider: {
      height: 1,
      backgroundColor: theme.divider,
      marginVertical: 16,
    },

    lifetimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 13,
    },

    lifetimeLabelContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
    },

    lifetimeDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 9,
    },

    lifetimeRowLabel: {
      color: theme.text.secondary,
      fontSize: 12,
    },

    lifetimeRowAmount: {
      color: theme.text.primary,
      fontSize: 13,
      fontWeight: '700',
    },

    performanceSection: {
      marginBottom: 24,
    },

    performanceGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 11,
    },

    performanceCard: {
      width: '48%',
      flexGrow: 1,
      backgroundColor: theme.card.background,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: theme.card.border,
      padding: 15,
      minHeight: 112,
    },

    performanceValue: {
      color: theme.text.primary,
      fontSize: 21,
      fontWeight: '800',
      marginTop: 10,
    },

    performanceLabel: {
      color: theme.text.secondary,
      fontSize: 11,
      marginTop: 4,
    },

    badgesSection: {
      marginBottom: 24,
    },

    badgesTitle: {
      color: theme.text.primary,
      fontSize: 15,
      fontWeight: '700',
      marginBottom: 12,
    },

    badgesContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },

    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.elevated,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: 11,
      paddingVertical: 8,
      gap: 6,
    },

    badgeText: {
      color: theme.text.secondary,
      fontSize: 11,
      fontWeight: '600',
    },

    transactionsSection: {
      marginBottom: 24,
    },

    seeAllButton: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    seeAllText: {
      color: theme.brand.primary,
      fontSize: 12,
      fontWeight: '700',
    },

    transactionList: {
      backgroundColor: theme.card.background,
      borderWidth: 1,
      borderColor: theme.card.border,
      borderRadius: 17,
      paddingHorizontal: 14,
    },

    transactionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },

    transactionIcon: {
      width: 43,
      height: 43,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 11,
    },

    transactionBody: {
      flex: 1,
      minWidth: 0,
    },

    transactionTitle: {
      color: theme.text.primary,
      fontSize: 13,
      fontWeight: '700',
    },

    transactionDate: {
      color: theme.text.muted,
      fontSize: 11,
      marginTop: 4,
    },

    transactionStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 6,
    },

    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      marginRight: 6,
    },

    statusText: {
      fontSize: 10,
      fontWeight: '600',
    },

    transactionRight: {
      alignItems: 'flex-end',
      justifyContent: 'center',
      marginLeft: 8,
    },

    transactionAmount: {
      fontSize: 14,
      fontWeight: '800',
      marginBottom: 5,
    },

    emptyCard: {
      alignItems: 'center',
      backgroundColor: theme.card.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.card.border,
      padding: 30,
    },

    emptyTitle: {
      color: theme.text.primary,
      fontSize: 15,
      fontWeight: '700',
      marginTop: 12,
    },

    emptySubtitle: {
      color: theme.text.secondary,
      fontSize: 12,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 18,
    },

    quickActions: {
      flexDirection: 'row',
      gap: 9,
      marginBottom: 24,
    },

    quickAction: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 15,
      paddingHorizontal: 5,
      backgroundColor: theme.card.background,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    quickActionIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: theme.surface.elevated,
      alignItems: 'center',
      justifyContent: 'center',
    },

    quickActionLabel: {
      color: theme.text.secondary,
      fontSize: 10,
      fontWeight: '600',
      textAlign: 'center',
      marginTop: 9,
    },

    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 10,
    },

    footerText: {
      color: theme.text.muted,
      fontSize: 10,
      textAlign: 'center',
      flexShrink: 1,
    },

    errorCard: {
      margin: 18,
      padding: 22,
      borderRadius: 16,
      backgroundColor: theme.card.background,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    errorTitle: {
      color: theme.text.primary,
      fontWeight: '700',
      marginTop: 12,
    },

    errorText: {
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: 7,
      lineHeight: 19,
    },

    retryButton: {
      backgroundColor: theme.brand.primary,
      borderRadius: 10,
      paddingHorizontal: 22,
      paddingVertical: 11,
      marginTop: 17,
    },

    retryButtonText: {
      color: theme.text.inverse,
      fontWeight: '700',
    },

    inlineError: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 12,
      borderRadius: 11,
      backgroundColor: `${theme.status.error}12`,
      marginBottom: 15,
      gap: 8,
    },

    inlineErrorText: {
      flex: 1,
      color: theme.text.secondary,
      fontSize: 11,
    },

    modalOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0,0,0,0.58)',
    },

    modalContainer: {
      maxHeight: SCREEN_HEIGHT * 0.88,
      backgroundColor: theme.surface.elevated,
      borderTopLeftRadius: 25,
      borderTopRightRadius: 25,
      paddingHorizontal: 20,
      paddingBottom: 25,
    },

    modalHandle: {
      width: 42,
      height: 4,
      borderRadius: 3,
      backgroundColor: theme.border.strong,
      alignSelf: 'center',
      marginTop: 12,
      marginBottom: 17,
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 15,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },

    modalHeaderText: {
      flex: 1,
    },

    modalTitle: {
      color: theme.text.primary,
      fontSize: 18,
      fontWeight: '800',
    },

    modalSubtitle: {
      color: theme.text.secondary,
      fontSize: 12,
      marginTop: 4,
    },

    modalClose: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.selected,
      alignItems: 'center',
      justifyContent: 'center',
    },

    modalContent: {
      paddingBottom: 20,
    },

    modalAmountCard: {
      alignItems: 'center',
      paddingVertical: 22,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },

    modalAmountLabel: {
      color: theme.text.secondary,
      fontSize: 12,
    },

    modalAmount: {
      color: theme.text.primary,
      fontSize: 32,
      fontWeight: '800',
      marginTop: 7,
      lineHeight:37
    },

    modalStatusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 7,
      marginTop: 12,
      gap: 6,
    },

    modalStatusText: {
      fontSize: 11,
      fontWeight: '700',
    },

    modalSection: {
      marginTop: 22,
    },

    modalSectionTitle: {
      color: theme.text.primary,
      fontSize: 14,
      fontWeight: '800',
      marginBottom: 13,
    },

    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
      gap: 15,
    },

    detailLabel: {
      flex: 1,
      color: theme.text.secondary,
      fontSize: 12,
    },

    detailValue: {
      flex: 1,
      color: theme.text.primary,
      fontSize: 12,
      fontWeight: '600',
      textAlign: 'right',
    },

    modalNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      backgroundColor: `${theme.status.info}12`,
      borderRadius: 12,
      padding: 13,
      marginTop: 20,
    },

    modalNoteText: {
      flex: 1,
      color: theme.text.secondary,
      fontSize: 11,
      lineHeight: 17,
    },

    modalDoneButton: {
      backgroundColor: theme.brand.primary,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 20,
    },

    modalDoneText: {
      color: theme.text.inverse,
      fontWeight: '700',
      fontSize: 14,
    },
  });

export default Earnings;

