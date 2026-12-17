// // screens/cleaner/EarningsDetailReport.js
// import React, {
//   useCallback,
//   useMemo,
//   useState,
//   useContext,
// } from 'react';

// import {
//   View,
//   StyleSheet,
//   SafeAreaView,
//   ScrollView,
//   TouchableOpacity,
//   ActivityIndicator,
//   RefreshControl,
// } from 'react-native';

// import MaterialCommunityIcons from
//   'react-native-vector-icons/MaterialCommunityIcons';

// import {
//   useFocusEffect,
//   useNavigation,
// } from '@react-navigation/native';

// import userService from
//   '../../../services/connection/userService';

// import { AuthContext } from
//   '../../../context/AuthContext';

// import {
//   formatAmountWithSymbol,
// } from '../../../utils/formatAmountWithSymbol';

// import { tSafe } from '../../../utils/tSafe';

// import { useTheme } from '../../../theme';
// import AppText from '../../../ui/AppText';

// // =============================================================
// // PAYMENT IDENTITY
// //
// // Stable key used for deduplication and as the React key.
// // Matches the identity helper used by Earnings and
// // PaymentsHistoryCleaner so every payment screen dedupes
// // the same record the same way.
// // =============================================================

// const getPaymentIdentity = (payment) => {
//   if (!payment || typeof payment !== 'object') {
//     return 'unknown';
//   }

//   if (payment.paymentIntentId) {
//     return `intent:${payment.paymentIntentId}`;
//   }

//   if (payment._id) {
//     return `_id:${payment._id}`;
//   }

//   if (payment.id) {
//     return `id:${payment.id}`;
//   }

//   return [
//     payment.type || payment.service || 'payment',
//     payment.replacementRequestId || '',
//     payment.scheduleId || '',
//     payment.date || '',
//     payment.amount ?? '',
//     payment.client || '',
//     payment.property_name || payment.apartment_name || '',
//   ].join('|');
// };

// const EarningsDetailReport = () => {
//   const navigation = useNavigation();

//   const {
//     currentUserId,
//     currency,
//   } = useContext(AuthContext);

//   const { theme } = useTheme();

//   const styles = useMemo(
//     () => createStyles(theme),
//     [theme]
//   );

//   const [loading, setLoading] =
//     useState(true);

//   const [refreshing, setRefreshing] =
//     useState(false);

//   const [earningsData, setEarningsData] =
//     useState(null);

//   const [selectedPeriod, setSelectedPeriod] =
//     useState('month');

//   const fetchReport = async () => {
//     try {
//       setLoading(true);

//       const response =
//         await userService.getCleanerEarnings(
//           currentUserId
//         );

//       setEarningsData(
//         response?.data ||
//           response ||
//           {}
//       );
//     } catch (error) {
//       console.error(
//         'Error fetching earnings report:',
//         error
//       );
//     } finally {
//       setLoading(false);
//       setRefreshing(false);
//     }
//   };

//   useFocusEffect(
//     useCallback(() => {
//       if (currentUserId) {
//         fetchReport();
//       }
//     }, [currentUserId])
//   );

//   const handleRefresh = () => {
//     setRefreshing(true);
//     fetchReport();
//   };

//   const getEarningType = (item) => {
//     if (
//       item?.type ===
//         'replacement_compensation' ||
//       item?.service ===
//         'Replacement Compensation'
//     ) {
//       return 'replacement_compensation';
//     }

//     return 'completed_cleaning';
//   };

//   const getSourceLabel = (source) => {
//     switch (source) {
//       case 'ical':
//       case 'ical_date_change':
//         return tSafe(
//           'source_ical_schedule_change',
//           'iCal Schedule Change'
//         );

//       case 'manual_schedule_change':
//       case 'host_manual':
//         return tSafe(
//           'source_manual_schedule_change',
//           'Manual Schedule Change'
//         );

//       case 'cleaner_cancellation':
//         return tSafe(
//           'source_cleaner_cancellation',
//           'Cleaner Cancellation'
//         );

//       case 'host_removal':
//         return tSafe(
//           'source_host_cleaner_removal',
//           'Host Cleaner Removal'
//         );

//       default:
//         return source
//           ? source
//               .replace(/_/g, ' ')
//               .replace(/\b\w/g, (c) =>
//                 c.toUpperCase()
//               )
//           : tSafe('source_replacement', 'Replacement');
//     }
//   };

//   // -----------------------------------------------------------
//   // MERGED + DEDUPLICATED TRANSACTIONS
//   //
//   // The API can return the same payment in both
//   // recentPayments and replacementPayments (or twice in one
//   // array). Without deduplication the transaction list
//   // contains two items with the same _id, which produces
//   // the "two children with the same key" warning and can
//   // render duplicate rows.
//   // -----------------------------------------------------------

//   const allTransactions = useMemo(() => {
//     if (!earningsData) {
//       return [];
//     }

//     const completed =
//       Array.isArray(
//         earningsData.recentPayments
//       )
//         ? earningsData.recentPayments
//         : [];

//     const compensation =
//       Array.isArray(
//         earningsData.replacementPayments
//       )
//         ? earningsData.replacementPayments
//         : [];

//     const combined = [
//       ...completed.map((item) => ({
//         ...item,
//         type:
//           item.type ||
//           'completed_cleaning',
//       })),

//       ...compensation.map((item) => ({
//         ...item,
//         type:
//           item.type ||
//           'replacement_compensation',
//       })),
//     ];

//     const seen = new Set();
//     const deduped = [];

//     for (const item of combined) {
//       const identity =
//         getPaymentIdentity(item);

//       if (seen.has(identity)) {
//         if (__DEV__) {
//           console.warn(
//             '[EarningsDetailReport] Dropping duplicate transaction:',
//             identity
//           );
//         }
//         continue;
//       }

//       seen.add(identity);
//       deduped.push(item);
//     }

//     return deduped.sort(
//       (a, b) =>
//         new Date(b.date || 0) -
//         new Date(a.date || 0)
//     );
//   }, [earningsData]);

//   const periodAmount =
//     earningsData?.earningsBreakdown?.[
//       selectedPeriod
//     ] || 0;

//   const cleaningEarnings =
//     earningsData?.cleaningEarnings || 0;

//   const replacementCompensation =
//     earningsData?.replacementCompensation ||
//     0;

//   const completedJobs =
//     earningsData?.completedJobs || 0;

//   const averageEarningsPerJob =
//     earningsData?.averageEarningsPerJob ||
//     0;

//   const formatMoney = (value) =>
//     formatAmountWithSymbol(
//       Number(value || 0),
//       currency
//     );

//   if (loading) {
//     return (
//       <SafeAreaView
//         style={styles.safeArea}
//       >
//         <View style={styles.loading}>
//           <ActivityIndicator
//             size="large"
//             color={theme.brand.primary}
//           />

//           <AppText
//             style={styles.loadingText}
//           >
//             {tSafe(
//               'loading_detailed_report',
//               'Loading detailed report...'
//             )}
//           </AppText>
//         </View>
//       </SafeAreaView>
//     );
//   }

//   return (
//     <SafeAreaView
//       style={styles.safeArea}
//     >
//       <ScrollView
//         contentContainerStyle={
//           styles.container
//         }
//         refreshControl={
//           <RefreshControl
//             refreshing={refreshing}
//             onRefresh={handleRefresh}
//             tintColor={
//               theme.brand.primary
//             }
//             colors={[
//               theme.brand.primary,
//             ]}
//           />
//         }
//         showsVerticalScrollIndicator={
//           false
//         }
//       >
//         {/* HEADER */}

//         <View style={styles.header}>
//           <TouchableOpacity
//             style={styles.backButton}
//             onPress={() =>
//               navigation.goBack()
//             }
//           >
//             <MaterialCommunityIcons
//               name="arrow-left"
//               size={24}
//               color={
//                 theme.icon.default
//               }
//             />
//           </TouchableOpacity>

//           <View style={styles.flex}>
//             <AppText
//               style={styles.title}
//             >
//               {tSafe(
//                 'detail_report_title',
//                 'Detail Report'
//               )}
//             </AppText>

//             <AppText
//               style={styles.subtitle}
//             >
//               {tSafe(
//                 'detail_report_subtitle',
//                 'Earnings and compensation breakdown'
//               )}
//             </AppText>
//           </View>
//         </View>

//         {/* PERIOD */}

//         <View
//           style={styles.periodCard}
//         >
//           {[
//             ['week', tSafe('period_week', 'Week')],
//             ['month', tSafe('period_month', 'Month')],
//             ['quarter', tSafe('period_quarter', 'Quarter')],
//             ['year', tSafe('period_year', 'Year')],
//           ].map(
//             ([value, label]) => (
//               <TouchableOpacity
//                 key={value}
//                 style={[
//                   styles.periodButton,
//                   selectedPeriod ===
//                     value &&
//                     styles.periodButtonActive,
//                 ]}
//                 onPress={() =>
//                   setSelectedPeriod(
//                     value
//                   )
//                 }
//               >
//                 <AppText
//                   style={[
//                     styles.periodText,
//                     selectedPeriod ===
//                       value &&
//                       styles.periodTextActive,
//                   ]}
//                 >
//                   {label}
//                 </AppText>
//               </TouchableOpacity>
//             )
//           )}
//         </View>

//         {/* PERIOD TOTAL */}

//         <View
//           style={styles.totalCard}
//         >
//           <AppText
//             style={styles.totalLabel}
//           >
//             {selectedPeriod ===
//             'week'
//               ? tSafe('this_week', 'This Week')
//               : selectedPeriod ===
//                   'month'
//                 ? tSafe('this_month', 'This Month')
//                 : selectedPeriod ===
//                     'quarter'
//                   ? tSafe('this_quarter', 'This Quarter')
//                   : tSafe('this_year', 'This Year')}
//           </AppText>

//           <AppText
//             style={styles.totalAmount}
//           >
//             {formatMoney(periodAmount)}
//           </AppText>

//           <AppText
//             style={styles.totalSubtitle}
//           >
//             {tSafe(
//               'period_total_subtitle',
//               'Completed jobs + eligible compensation'
//             )}
//           </AppText>
//         </View>

//         {/* BREAKDOWN */}

//         <AppText
//           style={styles.sectionTitle}
//         >
//           {tSafe(
//             'earnings_breakdown',
//             'Earnings Breakdown'
//           )}
//         </AppText>

//         <View
//           style={styles.breakdownCard}
//         >
//           <BreakdownRow
//             icon="broom"
//             iconColor={
//               theme.status.success
//             }
//             iconBackground={
//               `${theme.status.success}18`
//             }
//             label={tSafe(
//               'completed_jobs',
//               'Completed Jobs'
//             )}
//             value={cleaningEarnings}
//             theme={theme}
//             styles={styles}
//             formatMoney={formatMoney}
//           />

//           <View
//             style={styles.divider}
//           />

//           <BreakdownRow
//             icon="cash-plus"
//             iconColor={
//               theme.status.info
//             }
//             iconBackground={
//               `${theme.status.info}18`
//             }
//             label={tSafe(
//               'replacement_compensation',
//               'Replacement Compensation'
//             )}
//             value={
//               replacementCompensation
//             }
//             theme={theme}
//             styles={styles}
//             formatMoney={formatMoney}
//           />

//           <View
//             style={styles.divider}
//           />

//           <BreakdownRow
//             icon="cash-multiple"
//             iconColor={
//               theme.brand.primary
//             }
//             iconBackground={
//               theme.surface.selected
//             }
//             label={tSafe(
//               'total_earnings',
//               'Total Earnings'
//             )}
//             value={
//               earningsData?.totalEarnings ||
//               0
//             }
//             bold
//             theme={theme}
//             styles={styles}
//             formatMoney={formatMoney}
//           />
//         </View>

//         {/* JOB STATISTICS */}

//         <AppText
//           style={styles.sectionTitle}
//         >
//           {tSafe(
//             'job_statistics',
//             'Job Statistics'
//           )}
//         </AppText>

//         <View style={styles.statsGrid}>
//           <StatCard
//             icon="broom"
//             label={tSafe(
//               'completed_jobs',
//               'Completed Jobs'
//             )}
//             value={completedJobs}
//             theme={theme}
//             styles={styles}
//           />

//           <StatCard
//             icon="cash"
//             label={tSafe(
//               'avg_per_job',
//               'Avg. Per Job'
//             )}
//             value={formatMoney(
//               averageEarningsPerJob
//             )}
//             theme={theme}
//             styles={styles}
//           />
//         </View>

//         {/* TRANSACTIONS */}

//         <View
//           style={styles.transactionHeader}
//         >
//           <AppText
//             style={styles.sectionTitle}
//           >
//             {tSafe(
//               'transactions',
//               'Transactions'
//             )}
//           </AppText>

//           <View
//             style={styles.transactionCount}
//           >
//             <AppText
//               style={
//                 styles.transactionCountText
//               }
//             >
//               {allTransactions.length}
//             </AppText>
//           </View>
//         </View>

//         {allTransactions.length ===
//         0 ? (
//           <View
//             style={styles.emptyCard}
//           >
//             <MaterialCommunityIcons
//               name="receipt"
//               size={45}
//               color={theme.text.disabled}
//             />

//             <AppText
//               style={styles.emptyTitle}
//             >
//               {tSafe(
//                 'no_transactions_title',
//                 'No Transactions'
//               )}
//             </AppText>

//             <AppText
//               style={styles.emptyText}
//             >
//               {tSafe(
//                 'no_transactions_message',
//                 'Your earnings transactions will appear here.'
//               )}
//             </AppText>
//           </View>
//         ) : (
//           allTransactions.map(
//             (transaction) => {
//               const type =
//                 getEarningType(
//                   transaction
//                 );

//               const isCompensation =
//                 type ===
//                 'replacement_compensation';

//               const transactionColor =
//                 isCompensation
//                   ? theme.status.info
//                   : theme.status.success;

//               const transactionBackground =
//                 isCompensation
//                   ? `${theme.status.info}18`
//                   : `${theme.status.success}18`;

//               return (
//                 <View
//                   key={getPaymentIdentity(
//                     transaction
//                   )}
//                   style={
//                     styles.transactionCard
//                   }
//                 >
//                   <View
//                     style={[
//                       styles.transactionIcon,
//                       {
//                         backgroundColor:
//                           transactionBackground,
//                       },
//                     ]}
//                   >
//                     <MaterialCommunityIcons
//                       name={
//                         isCompensation
//                           ? 'cash-plus'
//                           : 'broom'
//                       }
//                       size={24}
//                       color={
//                         transactionColor
//                       }
//                     />
//                   </View>

//                   <View
//                     style={
//                       styles.transactionBody
//                     }
//                   >
//                     <View
//                       style={
//                         styles.transactionTop
//                       }
//                     >
//                       <View
//                         style={
//                           styles.flex
//                         }
//                       >
//                         <AppText
//                           style={
//                             styles.transactionTitle
//                           }
//                         >
//                           {isCompensation
//                             ? tSafe(
//                                 'replacement_compensation',
//                                 'Replacement Compensation'
//                               )
//                             : tSafe(
//                                 'completed_cleaning_job',
//                                 'Completed Cleaning Job'
//                               )}
//                         </AppText>

//                         <AppText
//                           style={
//                             styles.transactionDate
//                           }
//                         >
//                           {formatDate(
//                             transaction.date
//                           )}
//                         </AppText>
//                       </View>

//                       <AppText
//                         style={[
//                           styles.transactionAmount,
//                           {
//                             color:
//                               isCompensation
//                                 ? theme.status.info
//                                 : theme.text.primary,
//                           },
//                         ]}
//                       >
//                         +
//                         {formatMoney(
//                           transaction.amount
//                         )}
//                       </AppText>
//                     </View>

//                     <View
//                       style={
//                         styles.badgeRow
//                       }
//                     >
//                       <View
//                         style={[
//                           styles.typeBadge,
//                           {
//                             backgroundColor:
//                               transactionBackground,
//                           },
//                         ]}
//                       >
//                         <AppText
//                           style={[
//                             styles.typeBadgeText,
//                             {
//                               color:
//                                 transactionColor,
//                             },
//                           ]}
//                         >
//                           {isCompensation
//                             ? tSafe(
//                                 'compensation_badge',
//                                 'COMPENSATION'
//                               )
//                             : tSafe(
//                                 'completed_badge',
//                                 'COMPLETED'
//                               )}
//                         </AppText>
//                       </View>

//                       <AppText
//                         style={
//                           styles.sourceText
//                         }
//                       >
//                         {isCompensation
//                           ? getSourceLabel(
//                               transaction.source
//                             )
//                           : transaction.service ||
//                             tSafe(
//                               'cleaning_service',
//                               'Cleaning Service'
//                             )}
//                       </AppText>
//                     </View>

//                     {isCompensation &&
//                       transaction.policyVersion && (
//                         <AppText
//                           style={
//                             styles.metadata
//                           }
//                         >
//                           {tSafe(
//                             'policy_version_label',
//                             'Policy v'
//                           )}{' '}
//                           {
//                             transaction.policyVersion
//                           }
//                         </AppText>
//                       )}

//                     {transaction.client && (
//                       <AppText
//                         style={
//                           styles.metadata
//                         }
//                       >
//                         {tSafe(
//                           'client_label',
//                           'Client'
//                         )}:{' '}
//                         {
//                           transaction.client
//                         }
//                       </AppText>
//                     )}
//                   </View>
//                 </View>
//               );
//             }
//           )
//         )}

//         {/* REPORT FOOTER */}

//         <View
//           style={styles.reportInfo}
//         >
//           <MaterialCommunityIcons
//             name="information-outline"
//             size={21}
//             color={
//               theme.brand.primary
//             }
//           />

//           <AppText
//             style={
//               styles.reportInfoText
//             }
//           >
//             {tSafe(
//               'report_info_disclaimer',
//               'Completed job earnings and replacement compensation are reported separately. Compensation does not count as another completed cleaning job.'
//             )}
//           </AppText>
//         </View>
//       </ScrollView>
//     </SafeAreaView>
//   );
// };

// const BreakdownRow = ({
//   icon,
//   iconColor,
//   iconBackground,
//   label,
//   value,
//   bold = false,
//   theme,
//   styles,
//   formatMoney,
// }) => {
//   return (
//     <View
//       style={styles.breakdownRow}
//     >
//       <View
//         style={[
//           styles.breakdownIcon,
//           {
//             backgroundColor:
//               iconBackground,
//           },
//         ]}
//       >
//         <MaterialCommunityIcons
//           name={icon}
//           size={22}
//           color={iconColor}
//         />
//       </View>

//       <AppText
//         style={[
//           styles.breakdownLabel,
//           bold && styles.bold,
//         ]}
//       >
//         {label}
//       </AppText>

//       <AppText
//         style={[
//           styles.breakdownValue,
//           bold && styles.bold,
//         ]}
//       >
//         {formatMoney(value)}
//       </AppText>
//     </View>
//   );
// };

// const StatCard = ({
//   icon,
//   label,
//   value,
//   theme,
//   styles,
// }) => {
//   return (
//     <View style={styles.statCard}>
//       <MaterialCommunityIcons
//         name={icon}
//         size={25}
//         color={theme.brand.primary}
//       />

//       <AppText
//         style={styles.statValue}
//       >
//         {value}
//       </AppText>

//       <AppText
//         style={styles.statLabel}
//       >
//         {label}
//       </AppText>
//     </View>
//   );
// };

// const formatDate = (date) => {
//   if (!date) {
//     return tSafe('unknown_date', 'Unknown date');
//   }

//   const parsed = new Date(date);

//   if (
//     Number.isNaN(
//       parsed.getTime()
//     )
//   ) {
//     return String(date);
//   }

//   return parsed.toLocaleDateString(
//     'en-US',
//     {
//       month: 'short',
//       day: 'numeric',
//       year: 'numeric',
//     }
//   );
// };

// const createStyles = (theme) =>
//   StyleSheet.create({
//     safeArea: {
//       flex: 1,
//       backgroundColor:
//         theme.background.default,
//     },

//     container: {
//       padding: 20,
//       paddingBottom: 45,
//     },

//     loading: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       backgroundColor:
//         theme.background.default,
//     },

//     loadingText: {
//       marginTop: 12,
//       color: theme.text.secondary,
//       fontSize: 14,
//     },

//     header: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 22,
//     },

//     backButton: {
//       width: 42,
//       height: 42,
//       borderRadius: 21,
//       backgroundColor:
//         theme.surface.elevated,
//       alignItems: 'center',
//       justifyContent: 'center',
//       marginRight: 14,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     title: {
//       fontSize: 26,
//       fontWeight: '700',
//       color: theme.text.primary,
//       lineHeight: 34,
//     },

//     subtitle: {
//       marginTop: 4,
//       color: theme.text.secondary,
//       fontSize: 13,
//     },

//     flex: {
//       flex: 1,
//     },

//     periodCard: {
//       backgroundColor:
//         theme.surface.elevated,
//       borderRadius: 14,
//       padding: 5,
//       flexDirection: 'row',
//       marginBottom: 18,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     periodButton: {
//       flex: 1,
//       paddingVertical: 11,
//       alignItems: 'center',
//       borderRadius: 10,
//     },

//     periodButtonActive: {
//       backgroundColor:
//         theme.brand.primary,
//     },

//     periodText: {
//       color: theme.text.secondary,
//       fontSize: 13,
//       fontWeight: '600',
//     },

//     periodTextActive: {
//       color: theme.text.inverse,
//     },

//     totalCard: {
//       backgroundColor:
//         theme.brand.primary,
//       borderRadius: 20,
//       padding: 23,
//       marginBottom: 25,
//     },

//     totalLabel: {
//       color: theme.text.inverse,
//       opacity: 0.85,
//       fontSize: 14,
//     },

//     totalAmount: {
//       color: theme.text.inverse,
//       fontSize: 36,
//       fontWeight: '800',
//       marginTop: 5,
//       lineHeight:34
//     },

//     totalSubtitle: {
//       color: theme.text.inverse,
//       opacity: 0.8,
//       fontSize: 12,
//       marginTop: 5,
//     },

//     sectionTitle: {
//       fontSize: 19,
//       fontWeight: '700',
//       color: theme.text.primary,
//       marginBottom: 12,
//     },

//     breakdownCard: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 18,
//       padding: 17,
//       marginBottom: 25,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     breakdownRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       minHeight: 55,
//     },

//     breakdownIcon: {
//       width: 43,
//       height: 43,
//       borderRadius: 13,
//       alignItems: 'center',
//       justifyContent: 'center',
//       marginRight: 12,
//     },

//     breakdownLabel: {
//       flex: 1,
//       fontSize: 14,
//       color: theme.text.secondary,
//     },

//     breakdownValue: {
//       fontSize: 15,
//       fontWeight: '600',
//       color: theme.text.primary,
//     },

//     bold: {
//       fontWeight: '800',
//     },

//     divider: {
//       height: 1,
//       backgroundColor:
//         theme.divider,
//     },

//     statsGrid: {
//       flexDirection: 'row',
//       gap: 12,
//       marginBottom: 25,
//     },

//     statCard: {
//       flex: 1,
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 17,
//       padding: 17,
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     statValue: {
//       marginTop: 10,
//       fontSize: 21,
//       fontWeight: '800',
//       color: theme.text.primary,
//     },

//     statLabel: {
//       marginTop: 3,
//       color: theme.text.secondary,
//       fontSize: 12,
//     },

//     transactionHeader: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent:
//         'space-between',
//     },

//     transactionCount: {
//       backgroundColor:
//         theme.surface.selected,
//       borderRadius: 12,
//       paddingHorizontal: 9,
//       paddingVertical: 4,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     transactionCountText: {
//       fontSize: 12,
//       color: theme.text.secondary,
//       fontWeight: '700',
//     },

//     transactionCard: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 17,
//       padding: 15,
//       marginBottom: 10,
//       flexDirection: 'row',
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     transactionIcon: {
//       width: 46,
//       height: 46,
//       borderRadius: 14,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 12,
//     },

//     transactionBody: {
//       flex: 1,
//     },

//     transactionTop: {
//       flexDirection: 'row',
//     },

//     transactionTitle: {
//       fontSize: 14,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     transactionDate: {
//       marginTop: 4,
//       color: theme.text.muted,
//       fontSize: 12,
//     },

//     transactionAmount: {
//       fontSize: 15,
//       fontWeight: '800',
//     },

//     badgeRow: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginTop: 9,
//       gap: 8,
//       flexWrap: 'wrap',
//     },

//     typeBadge: {
//       paddingHorizontal: 8,
//       paddingVertical: 4,
//       borderRadius: 7,
//     },

//     typeBadgeText: {
//       fontSize: 9,
//       fontWeight: '800',
//     },

//     sourceText: {
//       fontSize: 11,
//       color: theme.text.secondary,
//     },

//     metadata: {
//       marginTop: 5,
//       fontSize: 11,
//       color: theme.text.muted,
//     },

//     emptyCard: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 18,
//       padding: 30,
//       alignItems: 'center',
//       borderWidth: 1,
//       borderColor:
//         theme.card.border,
//     },

//     emptyTitle: {
//       marginTop: 10,
//       fontSize: 17,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     emptyText: {
//       marginTop: 6,
//       color: theme.text.secondary,
//       textAlign: 'center',
//     },

//     reportInfo: {
//       marginTop: 15,
//       backgroundColor:
//         theme.surface.selected,
//       borderRadius: 15,
//       padding: 15,
//       flexDirection: 'row',
//       gap: 10,
//       borderWidth: 1,
//       borderColor:
//         theme.border.default,
//     },

//     reportInfoText: {
//       flex: 1,
//       fontSize: 12,
//       lineHeight: 18,
//       color: theme.text.secondary,
//     },
//   });

// export default EarningsDetailReport;





import React, {
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';

import userService from '../../../services/connection/userService';
import { AuthContext } from '../../../context/AuthContext';

import {
  formatAmountWithSymbol,
} from '../../../utils/formatAmountWithSymbol';

import { tSafe } from '../../../utils/tSafe';

import { useTheme } from '../../../theme';
import AppText from '../../../ui/AppText';

// ============================================================
// CONSTANTS
// ============================================================

const PERIODS = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'year', label: 'Year' },
];

// ============================================================
// HELPERS
// ============================================================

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

const formatStatusText = value => {
  if (!value) return 'Not provided';

  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
};

const getEarningType = transaction =>
  transaction?.earningType === 'replacement_compensation'
    ? 'replacement_compensation'
    : 'cleaning_earning';

const getEarningTypeLabel = transaction =>
  getEarningType(transaction) === 'replacement_compensation'
    ? 'Replacement Compensation'
    : 'Cleaning Earnings';

const getSourceLabel = source => {
  switch (String(source || '').toLowerCase()) {
    case 'ical':
    case 'ical_date_change':
      return 'iCal Schedule Change';

    case 'manual':
    case 'manual_schedule_change':
    case 'host_manual':
      return 'Manual Schedule Change';

    case 'cleaner_cancellation':
      return 'Cleaner Cancellation';

    case 'host_removal':
      return 'Host Removal';

    default:
      return source
        ? formatStatusText(source)
        : 'Replacement';
  }
};

// ============================================================
// TRANSACTION STATUS
// ============================================================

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
    label: formatStatusText(status) || 'Recorded',
    color: theme.text.secondary,
    icon: 'information-outline',
  };
};

// ============================================================
// API RESPONSE NORMALIZATION
// ============================================================

const normalizeApiResponse = response => {
  const data = response?.data || response;

  if (!data || data.success !== true) {
    throw new Error(
      'The earnings service returned an invalid response.'
    );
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
      totalEarnings: centsToDollars(
        summary.totalEarningsCents
      ),

      cleaningEarnings: centsToDollars(
        summary.cleaningEarningsCents
      ),

      replacementCompensation: centsToDollars(
        summary.replacementCompensationCents
      ),

      pendingApproval: centsToDollars(
        summary.pendingApprovalCents
      ),

      pendingFunding: centsToDollars(
        summary.pendingFundingCents
      ),

      availableForTransfer: centsToDollars(
        summary.availableForTransferCents
      ),

      processingTransfer: centsToDollars(
        summary.processingTransferCents
      ),

      transferred: centsToDollars(
        summary.transferredCents
      ),

      voided: centsToDollars(
        summary.voidedCents
      ),

      reversed: centsToDollars(
        summary.reversedCents
      ),
    },

    periodBreakdown: {
      week: {
        cleaning: centsToDollars(
          breakdown.week?.cleaningCents
        ),
        compensation: centsToDollars(
          breakdown.week?.compensationCents
        ),
        total: centsToDollars(
          breakdown.week?.totalCents
        ),
      },

      month: {
        cleaning: centsToDollars(
          breakdown.month?.cleaningCents
        ),
        compensation: centsToDollars(
          breakdown.month?.compensationCents
        ),
        total: centsToDollars(
          breakdown.month?.totalCents
        ),
      },

      quarter: {
        cleaning: centsToDollars(
          breakdown.quarter?.cleaningCents
        ),
        compensation: centsToDollars(
          breakdown.quarter?.compensationCents
        ),
        total: centsToDollars(
          breakdown.quarter?.totalCents
        ),
      },

      year: {
        cleaning: centsToDollars(
          breakdown.year?.cleaningCents
        ),
        compensation: centsToDollars(
          breakdown.year?.compensationCents
        ),
        total: centsToDollars(
          breakdown.year?.totalCents
        ),
      },
    },

    transactions: uniqueTransactions,

    pagination: {
      limit: Number(data.pagination?.limit || 50),
      skip: Number(data.pagination?.skip || 0),

      totalRecords: Number(
        data.pagination?.totalRecords ??
        uniqueTransactions.length
      ),

      hasMore: Boolean(data.pagination?.hasMore),
    },

    performance: {
      jobsCompleted: Number(
        data.performance?.jobsCompleted || 0
      ),

      averageRating: Number(
        data.averageRating || 0
      ),

      repeatClients: Number(
        data.performance?.repeatClients || 0
      ),
    },
  };
};

// ============================================================
// MAIN SCREEN
// ============================================================

const EarningsDetailReport = () => {
  const navigation = useNavigation();

  const {
    currentUserId,
    currency,
  } = useContext(AuthContext);

  const { theme } = useTheme();

  const styles = useMemo(
    () => createStyles(theme),
    [theme]
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [earningsData, setEarningsData] = useState(null);

  const [selectedPeriod, setSelectedPeriod] =
    useState('month');

  // Refs must remain inside the component.
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  // ----------------------------------------------------------
  // CURRENCY
  // ----------------------------------------------------------

  const formatMoney = useCallback(
    value =>
      formatAmountWithSymbol(
        Number(value || 0),
        currency || earningsData?.currency || 'usd'
      ),
    [currency, earningsData?.currency]
  );

  // ----------------------------------------------------------
  // FETCH REPORT
  // ----------------------------------------------------------

  const fetchReport = useCallback(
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
        const response =
          await userService.getCleanerEarnings(
            currentUserId
          );

        const normalized = normalizeApiResponse(response);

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
          '[EARNINGS DETAIL] Failed to load:',
          error?.response?.data ||
          error?.message ||
          error
        );

        if (
          mountedRef.current &&
          requestId === requestIdRef.current
        ) {
          setErrorMessage(
            error?.response?.data?.detail ||
            error?.response?.data?.message ||
            error?.message ||
            'Unable to load your earnings report.'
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

  // ----------------------------------------------------------
  // SCREEN FOCUS
  // ----------------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;

      fetchReport();

      return () => {
        mountedRef.current = false;
        requestIdRef.current += 1;
      };
    }, [fetchReport])
  );

  const handleRefresh = useCallback(() => {
    fetchReport({ refresh: true });
  }, [fetchReport]);

  // ----------------------------------------------------------
  // DERIVED DATA
  // ----------------------------------------------------------

  const summary = earningsData?.summary || {};

  const selectedBreakdown =
    earningsData?.periodBreakdown?.[selectedPeriod] || {
      cleaning: 0,
      compensation: 0,
      total: 0,
    };

  const transactions = earningsData?.transactions || [];

  const totalRecords =
    earningsData?.pagination?.totalRecords ||
    transactions.length;

  const periodLabel =
    PERIODS.find(item => item.id === selectedPeriod)?.label ||
    'Month';

  // ----------------------------------------------------------
  // TRANSACTION LIST
  // ----------------------------------------------------------

  const renderTransaction = transaction => {
    const isCompensation =
      getEarningType(transaction) ===
      'replacement_compensation';

    const status = getStatusInfo(transaction, theme);

    const amount = centsToDollars(
      transaction.amountCents
    );

    const transactionColor = isCompensation
      ? theme.status.info
      : theme.status.success;

    const transactionBackground = isCompensation
      ? `${theme.status.info}18`
      : `${theme.status.success}18`;

    return (
      <View
        key={getTransactionIdentity(transaction)}
        style={styles.transactionCard}
      >
        <View
          style={[
            styles.transactionIcon,
            {
              backgroundColor: transactionBackground,
            },
          ]}
        >
          <MaterialCommunityIcons
            name={
              isCompensation
                ? 'cash-refund'
                : 'broom'
            }
            size={23}
            color={transactionColor}
          />
        </View>

        <View style={styles.transactionBody}>
          <View style={styles.transactionTop}>
            <View style={styles.transactionHeading}>
              <AppText
                style={styles.transactionTitle}
                numberOfLines={2}
              >
                {getEarningTypeLabel(transaction)}
              </AppText>

              <AppText style={styles.transactionDate}>
                {formatDate(getTransactionDate(transaction))}
              </AppText>
            </View>

            <AppText
              style={[
                styles.transactionAmount,
                { color: transactionColor },
              ]}
            >
              {formatMoney(amount)}
            </AppText>
          </View>

          <View style={styles.transactionBadgeRow}>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: `${status.color}18` },
              ]}
            >
              <MaterialCommunityIcons
                name={status.icon}
                size={13}
                color={status.color}
              />

              <AppText
                style={[
                  styles.statusBadgeText,
                  { color: status.color },
                ]}
              >
                {status.label}
              </AppText>
            </View>

            <View
              style={[
                styles.typeBadge,
                { backgroundColor: transactionBackground },
              ]}
            >
              <AppText
                style={[
                  styles.typeBadgeText,
                  { color: transactionColor },
                ]}
              >
                {isCompensation
                  ? 'COMPENSATION'
                  : 'CLEANING'}
              </AppText>
            </View>
          </View>

          {isCompensation && transaction.approvalSource ? (
            <AppText style={styles.transactionMetadata}>
              Source: {getSourceLabel(transaction.approvalSource)}
            </AppText>
          ) : null}

          {transaction.description ? (
            <AppText
              style={styles.transactionDescription}
              numberOfLines={2}
            >
              {transaction.description}
            </AppText>
          ) : null}

          <View style={styles.lifecycleContainer}>
            <LifecycleItem
              label="Approval"
              value={transaction.approvalStatus}
              styles={styles}
            />

            <LifecycleItem
              label="Funding"
              value={transaction.fundingStatus}
              styles={styles}
            />

            <LifecycleItem
              label="Transfer"
              value={transaction.transferStatus}
              styles={styles}
            />
          </View>

          {transaction.scheduleId ? (
            <AppText
              style={styles.transactionMetadata}
              numberOfLines={1}
            >
              Schedule: {transaction.scheduleId}
            </AppText>
          ) : null}
        </View>
      </View>
    );
  };

  // ----------------------------------------------------------
  // LOADING
  // ----------------------------------------------------------

  if (loading && !earningsData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color={theme.brand.primary}
          />

          <AppText style={styles.loadingText}>
            {tSafe(
              'loading_detailed_report',
              'Loading detailed report...'
            )}
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  // ----------------------------------------------------------
  // INITIAL ERROR
  // ----------------------------------------------------------

  if (!earningsData && errorMessage) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color={theme.icon.default}
            />
          </TouchableOpacity>

          <View style={styles.flex}>
            <AppText style={styles.title}>
              Detail Report
            </AppText>
          </View>
        </View>

        <View style={styles.errorCard}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={42}
            color={theme.status.error}
          />

          <AppText style={styles.errorTitle}>
            Unable to load report
          </AppText>

          <AppText style={styles.errorText}>
            {errorMessage}
          </AppText>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={handleRefresh}
          >
            <AppText style={styles.retryButtonText}>
              Try Again
            </AppText>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!earningsData) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color={theme.brand.primary}
          />
        </View>
      </SafeAreaView>
    );
  }

  // ----------------------------------------------------------
  // MAIN UI
  // ----------------------------------------------------------

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.brand.primary}
            colors={[theme.brand.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color={theme.icon.default}
            />
          </TouchableOpacity>

          <View style={styles.flex}>
            <AppText style={styles.title}>
              {tSafe('detail_report_title', 'Detail Report')}
            </AppText>

            <AppText style={styles.subtitle}>
              {tSafe(
                'detail_report_subtitle',
                'Earnings and compensation breakdown'
              )}
            </AppText>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={handleRefresh}
          >
            <MaterialCommunityIcons
              name="refresh"
              size={21}
              color={theme.icon.active}
            />
          </TouchableOpacity>
        </View>

        {errorMessage ? (
          <View style={styles.inlineError}>
            <MaterialCommunityIcons
              name="alert-outline"
              size={18}
              color={theme.status.error}
            />

            <AppText style={styles.inlineErrorText}>
              Refresh failed. Showing the last successfully
              loaded report.
            </AppText>
          </View>
        ) : null}

        {/* PERIOD SELECTOR */}

        <View style={styles.periodCard}>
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
              >
                <AppText
                  style={[
                    styles.periodText,
                    active && styles.periodTextActive,
                  ]}
                >
                  {tSafe(
                    `period_${period.id}`,
                    period.label
                  )}
                </AppText>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* PERIOD TOTAL */}

        <View style={styles.totalCard}>
          <AppText style={styles.totalLabel}>
            {periodLabel} Earnings
          </AppText>

          <AppText style={styles.totalAmount}>
            {formatMoney(selectedBreakdown.total)}
          </AppText>

          <AppText style={styles.totalSubtitle}>
            Cleaning earnings and replacement compensation
          </AppText>

          <View style={styles.totalDivider} />

          <View style={styles.totalBreakdown}>
            <View style={styles.totalBreakdownItem}>
              <View style={styles.totalBreakdownLabel}>
                <View style={styles.cleaningDot} />

                <AppText style={styles.totalBreakdownText}>
                  Cleaning
                </AppText>
              </View>

              <AppText style={styles.totalBreakdownAmount}>
                {formatMoney(selectedBreakdown.cleaning)}
              </AppText>
            </View>

            <View style={styles.totalBreakdownItem}>
              <View style={styles.totalBreakdownLabel}>
                <View style={styles.compensationDot} />

                <AppText style={styles.totalBreakdownText}>
                  Compensation
                </AppText>
              </View>

              <AppText style={styles.totalBreakdownAmount}>
                {formatMoney(selectedBreakdown.compensation)}
              </AppText>
            </View>
          </View>
        </View>

        {/* LIFETIME BREAKDOWN */}

        <AppText style={styles.sectionTitle}>
          Lifetime Earnings Breakdown
        </AppText>

        <View style={styles.breakdownCard}>
          <BreakdownRow
            icon="broom"
            iconColor={theme.status.success}
            label="Cleaning Earnings"
            value={summary.cleaningEarnings}
            styles={styles}
            formatMoney={formatMoney}
          />

          <View style={styles.divider} />

          <BreakdownRow
            icon="cash-refund"
            iconColor={theme.status.info}
            label="Replacement Compensation"
            value={summary.replacementCompensation}
            styles={styles}
            formatMoney={formatMoney}
          />

          <View style={styles.divider} />

          <BreakdownRow
            icon="wallet-outline"
            iconColor={theme.brand.primary}
            label="Total Recorded Earnings"
            value={summary.totalEarnings}
            styles={styles}
            formatMoney={formatMoney}
            bold
          />

          <View style={styles.divider} />

          <BreakdownRow
            icon="close-circle-outline"
            iconColor={theme.status.error}
            label="Voided"
            value={summary.voided}
            styles={styles}
            formatMoney={formatMoney}
          />

          <View style={styles.divider} />

          <BreakdownRow
            icon="backup-restore"
            iconColor={theme.status.error}
            label="Reversed"
            value={summary.reversed}
            styles={styles}
            formatMoney={formatMoney}
          />
        </View>

        {/* JOB STATISTICS */}

        <AppText style={styles.sectionTitle}>
          Job Statistics
        </AppText>

        <View style={styles.statsGrid}>
          <StatCard
            icon="broom"
            label="Jobs Completed"
            value={earningsData.performance.jobsCompleted}
            theme={theme}
            styles={styles}
          />

          <StatCard
            icon="star-outline"
            label="Average Rating"
            value={Number(
              earningsData.performance.averageRating || 0
            ).toFixed(1)}
            theme={theme}
            styles={styles}
          />

          <StatCard
            icon="account-group-outline"
            label="Repeat Clients"
            value={earningsData.performance.repeatClients}
            theme={theme}
            styles={styles}
          />
        </View>

        {/* TRANSACTION HISTORY */}

        <View style={styles.transactionHeader}>
          <View style={styles.flex}>
            <AppText style={styles.sectionTitle}>
              Transaction History
            </AppText>

            <AppText style={styles.transactionSubtitle}>
              Your recorded earnings and their payment lifecycle
            </AppText>
          </View>

          <View style={styles.transactionCount}>
            <AppText style={styles.transactionCountText}>
              {transactions.length}
            </AppText>
          </View>
        </View>

        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons
              name="file-document-outline"
              size={45}
              color={theme.icon.muted}
            />

            <AppText style={styles.emptyTitle}>
              No Transactions
            </AppText>

            <AppText style={styles.emptyText}>
              Your earnings transactions will appear here
              when they are recorded.
            </AppText>
          </View>
        ) : (
          transactions.map(renderTransaction)
        )}

        {earningsData.pagination.hasMore ? (
          <View style={styles.paginationNotice}>
            <MaterialCommunityIcons
              name="information-outline"
              size={18}
              color={theme.status.info}
            />

            <AppText style={styles.paginationText}>
              Showing {transactions.length} of {totalRecords}
              {' '}transactions. More records are available.
            </AppText>
          </View>
        ) : null}

        {/* REPORT FOOTER */}

        <View style={styles.reportInfo}>
          <MaterialCommunityIcons
            name="information-outline"
            size={21}
            color={theme.brand.primary}
          />

          <AppText style={styles.reportInfoText}>
            Completed cleaning earnings and replacement
            compensation are reported separately. Compensation
            does not count as another completed cleaning job.
            A successful Stripe transfer confirms transfer to
            the connected Stripe account, not necessarily
            arrival in the cleaner's bank account.
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ============================================================
// REUSABLE COMPONENTS
// ============================================================

const BreakdownRow = ({
  icon,
  iconColor,
  label,
  value,
  bold = false,
  styles,
  formatMoney,
}) => (
  <View style={styles.breakdownRow}>
    <View
      style={[
        styles.breakdownIcon,
        { backgroundColor: `${iconColor}18` },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={iconColor}
      />
    </View>

    <AppText
      style={[
        styles.breakdownLabel,
        bold && styles.bold,
      ]}
    >
      {label}
    </AppText>

    <AppText
      style={[
        styles.breakdownValue,
        bold && styles.bold,
      ]}
    >
      {formatMoney(value)}
    </AppText>
  </View>
);

const StatCard = ({
  icon,
  label,
  value,
  theme,
  styles,
}) => (
  <View style={styles.statCard}>
    <MaterialCommunityIcons
      name={icon}
      size={24}
      color={theme.brand.primary}
    />

    <AppText style={styles.statValue}>
      {value}
    </AppText>

    <AppText style={styles.statLabel}>
      {label}
    </AppText>
  </View>
);

const LifecycleItem = ({
  label,
  value,
  styles,
}) => (
  <View style={styles.lifecycleItem}>
    <AppText style={styles.lifecycleLabel}>
      {label}
    </AppText>

    <AppText
      style={styles.lifecycleValue}
      numberOfLines={1}
    >
      {formatStatusText(value)}
    </AppText>
  </View>
);

// ============================================================
// THEME-AWARE STYLES
// ============================================================

const createStyles = theme =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    container: {
      padding: 20,
      paddingBottom: 45,
    },

    loading: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.background.default,
    },

    loadingText: {
      marginTop: 12,
      color: theme.text.secondary,
      fontSize: 14,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 22,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.surface.elevated,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
      borderWidth: 1,
      borderColor: theme.border.default,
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
      marginLeft: 8,
    },

    title: {
      fontSize: 25,
      fontWeight: '800',
      color: theme.text.primary,
      lineHeight:37
    },

    subtitle: {
      marginTop: 4,
      color: theme.text.secondary,
      fontSize: 12,
    },

    flex: {
      flex: 1,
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

    periodCard: {
      backgroundColor: theme.surface.elevated,
      borderRadius: 14,
      padding: 5,
      flexDirection: 'row',
      marginBottom: 18,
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

    totalCard: {
      backgroundColor: theme.brand.primary,
      borderRadius: 20,
      padding: 22,
      marginBottom: 25,
    },

    totalLabel: {
      color: theme.text.inverse,
      opacity: 0.85,
      fontSize: 14,
    },

    totalAmount: {
      color: theme.text.inverse,
      fontSize: 35,
      fontWeight: '800',
      marginTop: 5,
      lineHeight:37
    },

    totalSubtitle: {
      color: theme.text.inverse,
      opacity: 0.8,
      fontSize: 12,
      marginTop: 5,
    },

    totalDivider: {
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.25)',
      marginVertical: 17,
    },

    totalBreakdown: {
      flexDirection: 'row',
      gap: 15,
    },

    totalBreakdownItem: {
      flex: 1,
    },

    totalBreakdownLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 7,
    },

    totalBreakdownText: {
      color: theme.text.inverse,
      fontSize: 11,
      opacity: 0.9,
    },

    totalBreakdownAmount: {
      color: theme.text.inverse,
      fontSize: 16,
      fontWeight: '700',
    },

    cleaningDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A8F0C0',
      marginRight: 7,
    },

    compensationDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A8D9FF',
      marginRight: 7,
    },

    sectionTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 12,
    },

    breakdownCard: {
      backgroundColor: theme.card.background,
      borderRadius: 18,
      padding: 16,
      marginBottom: 25,
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 58,
    },

    breakdownIcon: {
      width: 41,
      height: 41,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 11,
    },

    breakdownLabel: {
      flex: 1,
      fontSize: 12,
      color: theme.text.secondary,
    },

    breakdownValue: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.primary,
    },

    bold: {
      fontWeight: '800',
      color: theme.text.primary,
    },

    divider: {
      height: 1,
      backgroundColor: theme.divider,
    },

    statsGrid: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 25,
    },

    statCard: {
      flex: 1,
      backgroundColor: theme.card.background,
      borderRadius: 15,
      padding: 13,
      borderWidth: 1,
      borderColor: theme.card.border,
      minHeight: 112,
    },

    statValue: {
      marginTop: 10,
      fontSize: 19,
      fontWeight: '800',
      color: theme.text.primary,
    },

    statLabel: {
      marginTop: 4,
      color: theme.text.secondary,
      fontSize: 10,
    },

    transactionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },

    transactionSubtitle: {
      color: theme.text.muted,
      fontSize: 11,
      marginTop: -5,
    },

    transactionCount: {
      backgroundColor: theme.surface.selected,
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    transactionCountText: {
      fontSize: 12,
      color: theme.text.secondary,
      fontWeight: '700',
    },

    transactionCard: {
      backgroundColor: theme.card.background,
      borderRadius: 16,
      padding: 14,
      marginBottom: 11,
      flexDirection: 'row',
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    transactionIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 11,
    },

    transactionBody: {
      flex: 1,
      minWidth: 0,
    },

    transactionTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8,
    },

    transactionHeading: {
      flex: 1,
    },

    transactionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.text.primary,
    },

    transactionDate: {
      marginTop: 4,
      color: theme.text.muted,
      fontSize: 11,
    },

    transactionAmount: {
      fontSize: 14,
      fontWeight: '800',
    },

    transactionBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 7,
      marginTop: 10,
    },

    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 5,
      gap: 5,
    },

    statusBadgeText: {
      fontSize: 10,
      fontWeight: '700',
    },

    typeBadge: {
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 7,
    },

    typeBadgeText: {
      fontSize: 9,
      fontWeight: '800',
    },

    transactionMetadata: {
      marginTop: 7,
      fontSize: 10,
      color: theme.text.muted,
    },

    transactionDescription: {
      marginTop: 7,
      color: theme.text.secondary,
      fontSize: 11,
      lineHeight: 16,
    },

    lifecycleContainer: {
      flexDirection: 'row',
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
      gap: 5,
    },

    lifecycleItem: {
      flex: 1,
      minWidth: 0,
    },

    lifecycleLabel: {
      color: theme.text.muted,
      fontSize: 9,
      marginBottom: 4,
    },

    lifecycleValue: {
      color: theme.text.secondary,
      fontSize: 10,
      fontWeight: '700',
    },

    emptyCard: {
      backgroundColor: theme.card.background,
      borderRadius: 18,
      padding: 30,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.card.border,
    },

    emptyTitle: {
      marginTop: 10,
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.primary,
    },

    emptyText: {
      marginTop: 6,
      color: theme.text.secondary,
      textAlign: 'center',
      fontSize: 12,
    },

    paginationNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 12,
      backgroundColor: theme.surface.selected,
      marginTop: 5,
    },

    paginationText: {
      flex: 1,
      fontSize: 11,
      color: theme.text.secondary,
    },

    reportInfo: {
      marginTop: 18,
      backgroundColor: theme.surface.selected,
      borderRadius: 15,
      padding: 15,
      flexDirection: 'row',
      gap: 10,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    reportInfoText: {
      flex: 1,
      fontSize: 11,
      lineHeight: 18,
      color: theme.text.secondary,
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
      fontSize: 12,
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
  });

export default EarningsDetailReport;
