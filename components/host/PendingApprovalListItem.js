// import React, { useState } from 'react';
// import {
//   View,
//   StyleSheet,
//   TouchableOpacity,
//   Alert,
//   Image,
//   Text,
//   Keyboard,
//   KeyboardAvoidingView,
//   Platform,
//   TouchableWithoutFeedback,
//   Animated,
//   StatusBar,
// } from 'react-native';
// import {
//   MaterialCommunityIcons,
//   Ionicons,
// } from '@expo/vector-icons';
// import { useNavigation } from '@react-navigation/native';
// import Modal from 'react-native-modal';
// import userService from '../../services/connection/userService';
// import FeedbackModal from '../shared/Feedback';
// import ROUTES from '../../constants/routes';
// import { useTheme } from '../../theme';

// const PendingApprovalListItem = ({
//   item,
//   hostId,
//   onStatusUpdate,
// }) => {
//   const { theme, isDark } = useTheme();
//   const styles = createStyles(theme);

//   const [isFeedbackVisible, setFeedbackVisible] = useState(false);
//   const [currentFeedbackTo, setCurrentFeedbackTo] = useState('');
//   const [currentFeedbackToEmail, setCurrentFeedbackToEmail] =
//     useState('');
//   const [currentScheduleId, setCurrentScheduleId] =
//     useState(null);
//   const [isInputFocused, setInputFocused] = useState(false);
//   const [approvedCleaners, setApprovedCleaners] = useState(
//     new Set()
//   );
//   const [expanded, setExpanded] = useState(false);

//   const navigation = useNavigation();

//   // Find the first pending cleaner
//   const pendingCleaner = item.assignedTo?.find(
//     (c) => c.status === 'pending_review'
//   );

//   const cleanerId =
//     pendingCleaner?.cleanerId ||
//     item.assignedTo?.[0]?.cleanerId;

//   const cleanerName = pendingCleaner
//     ? `${pendingCleaner.firstname || ''} ${
//         pendingCleaner.lastname || ''
//       }`.trim()
//     : item.assignedTo?.[0]?.firstname || '';

//   const handleUpdateApproved = async (
//     schId,
//     cleanerId,
//     fee
//   ) => {
//     try {
//       const data = {
//         scheduleId: schId,
//         cleanerId,
//         hostId,
//         fee,
//       };

//       const response =
//         await userService.updateApproved(data);

//       return response;
//     } catch (error) {
//       console.error(
//         'Error updating approval:',
//         error
//       );
//       throw error;
//     }
//   };

//   const handleApproveCleaner = async (
//     scheduleId,
//     cleanerId,
//     fee
//   ) => {
//     try {
//       Alert.alert(
//         'Confirm Approval',
//         "Approve this cleaner's work and release payment?",
//         [
//           {
//             text: 'Cancel',
//             style: 'cancel',
//           },
//           {
//             text: 'Approve',
//             onPress: async () => {
//               try {
//                 await handleUpdateApproved(
//                   scheduleId,
//                   cleanerId,
//                   fee
//                 );

//                 setApprovedCleaners((prev) => {
//                   const next = new Set(prev);
//                   next.add(cleanerId);
//                   return next;
//                 });

//                 const cleaner =
//                   item.assignedTo.find(
//                     (c) =>
//                       c.cleanerId === cleanerId
//                   );

//                 if (cleaner) {
//                   setCurrentFeedbackTo(cleanerId);
//                   setCurrentFeedbackToEmail(
//                     cleaner.email || ''
//                   );
//                   setCurrentScheduleId(scheduleId);
//                   setFeedbackVisible(true);
//                 }

//                 checkAllCleanersApproved();
//               } catch (error) {
//                 Alert.alert(
//                   'Error',
//                   'Failed to approve cleaner'
//                 );
//               }
//             },
//           },
//         ]
//       );
//     } catch (error) {
//       Alert.alert(
//         'Error',
//         'Failed to approve cleaner'
//       );
//     }
//   };

//   const handleRejectCleaner = (
//     scheduleId,
//     cleanerId
//   ) => {
//     Alert.alert(
//       'Request Changes',
//       "Request changes to this cleaner's work?",
//       [
//         {
//           text: 'Cancel',
//           style: 'cancel',
//         },
//         {
//           text: 'Request',
//           onPress: () => {
//             console.log(
//               '❌ Reject cleaner:',
//               cleanerId,
//               'for schedule:',
//               scheduleId
//             );
//           },
//         },
//       ]
//     );
//   };

//   const checkAllCleanersApproved = () => {
//     const pendingApprovalCleaners =
//       item.assignedTo?.filter(
//         (cleaner) =>
//           cleaner.status === 'pending_review' &&
//           !approvedCleaners.has(cleaner.cleanerId)
//       ) || [];

//     if (pendingApprovalCleaners.length === 0) {
//       onStatusUpdate?.(
//         item._id,
//         'approved'
//       );
//     }
//   };

//   const handleFeedbackSubmit = async (
//     feedback
//   ) => {
//     try {
//       const data = {
//         scheduleId: currentScheduleId,
//         cleanerId: currentFeedbackTo,
//         email: currentFeedbackToEmail,
//         created_on: new Date(),
//         ...feedback,
//       };

//       await userService.sendFeedback(data);

//       Alert.alert(
//         'Thank You',
//         'Your feedback has been submitted!'
//       );

//       setFeedbackVisible(false);
//     } catch (error) {
//       Alert.alert(
//         'Error',
//         'Failed to send feedback. Please try again.'
//       );
//     }
//   };

//   const formatName = (
//     firstName,
//     lastName
//   ) => {
//     const first =
//       firstName?.charAt(0).toUpperCase() || '';

//     const last =
//       lastName?.charAt(0).toUpperCase() || '';

//     return `${first}${last}`;
//   };

//   const formatCurrency = (amount) => {
//     const numericAmount = Number(amount);

//     if (!Number.isFinite(numericAmount)) {
//       return '$0.00';
//     }

//     return `$${numericAmount.toFixed(2)}`;
//   };

//   const getStatusColor = (
//     status,
//     isApproved
//   ) => {
//     if (isApproved) {
//       return theme.status.success;
//     }

//     if (status === 'pending_review') {
//       return theme.status.warning;
//     }

//     return theme.text.muted;
//   };

//   const renderCleanerItem = (
//     cleaner,
//     index
//   ) => {
//     const isPendingApproval =
//       cleaner.status === 'pending_review';

//     const isApproved =
//       approvedCleaners.has(
//         cleaner.cleanerId
//       );

//     const statusColor = getStatusColor(
//       cleaner.status,
//       isApproved
//     );

//     return (
//       <View
//         key={
//           cleaner.cleanerId ||
//           `${cleaner.firstname}-${cleaner.lastname}-${index}`
//         }
//         style={styles.cleanerCard}
//       >
//         <View style={styles.cleanerHeader}>
//           <View
//             style={
//               styles.cleanerAvatarContainer
//             }
//           >
//             {cleaner.avatar ? (
//               <Image
//                 source={{
//                   uri: cleaner.avatar,
//                 }}
//                 style={styles.cleanerAvatar}
//               />
//             ) : (
//               <View
//                 style={[
//                   styles.cleanerAvatar,
//                   styles.avatarFallback,
//                 ]}
//               >
//                 <Text
//                   style={styles.avatarText}
//                 >
//                   {formatName(
//                     cleaner.firstname,
//                     cleaner.lastname
//                   )}
//                 </Text>
//               </View>
//             )}

//             <View
//               style={[
//                 styles.statusIndicator,
//                 {
//                   backgroundColor:
//                     statusColor,
//                 },
//               ]}
//             />
//           </View>

//           <View style={styles.cleanerInfo}>
//             <View style={styles.nameRow}>
//               <Text
//                 style={styles.cleanerName}
//                 numberOfLines={1}
//               >
//                 {cleaner.firstname}{' '}
//                 {cleaner.lastname}
//               </Text>

//               <Text
//                 style={styles.cleanerFee}
//               >
//                 {formatCurrency(
//                   cleaner.fee || 0
//                 )}
//               </Text>
//             </View>

//             {!!cleaner.phone && (
//               <Text
//                 style={styles.cleanerPhone}
//                 numberOfLines={1}
//               >
//                 {cleaner.phone}
//               </Text>
//             )}
//           </View>
//         </View>

//         {/* Cleaner actions intentionally preserved as disabled/commented functionality */}
//         {/*
//         <View style={styles.cleanerFooter}>
//           {isPendingApproval && !isApproved ? (
//             <View style={styles.actionButtons}>
//               <TouchableOpacity
//                 style={[
//                   styles.actionButton,
//                   styles.approveButton,
//                 ]}
//                 onPress={() =>
//                   handleApproveCleaner(
//                     item._id,
//                     cleaner.cleanerId,
//                     cleaner.fee
//                   )
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="check"
//                   size={14}
//                   color={theme.text.inverse}
//                 />

//                 <Text
//                   style={
//                     styles.approveButtonText
//                   }
//                 >
//                   Approve
//                 </Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={[
//                   styles.actionButton,
//                   styles.rejectButton,
//                 ]}
//                 onPress={() =>
//                   handleRejectCleaner(
//                     item._id,
//                     cleaner.cleanerId
//                   )
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="close"
//                   size={14}
//                   color={theme.status.error}
//                 />

//                 <Text
//                   style={
//                     styles.rejectButtonText
//                   }
//                 >
//                   Request Changes
//                 </Text>
//               </TouchableOpacity>
//             </View>
//           ) : isApproved ? (
//             <View
//               style={
//                 styles.approvedContainer
//               }
//             >
//               <MaterialCommunityIcons
//                 name="check-circle"
//                 size={16}
//                 color={theme.status.success}
//               />

//               <Text
//                 style={styles.approvedText}
//               >
//                 Approved
//               </Text>
//             </View>
//           ) : (
//             <View
//               style={styles.statusContainer}
//             >
//               <Text
//                 style={[
//                   styles.statusText,
//                   {
//                     color: statusColor,
//                   },
//                 ]}
//               >
//                 {cleaner.status ||
//                   'Assigned'}
//               </Text>
//             </View>
//           )}
//         </View>
//         */}
//       </View>
//     );
//   };

//   const pendingApprovalCount =
//     item.assignedTo?.filter(
//       (cleaner) =>
//         cleaner.status ===
//           'pending_review' &&
//         !approvedCleaners.has(
//           cleaner.cleanerId
//         )
//     ).length || 0;

//   const totalCleaners =
//     item.assignedTo?.length || 0;

//   const approvalProgress =
//     totalCleaners > 0
//       ? Math.min(
//           100,
//           Math.max(
//             0,
//             ((totalCleaners -
//               pendingApprovalCount) /
//               totalCleaners) *
//               100
//           )
//         )
//       : 0;

//   return (
//     <>
//       <StatusBar
//         barStyle={
//           isDark
//             ? 'light-content'
//             : 'dark-content'
//         }
//         backgroundColor={
//           theme.background.default
//         }
//       />

//       <TouchableOpacity
//         style={styles.container}
//         activeOpacity={0.9}
//         onPress={() =>
//           setExpanded((prev) => !prev)
//         }
//       >
//         {/* Header */}
//         <View style={styles.header}>
//           <View style={styles.headerLeft}>
//             <View
//               style={[
//                 styles.iconContainer,
//                 pendingApprovalCount > 0
//                   ? styles.iconPending
//                   : styles.iconComplete,
//               ]}
//             >
//               <MaterialCommunityIcons
//                 name={
//                   pendingApprovalCount > 0
//                     ? 'clock-alert-outline'
//                     : 'check-decagram'
//                 }
//                 size={20}
//                 color={
//                   pendingApprovalCount > 0
//                     ? theme.status.warning
//                     : theme.status.success
//                 }
//               />
//             </View>

//             <View style={styles.headerInfo}>
//               <Text
//                 style={styles.title}
//                 numberOfLines={1}
//               >
//                 {item.schedule
//                   ?.apartment_name ||
//                   'Cleaning'}
//               </Text>

//               <Text
//                 style={styles.subtitle}
//                 numberOfLines={2}
//               >
//                 {item.schedule
//                   ?.address ||
//                   'Address unavailable'}
//               </Text>
//             </View>
//           </View>

//           <View style={styles.headerRight}>
//             <View
//               style={[
//                 styles.countBadge,
//                 pendingApprovalCount > 0
//                   ? styles.countBadgePending
//                   : styles.countBadgeComplete,
//               ]}
//             >
//               <Text
//                 style={[
//                   styles.countText,
//                   pendingApprovalCount > 0
//                     ? styles.countTextPending
//                     : styles.countTextComplete,
//                 ]}
//               >
//                 {pendingApprovalCount}{' '}
//                 pending
//               </Text>
//             </View>

//             <MaterialCommunityIcons
//               name={
//                 expanded
//                   ? 'chevron-up'
//                   : 'chevron-down'
//               }
//               size={20}
//               color={theme.icon.muted}
//             />
//           </View>
//         </View>

//         {/* Progress Bar */}
//         {pendingApprovalCount > 0 && (
//           <View
//             style={styles.progressContainer}
//           >
//             <View
//               style={styles.progressBar}
//             >
//               <View
//                 style={[
//                   styles.progressFill,
//                   {
//                     width: `${approvalProgress}%`,
//                   },
//                 ]}
//               />
//             </View>
//           </View>
//         )}

//         {/* Date */}
//         <Text style={styles.date}>
//           {/* Date intentionally preserved as unused from original implementation */}
//         </Text>

//         {/* Expanded Content */}
//         {expanded && (
//           <Animated.View
//             style={styles.expandedContent}
//           >
//             <View style={styles.divider} />

//             <View
//               style={styles.cleanersSection}
//             >
//               <Text
//                 style={styles.sectionTitle}
//               >
//                 {pendingApprovalCount > 0
//                   ? 'Review Required'
//                   : 'All Approved'}
//               </Text>

//               {Array.isArray(
//                 item.assignedTo
//               ) &&
//               item.assignedTo.length > 0 ? (
//                 <View
//                   style={styles.cleanersList}
//                 >
//                   {item.assignedTo.map(
//                     renderCleanerItem
//                   )}
//                 </View>
//               ) : (
//                 <View
//                   style={styles.emptyState}
//                 >
//                   <MaterialCommunityIcons
//                     name="account-group"
//                     size={32}
//                     color={theme.icon.muted}
//                   />

//                   <Text
//                     style={styles.emptyText}
//                   >
//                     No cleaners assigned
//                   </Text>
//                 </View>
//               )}
//             </View>

//             {/* Footer */}
//             <View style={styles.footer}>
//               <TouchableOpacity
//                 style={
//                   styles.detailsButton
//                 }
//                 onPress={() =>
//                   navigation.navigate(
//                     ROUTES.host_task_progress,
//                     {
//                       scheduleId: item._id,
//                       cleanerId,
//                       mode: 'review',
//                     }
//                   )
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="file-document-outline"
//                   size={14}
//                   color={theme.icon.muted}
//                 />

//                 <Text
//                   style={
//                     styles.detailsButtonText
//                   }
//                 >
//                   View Details
//                 </Text>
//               </TouchableOpacity>

//               <TouchableOpacity
//                 style={
//                   styles.supportButton
//                 }
//                 onPress={() =>
//                   navigation.navigate(
//                     'Support'
//                   )
//                 }
//               >
//                 <MaterialCommunityIcons
//                   name="headphones"
//                   size={14}
//                   color={theme.brand.primary}
//                 />

//                 <Text
//                   style={
//                     styles.supportButtonText
//                   }
//                 >
//                   Help
//                 </Text>
//               </TouchableOpacity>
//             </View>
//           </Animated.View>
//         )}

//         {/* Feedback Modal */}
//         <Modal
//           isVisible={isFeedbackVisible}
//           onBackdropPress={() => {
//             if (!isInputFocused) {
//               setFeedbackVisible(false);
//             }
//           }}
//           backdropOpacity={0.5}
//           animationIn="fadeIn"
//           animationOut="fadeOut"
//         >
//           <TouchableWithoutFeedback
//             onPress={Keyboard.dismiss}
//           >
//             <KeyboardAvoidingView
//               behavior={
//                 Platform.OS === 'ios'
//                   ? 'padding'
//                   : 'height'
//               }
//               style={
//                 styles.modalContainer
//               }
//             >
//               <FeedbackModal
//                 onSubmit={
//                   handleFeedbackSubmit
//                 }
//                 feedbackTo={
//                   currentFeedbackTo
//                 }
//                 onInputFocus={() =>
//                   setInputFocused(true)
//                 }
//                 onInputBlur={() =>
//                   setInputFocused(false)
//                 }
//                 onClose={() =>
//                   setFeedbackVisible(false)
//                 }
//               />
//             </KeyboardAvoidingView>
//           </TouchableWithoutFeedback>
//         </Modal>
//       </TouchableOpacity>
//     </>
//   );
// };

// const createStyles = (theme) =>
//   StyleSheet.create({
//     container: {
//       backgroundColor:
//         theme.card.background,
//       borderRadius: 16,
//       padding: 16,
//       marginHorizontal: 1,
//       marginVertical: 8,

//       shadowColor:
//         theme.shadow?.color || '#000000',
//       shadowOffset: {
//         width: 0,
//         height: 2,
//       },
//       shadowOpacity:
//         theme.shadow?.opacity || 0.08,
//       shadowRadius: 8,
//       elevation: 3,

//       borderWidth: 1,
//       borderColor: theme.card.border,
//     },

//     header: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'flex-start',
//       marginBottom: 12,
//     },

//     headerLeft: {
//       flexDirection: 'row',
//       alignItems: 'flex-start',
//       flex: 1,
//       minWidth: 0,
//     },

//     headerRight: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       gap: 8,
//       marginLeft: 8,
//     },

//     iconContainer: {
//       width: 36,
//       height: 36,
//       borderRadius: 10,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginRight: 12,
//     },

//     iconPending: {
//       backgroundColor:
//         'rgba(244, 185, 66, 0.12)',
//     },

//     iconComplete: {
//       backgroundColor:
//         'rgba(80, 200, 120, 0.12)',
//     },

//     headerInfo: {
//       flex: 1,
//       minWidth: 0,
//     },

//     title: {
//       fontSize: 16,
//       fontWeight: '600',
//       color: theme.text.primary,
//       marginBottom: 2,
//     },

//     subtitle: {
//       fontSize: 13,
//       color: theme.text.secondary,
//       lineHeight: 18,
//     },

//     date: {
//       fontSize: 12,
//       color: theme.text.muted,
//       fontWeight: '500',
//       marginTop: 4,
//     },

//     countBadge: {
//       paddingHorizontal: 8,
//       paddingVertical: 4,
//       borderRadius: 12,
//     },

//     countBadgePending: {
//       backgroundColor:
//         'rgba(244, 185, 66, 0.12)',
//     },

//     countBadgeComplete: {
//       backgroundColor:
//         'rgba(80, 200, 120, 0.12)',
//     },

//     countText: {
//       fontSize: 11,
//       fontWeight: '600',
//     },

//     countTextPending: {
//       color: theme.status.warning,
//     },

//     countTextComplete: {
//       color: theme.status.success,
//     },

//     progressContainer: {
//       marginTop: 12,
//       marginBottom: 8,
//     },

//     progressBar: {
//       height: 4,
//       backgroundColor: theme.background.sunken,
//       borderRadius: 2,
//       overflow: 'hidden',
//     },

//     progressFill: {
//       height: '100%',
//       backgroundColor:
//         theme.status.success,
//       borderRadius: 2,
//     },

//     expandedContent: {
//       marginTop: 16,
//     },

//     divider: {
//       height: 1,
//       backgroundColor: theme.divider,
//       marginBottom: 16,
//     },

//     cleanersSection: {
//       marginBottom: 16,
//     },

//     sectionTitle: {
//       fontSize: 13,
//       fontWeight: '600',
//       color: theme.text.primary,
//       marginBottom: 12,
//       letterSpacing: 0.3,
//     },

//     cleanersList: {
//       gap: 12,
//     },

//     cleanerCard: {
//       backgroundColor:
//         theme.surface.elevated,
//       borderRadius: 12,
//       padding: 12,
//       borderWidth: 1,
//       borderColor: theme.border.default,
//     },

//     cleanerHeader: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       marginBottom: 12,
//     },

//     cleanerAvatarContainer: {
//       position: 'relative',
//       marginRight: 12,
//     },

//     cleanerAvatar: {
//       width: 40,
//       height: 40,
//       borderRadius: 20,
//     },

//     avatarFallback: {
//       backgroundColor:
//         theme.brand.primary,
//       justifyContent: 'center',
//       alignItems: 'center',
//     },

//     avatarText: {
//       color: theme.button.primaryText,
//       fontSize: 14,
//       fontWeight: '600',
//     },

//     statusIndicator: {
//       position: 'absolute',
//       bottom: 0,
//       right: 0,
//       width: 10,
//       height: 10,
//       borderRadius: 5,
//       borderWidth: 2,
//       borderColor:
//         theme.surface.elevated,
//     },

//     cleanerInfo: {
//       flex: 1,
//       minWidth: 0,
//     },

//     nameRow: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//       marginBottom: 2,
//       gap: 8,
//     },

//     cleanerName: {
//       flex: 1,
//       fontSize: 14,
//       fontWeight: '600',
//       color: theme.text.primary,
//     },

//     cleanerFee: {
//       fontSize: 13,
//       fontWeight: '700',
//       color: theme.text.primary,
//     },

//     cleanerPhone: {
//       fontSize: 12,
//       color: theme.text.secondary,
//     },

//     cleanerFooter: {
//       paddingTop: 12,
//       borderTopWidth: 1,
//       borderTopColor: theme.divider,
//     },

//     actionButtons: {
//       flexDirection: 'row',
//       gap: 8,
//     },

//     actionButton: {
//       flex: 1,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       paddingVertical: 8,
//       paddingHorizontal: 12,
//       borderRadius: 8,
//       gap: 4,
//       minHeight: 32,
//     },

//     approveButton: {
//       backgroundColor:
//         theme.status.success,
//     },

//     rejectButton: {
//       backgroundColor: 'transparent',
//       borderWidth: 1,
//       borderColor: theme.status.error,
//     },

//     approveButtonText: {
//       fontSize: 12,
//       fontWeight: '600',
//       color: theme.text.inverse,
//     },

//     rejectButtonText: {
//       fontSize: 12,
//       fontWeight: '600',
//       color: theme.status.error,
//     },

//     approvedContainer: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       backgroundColor:
//         'rgba(80, 200, 120, 0.08)',
//       padding: 8,
//       borderRadius: 8,
//       gap: 6,
//     },

//     approvedText: {
//       fontSize: 12,
//       fontWeight: '600',
//       color: theme.status.success,
//     },

//     statusContainer: {
//       alignItems: 'center',
//       padding: 6,
//     },

//     statusText: {
//       fontSize: 12,
//       fontWeight: '500',
//     },

//     emptyState: {
//       alignItems: 'center',
//       justifyContent: 'center',
//       padding: 24,
//       backgroundColor:
//         theme.background.sunken,
//       borderRadius: 12,
//       borderWidth: 1,
//       borderColor: theme.border.default,
//     },

//     emptyText: {
//       fontSize: 14,
//       color: theme.text.secondary,
//       marginTop: 8,
//     },

//     footer: {
//       flexDirection: 'row',
//       gap: 8,
//       marginTop: 16,
//       paddingTop: 16,
//       borderTopWidth: 1,
//       borderTopColor: theme.divider,
//     },

//     detailsButton: {
//       flex: 1,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       paddingVertical: 10,
//       backgroundColor:
//         theme.background.sunken,
//       borderRadius: 8,
//       gap: 6,
//       borderWidth: 1,
//       borderColor: theme.border.default,
//     },

//     detailsButtonText: {
//       fontSize: 12,
//       fontWeight: '500',
//       color: theme.text.secondary,
//     },

//     supportButton: {
//       flex: 1,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       paddingVertical: 10,
//       backgroundColor:
//         theme.brand.primaryLight,
//       borderRadius: 8,
//       borderWidth: 1,
//       borderColor: theme.border.focus,
//       gap: 6,
//     },

//     supportButtonText: {
//       fontSize: 12,
//       fontWeight: '600',
//       color: theme.brand.primary,
//     },

//     modalContainer: {
//       flex: 1,
//       justifyContent: 'center',
//       alignItems: 'center',
//       marginTop: 40,
//     },
//   });

// export default PendingApprovalListItem;


import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Text,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  StatusBar,
  ScrollView,
  Dimensions,
} from 'react-native';
import {
  MaterialCommunityIcons,
  Ionicons,
} from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Modal from 'react-native-modal';
import userService from '../../services/connection/userService';
import FeedbackModal from '../shared/Feedback';
import ROUTES from '../../constants/routes';
import { useTheme } from '../../theme';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const PendingApprovalListItem = ({
  item,
  hostId,
  onStatusUpdate,
}) => {
  const { theme, isDark } = useTheme();
  const styles = createStyles(theme);

  const [modalVisible, setModalVisible] = useState(false);
  const [isFeedbackVisible, setFeedbackVisible] = useState(false);
  const [currentFeedbackTo, setCurrentFeedbackTo] = useState('');
  const [currentFeedbackToEmail, setCurrentFeedbackToEmail] =
    useState('');
  const [currentScheduleId, setCurrentScheduleId] =
    useState(null);
  const [isInputFocused, setInputFocused] = useState(false);
  const [approvedCleaners, setApprovedCleaners] = useState(
    new Set()
  );

  const navigation = useNavigation();

  // Find the first pending cleaner
  const pendingCleaner = item.assignedTo?.find(
    (c) => c.status === 'pending_review'
  );

  const cleanerId =
    pendingCleaner?.cleanerId ||
    item.assignedTo?.[0]?.cleanerId;

  const cleanerName = pendingCleaner
    ? `${pendingCleaner.firstname || ''} ${
        pendingCleaner.lastname || ''
      }`.trim()
    : item.assignedTo?.[0]?.firstname || '';

  const openModal = () => setModalVisible(true);
  const closeModal = () => setModalVisible(false);

  const handleUpdateApproved = async (
    schId,
    cleanerId,
    fee
  ) => {
    try {
      const data = {
        scheduleId: schId,
        cleanerId,
        hostId,
        fee,
      };

      const response =
        await userService.updateApproved(data);

      return response;
    } catch (error) {
      console.error(
        'Error updating approval:',
        error
      );
      throw error;
    }
  };

  const handleApproveCleaner = async (
    scheduleId,
    cleanerId,
    fee
  ) => {
    try {
      Alert.alert(
        'Confirm Approval',
        "Approve this cleaner's work and release payment?",
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Approve',
            onPress: async () => {
              try {
                await handleUpdateApproved(
                  scheduleId,
                  cleanerId,
                  fee
                );

                setApprovedCleaners((prev) => {
                  const next = new Set(prev);
                  next.add(cleanerId);
                  return next;
                });

                const cleaner =
                  item.assignedTo.find(
                    (c) =>
                      c.cleanerId === cleanerId
                  );

                if (cleaner) {
                  setCurrentFeedbackTo(cleanerId);
                  setCurrentFeedbackToEmail(
                    cleaner.email || ''
                  );
                  setCurrentScheduleId(scheduleId);
                  setFeedbackVisible(true);
                }

                checkAllCleanersApproved();
              } catch (error) {
                Alert.alert(
                  'Error',
                  'Failed to approve cleaner'
                );
              }
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        'Error',
        'Failed to approve cleaner'
      );
    }
  };

  const handleRejectCleaner = (
    scheduleId,
    cleanerId
  ) => {
    Alert.alert(
      'Request Changes',
      "Request changes to this cleaner's work?",
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Request',
          onPress: () => {
            console.log(
              '❌ Reject cleaner:',
              cleanerId,
              'for schedule:',
              scheduleId
            );
          },
        },
      ]
    );
  };

  const checkAllCleanersApproved = () => {
    const pendingApprovalCleaners =
      item.assignedTo?.filter(
        (cleaner) =>
          cleaner.status === 'pending_review' &&
          !approvedCleaners.has(cleaner.cleanerId)
      ) || [];

    if (pendingApprovalCleaners.length === 0) {
      onStatusUpdate?.(
        item._id,
        'approved'
      );
    }
  };

  const handleFeedbackSubmit = async (
    feedback
  ) => {
    try {
      const data = {
        scheduleId: currentScheduleId,
        cleanerId: currentFeedbackTo,
        email: currentFeedbackToEmail,
        created_on: new Date(),
        ...feedback,
      };

      await userService.sendFeedback(data);

      Alert.alert(
        'Thank You',
        'Your feedback has been submitted!'
      );

      setFeedbackVisible(false);
    } catch (error) {
      Alert.alert(
        'Error',
        'Failed to send feedback. Please try again.'
      );
    }
  };

  const formatName = (
    firstName,
    lastName
  ) => {
    const first =
      firstName?.charAt(0).toUpperCase() || '';

    const last =
      lastName?.charAt(0).toUpperCase() || '';

    return `${first}${last}`;
  };

  const formatCurrency = (amount) => {
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount)) {
      return '$0.00';
    }

    return `$${numericAmount.toFixed(2)}`;
  };

  const getStatusColor = (
    status,
    isApproved
  ) => {
    if (isApproved) {
      return theme.status.success;
    }

    if (status === 'pending_review') {
      return theme.status.warning;
    }

    return theme.text.muted;
  };

  const handleNavigateToProgress = () => {
    if (!item._id) return;

    closeModal();

    navigation.navigate(
      ROUTES.host_task_progress,
      {
        scheduleId: item._id,
        cleanerId,
        mode: 'review',
      }
    );
  };

  const handleNavigateToSupport = () => {
    closeModal();

    navigation.navigate('Support');
  };

  const renderCleanerItem = (
    cleaner,
    index
  ) => {
    const isPendingApproval =
      cleaner.status === 'pending_review';

    const isApproved =
      approvedCleaners.has(
        cleaner.cleanerId
      );

    const statusColor = getStatusColor(
      cleaner.status,
      isApproved
    );

    return (
      <View
        key={
          cleaner.cleanerId ||
          `${cleaner.firstname}-${cleaner.lastname}-${index}`
        }
        style={styles.cleanerCard}
      >
        <View style={styles.cleanerHeader}>
          <View
            style={
              styles.cleanerAvatarContainer
            }
          >
            {cleaner.avatar ? (
              <Image
                source={{
                  uri: cleaner.avatar,
                }}
                style={styles.cleanerAvatar}
              />
            ) : (
              <View
                style={[
                  styles.cleanerAvatar,
                  styles.avatarFallback,
                ]}
              >
                <Text
                  style={styles.avatarText}
                >
                  {formatName(
                    cleaner.firstname,
                    cleaner.lastname
                  )}
                </Text>
              </View>
            )}

            <View
              style={[
                styles.statusIndicator,
                {
                  backgroundColor:
                    statusColor,
                },
              ]}
            />
          </View>

          <View style={styles.cleanerInfo}>
            <View style={styles.nameRow}>
              <Text
                style={styles.cleanerName}
                numberOfLines={1}
              >
                {cleaner.firstname}{' '}
                {cleaner.lastname}
              </Text>

              <Text
                style={styles.cleanerFee}
              >
                {formatCurrency(
                  cleaner.fee || 0
                )}
              </Text>
            </View>

            {!!cleaner.phone && (
              <Text
                style={styles.cleanerPhone}
                numberOfLines={1}
              >
                {cleaner.phone}
              </Text>
            )}
          </View>
        </View>

        {/* Cleaner actions intentionally preserved as disabled/commented functionality */}
        {/*
        <View style={styles.cleanerFooter}>
          {isPendingApproval && !isApproved ? (
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  styles.approveButton,
                ]}
                onPress={() =>
                  handleApproveCleaner(
                    item._id,
                    cleaner.cleanerId,
                    cleaner.fee
                  )
                }
              >
                <MaterialCommunityIcons
                  name="check"
                  size={14}
                  color={theme.text.inverse}
                />

                <Text
                  style={
                    styles.approveButtonText
                  }
                >
                  Approve
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.actionButton,
                  styles.rejectButton,
                ]}
                onPress={() =>
                  handleRejectCleaner(
                    item._id,
                    cleaner.cleanerId
                  )
                }
              >
                <MaterialCommunityIcons
                  name="close"
                  size={14}
                  color={theme.status.error}
                />

                <Text
                  style={
                    styles.rejectButtonText
                  }
                >
                  Request Changes
                </Text>
              </TouchableOpacity>
            </View>
          ) : isApproved ? (
            <View
              style={
                styles.approvedContainer
              }
            >
              <MaterialCommunityIcons
                name="check-circle"
                size={16}
                color={theme.status.success}
              />

              <Text
                style={styles.approvedText}
              >
                Approved
              </Text>
            </View>
          ) : (
            <View
              style={styles.statusContainer}
            >
              <Text
                style={[
                  styles.statusText,
                  {
                    color: statusColor,
                  },
                ]}
              >
                {cleaner.status ||
                  'Assigned'}
              </Text>
            </View>
          )}
        </View>
        */}
      </View>
    );
  };

  const pendingApprovalCount =
    item.assignedTo?.filter(
      (cleaner) =>
        cleaner.status ===
          'pending_review' &&
        !approvedCleaners.has(
          cleaner.cleanerId
        )
    ).length || 0;

  const totalCleaners =
    item.assignedTo?.length || 0;

  const approvalProgress =
    totalCleaners > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((totalCleaners -
              pendingApprovalCount) /
              totalCleaners) *
              100
          )
        )
      : 0;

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

      {/* ====================================== */}
      {/* COMPACT CARD — entire card opens modal */}
      {/* ====================================== */}
      <TouchableOpacity
        style={styles.container}
        activeOpacity={0.9}
        onPress={openModal}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View
              style={[
                styles.iconContainer,
                pendingApprovalCount > 0
                  ? styles.iconPending
                  : styles.iconComplete,
              ]}
            >
              <MaterialCommunityIcons
                name={
                  pendingApprovalCount > 0
                    ? 'clock-alert-outline'
                    : 'check-decagram'
                }
                size={20}
                color={
                  pendingApprovalCount > 0
                    ? theme.status.warning
                    : theme.status.success
                }
              />
            </View>

            <View style={styles.headerInfo}>
              <Text
                style={styles.title}
                numberOfLines={1}
              >
                {item.schedule
                  ?.apartment_name ||
                  'Cleaning'}
              </Text>

              <Text
                style={styles.subtitle}
                numberOfLines={2}
              >
                {item.schedule
                  ?.address ||
                  'Address unavailable'}
              </Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <View
              style={[
                styles.countBadge,
                pendingApprovalCount > 0
                  ? styles.countBadgePending
                  : styles.countBadgeComplete,
              ]}
            >
              <Text
                style={[
                  styles.countText,
                  pendingApprovalCount > 0
                    ? styles.countTextPending
                    : styles.countTextComplete,
                ]}
              >
                {pendingApprovalCount} pending
              </Text>
            </View>
          </View>
        </View>

        {/* Progress Bar */}
        {pendingApprovalCount > 0 && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${approvalProgress}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* View Details visual affordance (no own onPress) */}
        <View style={styles.expandButton}>
          <View style={styles.expandButtonLeft}>
            <View style={styles.detailsIcon}>
              <MaterialCommunityIcons
                name="list-outline"
                size={16}
                color={theme.brand.primary}
              />
            </View>

            <Text style={styles.viewDetailsText}>
              View Details
            </Text>
          </View>

          <MaterialCommunityIcons
            name="chevron-forward"
            size={19}
            color={theme.icon.muted}
          />
        </View>
      </TouchableOpacity>

      {/* ====================================== */}
      {/* DETAILS MODAL */}
      {/* ====================================== */}
      <Modal
        isVisible={modalVisible}
        style={styles.modalStyle}
        onBackdropPress={closeModal}
        onBackButtonPress={closeModal}
        animationIn="slideInUp"
        animationOut="slideOutDown"
        useNativeDriver
        hideModalContentWhileAnimating
      >
        <View style={styles.modalContainer}>
          {/* Modal header */}
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderLeft}>
              <View style={styles.modalHeaderIcon}>
                <MaterialCommunityIcons
                  name="clipboard-check-outline"
                  size={18}
                  color={theme.brand.primary}
                />
              </View>

              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>
                  Review Cleaning
                </Text>

                <Text
                  style={styles.modalSubtitle}
                  numberOfLines={1}
                >
                  {item.schedule
                    ?.apartment_name ||
                    'Cleaning'}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={closeModal}
              style={styles.modalCloseButton}
              hitSlop={{
                top: 10,
                bottom: 10,
                left: 10,
                right: 10,
              }}
            >
              <Ionicons
                name="close"
                size={20}
                color={theme.text.primary}
              />
            </TouchableOpacity>
          </View>

          {/* Scrollable content */}
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={
              styles.modalScrollContent
            }
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionTitle}>
              {pendingApprovalCount > 0
                ? 'Review Required'
                : 'All Approved'}
            </Text>

            {Array.isArray(
              item.assignedTo
            ) &&
            item.assignedTo.length > 0 ? (
              <View style={styles.cleanersList}>
                {item.assignedTo.map(
                  renderCleanerItem
                )}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons
                  name="account-group"
                  size={32}
                  color={theme.icon.muted}
                />

                <Text style={styles.emptyText}>
                  No cleaners assigned
                </Text>
              </View>
            )}

            {/* Footer */}
            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.detailsButton}
                onPress={handleNavigateToProgress}
              >
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={14}
                  color={theme.icon.muted}
                />

                <Text
                  style={styles.detailsButtonText}
                >
                  View Details
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.supportButton}
                onPress={handleNavigateToSupport}
              >
                <MaterialCommunityIcons
                  name="headphones"
                  size={14}
                  color={theme.brand.primary}
                />

                <Text
                  style={styles.supportButtonText}
                >
                  Help
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* ====================================== */}
      {/* FEEDBACK MODAL (unchanged) */}
      {/* ====================================== */}
      <Modal
        isVisible={isFeedbackVisible}
        onBackdropPress={() => {
          if (!isInputFocused) {
            setFeedbackVisible(false);
          }
        }}
        backdropOpacity={0.5}
        animationIn="fadeIn"
        animationOut="fadeOut"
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
            style={styles.modalWrapper}
          >
            <FeedbackModal
              onSubmit={handleFeedbackSubmit}
              feedbackTo={currentFeedbackTo}
              onInputFocus={() =>
                setInputFocused(true)
              }
              onInputBlur={() =>
                setInputFocused(false)
              }
              onClose={() =>
                setFeedbackVisible(false)
              }
            />
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    // ------------------------------------------
    // Card
    // ------------------------------------------
    container: {
      backgroundColor: theme.card.background,
      borderRadius: 16,
      marginHorizontal: 1,
      marginVertical: 8,
      overflow: 'hidden',

      shadowColor:
        theme.shadow?.color || '#000000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity:
        theme.shadow?.opacity || 0.08,
      shadowRadius: 8,
      elevation: 3,

      borderWidth: 1,
      borderColor: theme.card.border,
    },

    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      padding: 16,
      paddingBottom: 12,
    },

    headerLeft: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      flex: 1,
      minWidth: 0,
    },

    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginLeft: 8,
    },

    iconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },

    iconPending: {
      backgroundColor: 'rgba(244, 185, 66, 0.12)',
    },

    iconComplete: {
      backgroundColor: 'rgba(80, 200, 120, 0.12)',
    },

    headerInfo: {
      flex: 1,
      minWidth: 0,
    },

    title: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.text.primary,
      marginBottom: 2,
    },

    subtitle: {
      fontSize: 13,
      color: theme.text.secondary,
      lineHeight: 18,
    },

    countBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },

    countBadgePending: {
      backgroundColor: 'rgba(244, 185, 66, 0.12)',
    },

    countBadgeComplete: {
      backgroundColor: 'rgba(80, 200, 120, 0.12)',
    },

    countText: {
      fontSize: 11,
      fontWeight: '600',
    },

    countTextPending: {
      color: theme.status.warning,
    },

    countTextComplete: {
      color: theme.status.success,
    },

    progressContainer: {
      paddingHorizontal: 16,
      paddingBottom: 12,
    },

    progressBar: {
      height: 4,
      backgroundColor: theme.background.sunken,
      borderRadius: 2,
      overflow: 'hidden',
    },

    progressFill: {
      height: '100%',
      backgroundColor: theme.status.success,
      borderRadius: 2,
    },

    // ------------------------------------------
    // View Details visual bar
    // ------------------------------------------
    expandButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
      backgroundColor: theme.card.background,
    },

    expandButtonLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    detailsIcon: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: theme.brand.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 8,
    },

    viewDetailsText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.brand.primary,
    },

    // ------------------------------------------
    // Modal
    // ------------------------------------------
    modalStyle: {
      margin: 0,
      justifyContent: 'flex-end',
    },

    modalContainer: {
      height: Math.min(SCREEN_HEIGHT * 0.75, 680),
      backgroundColor: theme.background.default,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingBottom: Platform.OS === 'ios' ? 24 : 12,
      overflow: 'hidden',
    },

    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.divider,
    },

    modalHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },

    modalHeaderIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.brand.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 10,
    },

    modalHeaderText: {
      flex: 1,
    },

    modalTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: theme.text.primary,
    },

    modalSubtitle: {
      marginTop: 2,
      fontSize: 12,
      color: theme.text.secondary,
    },

    modalCloseButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.background.sunken,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 8,
    },

    modalScroll: {
      flex: 1,
    },

    modalScrollContent: {
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 24,
    },

    // ------------------------------------------
    // Content
    // ------------------------------------------
    sectionTitle: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.primary,
      marginBottom: 12,
      letterSpacing: 0.3,
    },

    cleanersList: {
      gap: 12,
    },

    cleanerCard: {
      backgroundColor: theme.surface.elevated,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    cleanerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },

    cleanerAvatarContainer: {
      position: 'relative',
      marginRight: 12,
    },

    cleanerAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
    },

    avatarFallback: {
      backgroundColor: theme.brand.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },

    avatarText: {
      color: theme.button.primaryText,
      fontSize: 14,
      fontWeight: '600',
    },

    statusIndicator: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 2,
      borderColor: theme.surface.elevated,
    },

    cleanerInfo: {
      flex: 1,
      minWidth: 0,
    },

    nameRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 2,
      gap: 8,
    },

    cleanerName: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
    },

    cleanerFee: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.text.primary,
    },

    cleanerPhone: {
      fontSize: 12,
      color: theme.text.secondary,
    },

    emptyState: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      backgroundColor: theme.background.sunken,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    emptyText: {
      fontSize: 14,
      color: theme.text.secondary,
      marginTop: 8,
    },

    footer: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 20,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
    },

    detailsButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      backgroundColor: theme.background.sunken,
      borderRadius: 8,
      gap: 6,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    detailsButtonText: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.text.secondary,
    },

    supportButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 10,
      backgroundColor: theme.brand.primaryLight,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border.focus,
      gap: 6,
    },

    supportButtonText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.brand.primary,
    },

    // ------------------------------------------
    // Feedback modal wrapper (avoids name clash with details sheet)
    // ------------------------------------------
    modalWrapper: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 40,
    },
  });

export default PendingApprovalListItem;