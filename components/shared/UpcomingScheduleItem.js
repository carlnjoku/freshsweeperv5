import React, { useContext } from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import moment from 'moment';
import { useNavigation } from '@react-navigation/native';

import ButtonPrimary from './ButtonPrimary';
import ROUTES from '../../constants/routes';
import { AuthContext } from '../../context/AuthContext';
import { tSafe } from '../../utils/tSafe';
import { useTheme } from '../../theme';
import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';


const UpcomingScheduleItem = ({
  item,
  canClockIn = false,
  clockInStatus = {},
  isReplacementPending = false,
}) => {
  const {
    currentUserId,
  } = useContext(AuthContext);

  const navigation = useNavigation();

  const {
    theme,
  } = useTheme();

  const styles = createStyles(theme);


  /*
   * ---------------------------------------------------------
   * CURRENT CLEANER ASSIGNMENT
   * ---------------------------------------------------------
   */

  const cleanerId = String(currentUserId);

  const assignedToForCleaner = item.assignedTo?.find(
    (assignment) => {
      return (
        String(assignment?.cleanerId || '') === cleanerId ||
        String(assignment?.host_removed_cleaner_id || '') === cleanerId ||
        String(assignment?.last_cancelled_cleaner_id || '') === cleanerId
      );
    }
  );


  /*
   * ---------------------------------------------------------
   * CANCELLATION STATUS
   * ---------------------------------------------------------
   */

  const scheduleStatus = (
    item.status ||
    item.schedule?.status ||
    ''
  ).toLowerCase();

  const assignmentStatus = (
    assignedToForCleaner?.status || ''
  ).toLowerCase();

  const isScheduleCancelled = [
    'cancelled',
    'canceled',
    'cancelled_by_host',
    'canceled_by_host',
    'host_cancelled',
    'host_canceled',
  ].includes(scheduleStatus);

  const isUserAssignmentCancelled = [
    'cancelled',
    'canceled',
  ].includes(assignmentStatus);

  const isCancelled =
    isScheduleCancelled ||
    isUserAssignmentCancelled;

  const canViewDetails =
    !!assignedToForCleaner &&
    (
      assignedToForCleaner.status === 'payment_confirmed' ||
      (
        assignedToForCleaner.replacement === true &&
        !!assignedToForCleaner.replacementAssignedAt
      )
    );
  /*
   * ---------------------------------------------------------
   * HOST CANCELLED THE ENTIRE SCHEDULE
   *
   * Render a dedicated cancellation card instead of
   * the normal Upcoming schedule interface.
   *
   * This is intentionally checked before HIDE PAST ITEMS
   * so the cancellation card is not accidentally hidden.
   * ---------------------------------------------------------
   */

  if (isScheduleCancelled) {
    return (
      <View style={styles.cancelledCard}>

        {/* HEADER */}

        <View style={styles.cancelledCardHeader}>

          <View style={styles.cancelledIcon}>
            <Text style={styles.cancelledIconText}>
              !
            </Text>
          </View>

          <View style={styles.cancelledCardTitleContainer}>

            <Text style={styles.cancelledCardTitle}>
              Schedule Cancelled
            </Text>

            <Text style={styles.cancelledCardSubtitle}>
              Cancelled by the host
            </Text>

          </View>

        </View>


        {/* PROPERTY DETAILS */}

        <Text style={styles.cancelledApartment}>
          {item.schedule?.apartment_name}
        </Text>

        <Text style={styles.cancelledAddress}>
          {item.schedule?.address}
        </Text>


        {/* SCHEDULE DATE AND TIME */}

        <View style={styles.cancelledDateContainer}>

          <Text style={styles.cancelledDate}>
            {moment(
              item.schedule?.cleaning_date
            ).format('ddd, MMM DD, YYYY')}
          </Text>

          <Text style={styles.cancelledDate}>
            {moment(
              item.schedule?.cleaning_time,
              [
                'HH:mm:ss',
                'h:mm:ss A',
                'h:mm A',
              ]
            ).format('h:mm A')}
          </Text>

        </View>


        {/* CANCELLATION MESSAGE */}

        <View style={styles.cancelledMessageContainer}>

          <Text style={styles.cancelledMessage}>
            This schedule has been cancelled by the host.
            You are no longer expected to complete this cleaning.
          </Text>

        </View>

      </View>
    );
  }


  /*
   * ---------------------------------------------------------
   * HIDE PAST ITEMS
   * ---------------------------------------------------------
   */

  if (clockInStatus.status === 'past') {
    return null;
  }


  /*
   * ---------------------------------------------------------
   * COUNTDOWN / STATUS MESSAGE
   * ---------------------------------------------------------
   */

  const getCountdownMessage = () => {

    /*
     * Cancelled individual cleaner assignment
     */

    if (isCancelled) {

      if (isUserAssignmentCancelled) {
        return tSafe(
          'assignment_cancelled',
          'Your assignment has been cancelled'
        );
      }

      if (isScheduleCancelled) {
        return tSafe(
          'job_cancelled',
          'This job has been cancelled'
        );
      }
    }

    


    /*
     * Within one hour
     */

    if (
      clockInStatus.status === 'within_1_hour'
    ) {
      return clockInStatus.message;
    }


    /*
     * Future schedule
     */

    if (
      clockInStatus.status === 'future'
    ) {
      const cleaningStart = new Date(
        `${item.schedule.cleaning_date}T${item.schedule.cleaning_time}Z`
      );

      const now = new Date();

      const timeDiff =
        cleaningStart.getTime() -
        now.getTime();


      if (timeDiff <= 0) {
        return tSafe(
          'clock_in_available_now',
          'Clock-in available now'
        );
      }


      const hoursLeft = Math.floor(
        timeDiff / (60 * 60 * 1000)
      );

      const minutesLeft = Math.floor(
        (
          timeDiff % (60 * 60 * 1000)
        ) / (60 * 1000)
      );


      let template;


      if (hoursLeft > 0) {

        template = tSafe(
          'clock_in_available_hours1',
          'Clock-in available in {hours}h {minutes}m'
        );

        return template
          .replace('{hours}', hoursLeft)
          .replace('{minutes}', minutesLeft);
      }


      template = tSafe(
        'clock_in_available_minutes1',
        'Clock-in available in {minutes}m'
      );

      return template.replace(
        '{minutes}',
        minutesLeft
      );
    }


    return null;
  };


  const countdownMessage =
    getCountdownMessage();


  /*
   * ---------------------------------------------------------
   * USER-SPECIFIC CANCELLATION MESSAGE
   * ---------------------------------------------------------
   */

  const userCancelledMessage =
    isUserAssignmentCancelled
      ? tSafe(
          'assignment_cancelled_message',
          'Your assignment was cancelled'
        )
      : null;


  /*
   * ---------------------------------------------------------
   * RENDER NORMAL UPCOMING SCHEDULE
   * ---------------------------------------------------------
   */

  return (
    <View>

      <View style={styles.container}>


        {/* ----------------------------------------------- */}
        {/* DATE / TIME */}
        {/* ----------------------------------------------- */}

        <View style={styles.dateTime}>

          <Text
            style={[
              styles.date,
              isCancelled && styles.cancelledText,
            ]}
          >
            {moment(
              item.schedule.cleaning_date
            ).format('ddd MMM DD')}
          </Text>


          <Text
            style={[
              styles.time,
              isCancelled && styles.cancelledText,
            ]}
          >
            {moment(
              item.schedule.cleaning_time,
              'h:mm:ss A'
            ).format('h:mm A')}
          </Text>

        </View>


        {/* ----------------------------------------------- */}
        {/* TIMELINE */}
        {/* ----------------------------------------------- */}

        <View style={styles.dotline}>

          <View
            style={[
              styles.dot,

              isCancelled
                ? styles.dotCancelled
                : canClockIn
                ? styles.dotActive
                : styles.dotUpcoming,
            ]}
          />

          <View style={styles.line} />

        </View>


        {/* ----------------------------------------------- */}
        {/* JOB DETAILS */}
        {/* ----------------------------------------------- */}

        <View style={styles.taskDetails}>

          <Text
            style={[
              styles.task,
              isCancelled && styles.cancelledText,
            ]}
          >
            {
              item.schedule.apartment_name
            }
          </Text>


          <Text
            style={[
              styles.apartment,
              isCancelled && styles.cancelledText,
            ]}
          >
            {
              item.schedule.address
            }
          </Text>
          {isReplacementPending && (
            <View style={styles.replacementPendingContainer}>
              <View style={styles.replacementPendingHeader}>
                <MaterialCommunityIcons
                  name="account-clock-outline"
                  size={20}
                  color={theme.status.warning}
                />

                <Text style={styles.replacementPendingTitle}>
                  Replacement Pending
                </Text>
              </View>

              <Text style={styles.replacementPendingText}>
                {String(
                  assignedToForCleaner?.last_cancelled_cleaner_id || ''
                ) === cleanerId ||
                assignedToForCleaner?.replacement_reason === 'cleaner_cancelled'
                  ? 'Your cancellation has been recorded. You are no longer expected to complete this cleaning. The host will be notified so a replacement cleaner can be arranged.'
                  : 'The host has removed you from this cleaning assignment and is looking for a replacement cleaner. You are no longer expected to complete this cleaning.'}
              </Text>
            </View>
          )}


          


          {/* ------------------------------------------- */}
          {/* USER CANCELLATION */}
          {/* ------------------------------------------- */}

          {userCancelledMessage && (

            <View style={styles.userCancelledContainer}>

              <Text style={styles.userCancelledText}>
                {
                  userCancelledMessage
                }
              </Text>

            </View>

          )}


          {/* ------------------------------------------- */}
          {/* JOB CANCELLATION */}
          {/* ------------------------------------------- */}

          {isScheduleCancelled &&
            !isUserAssignmentCancelled && (

              <View style={styles.cancelledContainer}>

                <Text style={styles.cancelledText}>
                  {tSafe(
                    'job_cancelled_label',
                    'Job Cancelled'
                  )}
                </Text>

              </View>

            )}


          {/* ------------------------------------------- */}
          {/* CLOCK-IN BUTTON */}
          {/* ------------------------------------------- */}

          {!isCancelled &&
           !isReplacementPending &&
            canClockIn && (
            // countdownMessage (

              <View style={styles.action}>

                <ButtonPrimary
                  title={tSafe(
                    'clock_in_button',
                    'Clock-In'
                  )}

                  onPress={() =>
                    navigation.navigate(
                      ROUTES.cleaner_clock_in,
                      {
                        scheduleId: item._id,

                        schedule: item,

                        cleaner: assignedToForCleaner,
                      }
                    )
                  }
                />

              </View>

            )}


          {/* ------------------------------------------- */}
          {/* COUNTDOWN / VIEW DETAILS */}
          {/* ------------------------------------------- */}

          

          {/* {!isCancelled &&
            !canClockIn &&
            countdownMessage && (

              <>

                <View style={styles.countdownContainer}>

                  <Text style={styles.countdownText}>
                    {
                      countdownMessage
                    }
                  </Text>

                </View>


                <View style={styles.action}>

                  <ButtonPrimary
                    title={tSafe(
                      'view_details_button',
                      'View Details'
                    )}

                    onPress={() =>
                      navigation.navigate(
                        ROUTES.cleaner_schedule_details_view,
                        {
                          item: item._id,

                          scheduleId: item._id,
                        }
                      )
                    }
                  />

                </View>

              </>

            )} */}

            {/* ------------------------------------------- */}
              {/* COUNTDOWN */}
              {/* ------------------------------------------- */}

              {!isCancelled && countdownMessage && (
                <View style={styles.countdownContainer}>
                  <Text style={styles.countdownText}>
                    {countdownMessage}
                  </Text>
                </View>
              )}

{/* ------------------------------------------- */}
{/* VIEW DETAILS */}
{/* ------------------------------------------- */}

{!isCancelled && canViewDetails && (
  <View style={styles.action}>
    <ButtonPrimary
      title={tSafe(
        'view_details_button',
        'View Details'
      )}
      onPress={() =>
        navigation.navigate(
          ROUTES.cleaner_schedule_details_view,
          {
            item: item._id,
            scheduleId: item._id,
          }
        )
      }
    />
  </View>
)}

        </View>

      </View>

    </View>
  );
};


/*
 * ---------------------------------------------------------
 * THEMED STYLES
 * ---------------------------------------------------------
 */

const createStyles = (theme) =>
  StyleSheet.create({

    /*
     * Main timeline row
     */

    container: {
      flexDirection: 'row',
      marginBottom: 0,
      marginTop: 5,
    },


    /*
     * Timeline
     */

    dotline: {
      flex: 0.05,
      height: '100%',
      alignItems: 'flex-start',
    },

    line: {
      borderLeftWidth: 0.7,

      borderLeftColor:
        theme.border.default,

      minHeight: 78,

      marginHorizontal: 5,
      marginVertical: 0,
    },


    /*
     * Date / time
     */

    dateTime: {
      flex: 0.25,
      alignItems: 'flex-end',
      marginRight: 5,
    },

    date: {
      marginTop: -4,

      fontSize: 14,

      fontWeight: '500',

      color:
        theme.text.primary,
    },

    time: {
      marginTop: 4,

      fontSize: 12,

      color:
        theme.text.secondary,
    },


    /*
     * Job details
     */

    taskDetails: {
      flex: 0.7,

      alignItems: 'flex-start',

      width: '100%',

      marginTop: -5,
    },

    task: {
      fontWeight: '500',

      fontSize: 15,

      color:
        theme.text.primary,
    },

    apartment: {
      color:
        theme.text.secondary,

      fontSize: 13,

      marginTop: 2,
    },


    /*
     * Timeline dots
     */

    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginBottom: 5,
    },

    dotActive: {
      backgroundColor:
        theme.status.success,
    },

    dotUpcoming: {
      backgroundColor:
        theme.brand.primary,
    },

    dotCancelled: {
      backgroundColor:
        theme.text.disabled,
    },


    /*
     * Action buttons
     */

    action: {
      flexDirection: 'row',

      justifyContent: 'space-evenly',

      marginTop: -5,

      marginBottom: 5,
    },


    /*
     * User assignment cancellation
     *
     * Neutral dark-mode-safe surface with
     * warning semantic color.
     */

    userCancelledContainer: {
      backgroundColor:
        theme.background.sunken,

      paddingHorizontal: 12,
      paddingVertical: 8,

      borderRadius: 6,

      marginTop: 8,

      borderWidth: 1,

      borderColor:
        theme.status.warning,
    },

    userCancelledText: {
      color:
        theme.status.warning,

      fontWeight: '500',
    },


    /*
     * General job cancellation
     */

    cancelledContainer: {
      backgroundColor:
        theme.background.sunken,

      paddingHorizontal: 12,
      paddingVertical: 8,

      borderRadius: 6,

      marginTop: 8,

      borderWidth: 1,

      borderColor:
        theme.status.error,
    },

    cancelledText: {
      color:
        theme.status.error,

      textDecorationLine: 'line-through',
    },


    /*
     * Host schedule cancellation card
     */

    cancelledCard: {
      marginTop: 10,
      marginBottom: 15,
      padding: 16,
      borderRadius: 12,

      backgroundColor:
        theme.background.sunken,

      borderWidth: 1,

      borderColor:
        theme.status.error,
    },

    cancelledCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 14,
    },

    cancelledIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,

      backgroundColor:
        theme.background.sunken,

      borderWidth: 1,

      borderColor:
        theme.status.error,

      alignItems: 'center',
      justifyContent: 'center',

      marginRight: 12,
    },

    cancelledIconText: {
      color:
        theme.status.error,

      fontSize: 23,
      fontWeight: 'bold',
    },

    cancelledCardTitleContainer: {
      flex: 1,
    },

    cancelledCardTitle: {
      color:
        theme.status.error,

      fontSize: 16,
      fontWeight: '700',
    },

    cancelledCardSubtitle: {
      color:
        theme.text.secondary,

      fontSize: 12,
      marginTop: 3,
    },

    cancelledApartment: {
      color:
        theme.text.primary,

      fontSize: 15,
      fontWeight: '600',

      marginBottom: 4,
    },

    cancelledAddress: {
      color:
        theme.text.secondary,

      fontSize: 13,

      marginBottom: 12,
    },

    cancelledDateContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',

      paddingVertical: 10,

      borderTopWidth: 1,
      borderBottomWidth: 1,

      borderColor:
        theme.border.default,
    },

    cancelledDate: {
      color:
        theme.text.secondary,

      fontSize: 12,
      fontWeight: '500',
    },

    cancelledMessageContainer: {
      marginTop: 12,
    },

    cancelledMessage: {
      color:
        theme.text.secondary,

      fontSize: 13,
      lineHeight: 20,
    },


    /*
     * Countdown
     */

    countdownContainer: {
      backgroundColor:
        theme.background.sunken,

      paddingHorizontal: 12,
      paddingVertical: 8,

      borderRadius: 6,

      marginTop: 8,

      borderWidth: 1,

      borderColor:
        theme.status.warning,
    },

    countdownText: {
      color:
        theme.status.warning,

      fontSize: 12,

      fontWeight: '500',
    },


    /*
     * Past state
     *
     * Kept for compatibility if this style is
     * used later.
     */

    pastContainer: {
      backgroundColor:
        theme.background.sunken,

      paddingHorizontal: 12,
      paddingVertical: 8,

      borderRadius: 6,

      marginTop: 8,

      borderWidth: 1,

      borderColor:
        theme.status.error,
    },

    pastText: {
      color:
        theme.status.error,
      fontSize: 12,
      fontWeight: '500',
    },

    replacementPendingContainer: {
      backgroundColor: theme.background.sunken,
      paddingHorizontal: 12,
      paddingVertical: 12,
      borderRadius: 8,
      marginTop: 10,
      borderWidth: 1,
      borderColor: theme.status.warning,
    },
    
    replacementPendingHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },
    
    replacementPendingTitle: {
      color: theme.status.warning,
      fontSize: 14,
      fontWeight: '700',
      marginLeft: 8,
    },
    
    replacementPendingText: {
      color: theme.text.secondary,
      fontSize: 12,
      lineHeight: 19,
    },
  });


export default UpcomingScheduleItem;



// import React, { useContext } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
// } from 'react-native';

// import moment from 'moment';
// import { useNavigation } from '@react-navigation/native';

// import ButtonPrimary from './ButtonPrimary';
// import ROUTES from '../../constants/routes';
// import { AuthContext } from '../../context/AuthContext';
// import { tSafe } from '../../utils/tSafe';
// import { useTheme } from '../../theme';


// const UpcomingScheduleItem = ({
//   item,
//   canClockIn = false,
//   clockInStatus = {},
// }) => {
//   const {
//     currentUserId,
//   } = useContext(AuthContext);

//   const navigation =
//     useNavigation();

//   const {
//     theme,
//   } = useTheme();

//   const styles =
//     createStyles(theme);


//   /*
//    * ---------------------------------------------------------
//    * CURRENT CLEANER ASSIGNMENT
//    * ---------------------------------------------------------
//    */

//   const assignedToForCleaner =
//     item.assignedTo?.find(
//       (cleaner) =>
//         cleaner.cleanerId ===
//         currentUserId
//     );


//   /*
//    * ---------------------------------------------------------
//    * CANCELLATION STATUS
//    * ---------------------------------------------------------
//    */

//   const isScheduleCancelled =
//     item.status
//       ?.toLowerCase() ===
//     'cancelled';

//   const isUserAssignmentCancelled =
//     assignedToForCleaner
//       ?.status
//       ?.toLowerCase() ===
//     'cancelled';

//   const isCancelled =
//     isScheduleCancelled ||
//     isUserAssignmentCancelled;


//   /*
//    * ---------------------------------------------------------
//    * HIDE PAST ITEMS
//    * ---------------------------------------------------------
//    */

//   if (
//     clockInStatus.status ===
//     'past'
//   ) {
//     return null;
//   }


//   /*
//    * ---------------------------------------------------------
//    * COUNTDOWN / STATUS MESSAGE
//    * ---------------------------------------------------------
//    */

//   const getCountdownMessage =
//     () => {
//       /*
//        * Cancelled assignment/job
//        */
//       if (isCancelled) {
//         if (
//           isUserAssignmentCancelled
//         ) {
//           return tSafe(
//             'assignment_cancelled',
//             'Your assignment has been cancelled'
//           );
//         }

//         if (
//           isScheduleCancelled
//         ) {
//           return tSafe(
//             'job_cancelled',
//             'This job has been cancelled'
//           );
//         }
//       }


//       /*
//        * Within one hour
//        */
//       if (
//         clockInStatus.status ===
//         'within_1_hour'
//       ) {
//         return clockInStatus.message;
//       }


//       /*
//        * Future schedule
//        */
//       if (
//         clockInStatus.status ===
//         'future'
//       ) {
//         const cleaningStart =
//           new Date(
//             `${item.schedule.cleaning_date}T${item.schedule.cleaning_time}Z`
//           );

//         const now =
//           new Date();

//         const timeDiff =
//           cleaningStart.getTime() -
//           now.getTime();


//         if (timeDiff <= 0) {
//           return tSafe(
//             'clock_in_available_now',
//             'Clock-in available now'
//           );
//         }


//         const hoursLeft =
//           Math.floor(
//             timeDiff /
//               (60 * 60 * 1000)
//           );

//         const minutesLeft =
//           Math.floor(
//             (timeDiff %
//               (60 * 60 * 1000)) /
//               (60 * 1000)
//           );


//         let template;


//         if (hoursLeft > 0) {
//           template = tSafe(
//             'clock_in_available_hours1',
//             'Clock-in available in {hours}h {minutes}m'
//           );

//           return template
//             .replace(
//               '{hours}',
//               hoursLeft
//             )
//             .replace(
//               '{minutes}',
//               minutesLeft
//             );
//         }


//         template = tSafe(
//           'clock_in_available_minutes1',
//           'Clock-in available in {minutes}m'
//         );

//         return template.replace(
//           '{minutes}',
//           minutesLeft
//         );
//       }


//       return null;
//     };


//   const countdownMessage =
//     getCountdownMessage();


//   /*
//    * ---------------------------------------------------------
//    * USER-SPECIFIC CANCELLATION MESSAGE
//    * ---------------------------------------------------------
//    */

//   const userCancelledMessage =
//     isUserAssignmentCancelled
//       ? tSafe(
//           'assignment_cancelled_message',
//           'Your assignment was cancelled'
//         )
//       : null;


//   /*
//    * ---------------------------------------------------------
//    * RENDER
//    * ---------------------------------------------------------
//    */

//   return (
//     <View>
//       <View
//         style={styles.container}
//       >

//         {/* ----------------------------------------------- */}
//         {/* DATE / TIME */}
//         {/* ----------------------------------------------- */}

//         <View
//           style={
//             styles.dateTime
//           }
//         >
//           <Text
//             style={[
//               styles.date,
//               isCancelled &&
//                 styles.cancelledText,
//             ]}
//           >
//             {moment(
//               item.schedule.cleaning_date
//             ).format(
//               'ddd MMM DD'
//             )}
//           </Text>

//           <Text
//             style={[
//               styles.time,
//               isCancelled &&
//                 styles.cancelledText,
//             ]}
//           >
//             {moment(
//               item.schedule.cleaning_time,
//               'h:mm:ss A'
//             ).format(
//               'h:mm A'
//             )}
//           </Text>
//         </View>


//         {/* ----------------------------------------------- */}
//         {/* TIMELINE */}
//         {/* ----------------------------------------------- */}

//         <View
//           style={styles.dotline}
//         >
//           <View
//             style={[
//               styles.dot,

//               isCancelled
//                 ? styles.dotCancelled
//                 : canClockIn
//                 ? styles.dotActive
//                 : styles.dotUpcoming,
//             ]}
//           />

//           <View
//             style={styles.line}
//           />
//         </View>


//         {/* ----------------------------------------------- */}
//         {/* JOB DETAILS */}
//         {/* ----------------------------------------------- */}

//         <View
//           style={
//             styles.taskDetails
//           }
//         >
//           <Text
//             style={[
//               styles.task,
//               isCancelled &&
//                 styles.cancelledText,
//             ]}
//           >
//             {
//               item.schedule
//                 .apartment_name
//             }
//           </Text>

//           <Text
//             style={[
//               styles.apartment,
//               isCancelled &&
//                 styles.cancelledText,
//             ]}
//           >
//             {
//               item.schedule
//                 .address
//             }
//           </Text>


//           {/* ------------------------------------------- */}
//           {/* USER CANCELLATION */}
//           {/* ------------------------------------------- */}

//           {userCancelledMessage && (
//             <View
//               style={
//                 styles.userCancelledContainer
//               }
//             >
//               <Text
//                 style={
//                   styles.userCancelledText
//                 }
//               >
//                 {
//                   userCancelledMessage
//                 }
//               </Text>
//             </View>
//           )}


//           {/* ------------------------------------------- */}
//           {/* JOB CANCELLATION */}
//           {/* ------------------------------------------- */}

//           {isScheduleCancelled &&
//             !isUserAssignmentCancelled && (
//               <View
//                 style={
//                   styles.cancelledContainer
//                 }
//               >
//                 <Text
//                   style={
//                     styles.cancelledText
//                   }
//                 >
//                   {tSafe(
//                     'job_cancelled_label',
//                     'Job Cancelled'
//                   )}
//                 </Text>
//               </View>
//             )}


//           {/* ------------------------------------------- */}
//           {/* CLOCK-IN BUTTON */}
//           {/* ------------------------------------------- */}

//           {!isCancelled &&
//             canClockIn && (
//               <View
//                 style={
//                   styles.action
//                 }
//               >
//                 <ButtonPrimary
//                   title={tSafe(
//                     'clock_in_button',
//                     'Clock-In'
//                   )}
//                   onPress={() =>
//                     navigation.navigate(
//                       ROUTES.cleaner_clock_in,
//                       {
//                         scheduleId:
//                           item._id,

//                         schedule:
//                           item,

//                         cleaner:
//                           assignedToForCleaner,
//                       }
//                     )
//                   }
//                 />
//               </View>
//             )}


//           {/* ------------------------------------------- */}
//           {/* COUNTDOWN / VIEW DETAILS */}
//           {/* ------------------------------------------- */}

//           {!isCancelled &&
//             !canClockIn &&
//             countdownMessage && (
//               <>
//                 <View
//                   style={
//                     styles.countdownContainer
//                   }
//                 >
//                   <Text
//                     style={
//                       styles.countdownText
//                     }
//                   >
//                     {
//                       countdownMessage
//                     }
//                   </Text>
//                 </View>

//                 <View
//                   style={
//                     styles.action
//                   }
//                 >
//                   <ButtonPrimary
//                     title={tSafe(
//                       'view_details_button',
//                       'View Details'
//                     )}
//                     onPress={() =>
//                       navigation.navigate(
//                         ROUTES.cleaner_schedule_details_view,
//                         {
//                           item:
//                             item._id,

//                           scheduleId:
//                             item._id,
//                         }
//                       )
//                     }
//                   />
//                 </View>
//               </>
//             )}
//         </View>
//       </View>
//     </View>
//   );
// };


// /*
//  * ---------------------------------------------------------
//  * THEMED STYLES
//  * ---------------------------------------------------------
//  */

// const createStyles = (
//   theme
// ) =>
//   StyleSheet.create({

//     /*
//      * Main timeline row
//      */
//     container: {
//       flexDirection: 'row',
//       marginBottom: 0,
//       marginTop: 5,
//     },


//     /*
//      * Timeline
//      */
//     dotline: {
//       flex: 0.05,
//       height: '100%',
//       alignItems:
//         'flex-start',
//     },

//     line: {
//       borderLeftWidth: 0.7,

//       borderLeftColor:
//         theme.border.default,

//       minHeight: 78,

//       marginHorizontal: 5,
//       marginVertical: 0,
//     },


//     /*
//      * Date / time
//      */
//     dateTime: {
//       flex: 0.25,
//       alignItems: 'flex-end',
//       marginRight: 5,
//     },

//     date: {
//       marginTop: -4,

//       fontSize: 14,

//       fontWeight: '500',

//       color:
//         theme.text.primary,
//     },

//     time: {
//       marginTop: 4,

//       fontSize: 12,

//       color:
//         theme.text.secondary,
//     },


//     /*
//      * Job details
//      */
//     taskDetails: {
//       flex: 0.7,

//       alignItems:
//         'flex-start',

//       width: '100%',

//       marginTop: -5,
//     },

//     task: {
//       fontWeight: '500',

//       fontSize: 15,

//       color:
//         theme.text.primary,
//     },

//     apartment: {
//       color:
//         theme.text.secondary,

//       fontSize: 13,

//       marginTop: 2,
//     },


//     /*
//      * Timeline dots
//      */
//     dot: {
//       width: 10,
//       height: 10,
//       borderRadius: 5,
//       marginBottom: 5,
//     },

//     dotActive: {
//       backgroundColor:
//         theme.status.success,
//     },

//     dotUpcoming: {
//       backgroundColor:
//         theme.brand.primary,
//     },

//     dotCancelled: {
//       backgroundColor:
//         theme.text.disabled,
//     },


//     /*
//      * Action buttons
//      */
//     action: {
//       flexDirection: 'row',

//       justifyContent:
//         'space-evenly',

//       marginTop: -5,

//       marginBottom: 5,
//     },


//     /*
//      * User assignment cancellation
//      *
//      * Neutral dark-mode-safe surface with
//      * warning semantic color.
//      */
//     userCancelledContainer: {
//       backgroundColor:
//         theme.background.sunken,

//       paddingHorizontal: 12,
//       paddingVertical: 8,

//       borderRadius: 6,

//       marginTop: 8,

//       borderWidth: 1,

//       borderColor:
//         theme.status.warning,
//     },

//     userCancelledText: {
//       color:
//         theme.status.warning,

//       fontWeight: '500',
//     },


//     /*
//      * General job cancellation
//      */
//     cancelledContainer: {
//       backgroundColor:
//         theme.background.sunken,

//       paddingHorizontal: 12,
//       paddingVertical: 8,

//       borderRadius: 6,

//       marginTop: 8,

//       borderWidth: 1,

//       borderColor:
//         theme.status.error,
//     },

//     cancelledText: {
//       color:
//         theme.status.error,

//       textDecorationLine:
//         'line-through',
//     },


//     /*
//      * Countdown
//      */
//     countdownContainer: {
//       backgroundColor:
//         theme.background.sunken,

//       paddingHorizontal: 12,
//       paddingVertical: 8,

//       borderRadius: 6,

//       marginTop: 8,

//       borderWidth: 1,

//       borderColor:
//         theme.status.warning,
//     },

//     countdownText: {
//       color:
//         theme.status.warning,

//       fontSize: 12,

//       fontWeight: '500',
//     },


//     /*
//      * Past state
//      *
//      * Kept for compatibility if this style is
//      * used later.
//      */
//     pastContainer: {
//       backgroundColor:
//         theme.background.sunken,

//       paddingHorizontal: 12,
//       paddingVertical: 8,

//       borderRadius: 6,

//       marginTop: 8,

//       borderWidth: 1,

//       borderColor:
//         theme.status.error,
//     },

//     pastText: {
//       color:
//         theme.status.error,

//       fontSize: 12,

//       fontWeight: '500',
//     },
//   });


// export default UpcomingScheduleItem;








// import React, { useContext } from 'react';
// import { View, Text, StyleSheet } from 'react-native';
// import COLORS from '../../constants/colors';
// import moment from 'moment';
// import ROUTES from '../../constants/routes';
// import { useNavigation } from '@react-navigation/native';
// import ButtonPrimary from './ButtonPrimary';
// import { AuthContext } from '../../context/AuthContext';
// import { tSafe } from '../../utils/tSafe'; // added import

// const UpcomingScheduleItem = ({ item, canClockIn = false, clockInStatus = {} }) => {
//   const { currentUserId } = useContext(AuthContext);
//   const navigation = useNavigation();

//   const assignedToForCleaner = item.assignedTo?.find(
//     (cleaner) => cleaner.cleanerId === currentUserId
//   );

//   // Check if schedule is cancelled OR current user's assignment is cancelled
//   const isScheduleCancelled = item.status?.toLowerCase() === 'cancelled';
//   const isUserAssignmentCancelled = assignedToForCleaner?.status?.toLowerCase() === 'cancelled';
//   const isCancelled = isScheduleCancelled || isUserAssignmentCancelled;

//   // ✅ Hide this item if the cleaning time has passed
//   if (clockInStatus.status === 'past') {
//     return null;
//   }

//   const getCountdownMessage = () => {
//     if (isCancelled) {
//       if (isUserAssignmentCancelled) {
//         return tSafe('assignment_cancelled', 'Your assignment has been cancelled');
//       } else if (isScheduleCancelled) {
//         return tSafe('job_cancelled', 'This job has been cancelled');
//       }
//     }
  
//     if (clockInStatus.status === 'within_1_hour') {
//       return clockInStatus.message;
//     } else if (clockInStatus.status === 'future') {
//       const cleaningStart = new Date(`${item.schedule.cleaning_date}T${item.schedule.cleaning_time}Z`);
//       const now = new Date();
//       const timeDiff = cleaningStart.getTime() - now.getTime();
  
//       if (timeDiff <= 0) {
//         return tSafe('clock_in_available_now', 'Clock‑in available now');
//       }
  
//       const hoursLeft = Math.floor(timeDiff / (60 * 60 * 1000));
//       const minutesLeft = Math.floor((timeDiff % (60 * 60 * 1000)) / (60 * 1000));
  
//       let template;
//       if (hoursLeft > 0) {
//         template = tSafe('clock_in_available_hours1', 'Clock‑in available in {hours}h {minutes}m');
//         return template.replace('{hours}', hoursLeft).replace('{minutes}', minutesLeft);
//       } else {
//         template = tSafe('clock_in_available_minutes1', 'Clock‑in available in {minutes}m');
//         return template.replace('{minutes}', minutesLeft);
//       }
//     }
//     return null;
//   };

//   const countdownMessage = getCountdownMessage();

//   const userCancelledMessage = isUserAssignmentCancelled
//     ? tSafe('assignment_cancelled_message', 'Your assignment was cancelled')
//     : null;

//   return (
//     <View>
//       <View style={styles.container}>
//         <View style={styles.date_time}>
//           <Text
//             style={[
//               styles.date,
//               isCancelled && styles.cancelledText,
//             ]}
//           >
//             {moment(item.schedule.cleaning_date).format('ddd MMM DD')}
//           </Text>
//           <Text
//             style={[
//               styles.time,
//               isCancelled && styles.cancelledText,
//             ]}
//           >
//             {moment(item.schedule.cleaning_time, 'h:mm:ss A').format('h:mm A')}
//           </Text>
//         </View>

//         <View style={styles.dotline}>
//           <View
//             style={[
//               styles.dot,
//               isCancelled
//                 ? styles.dotCancelled
//                 : canClockIn
//                 ? styles.dotActive
//                 : styles.dotUpcoming,
//             ]}
//           />
//           <View style={styles.line} />
//         </View>

//         <View style={styles.task_details}>
//           <Text
//             style={[
//               styles.task,
//               isCancelled && styles.cancelledText,
//             ]}
//           >
//             {item.schedule.apartment_name}
//           </Text>
//           <Text
//             style={[
//               styles.apartment,
//               isCancelled && styles.cancelledText,
//             ]}
//           >
//             {item.schedule.address}
//           </Text>

//           {/* User‑specific cancelled message */}
//           {userCancelledMessage && (
//             <View style={styles.userCancelledContainer}>
//               <Text style={styles.userCancelledText}>{userCancelledMessage}</Text>
//             </View>
//           )}

//           {/* General cancelled message */}
//           {isScheduleCancelled && !isUserAssignmentCancelled && (
//             <View style={styles.cancelledContainer}>
//               <Text style={styles.cancelledText}>
//                 {tSafe('job_cancelled_label', 'Job Cancelled')}
//               </Text>
//             </View>
//           )}

//           {/* Clock-In Button */}
//           {!isCancelled && canClockIn && (
//             <View style={styles.action}>
//               <ButtonPrimary
//                 title={tSafe('clock_in_button', 'Clock‑In')}
//                 onPress={() =>
//                   navigation.navigate(ROUTES.cleaner_clock_in, {
//                     scheduleId: item._id,
//                     schedule: item,
//                     cleaner: assignedToForCleaner,
//                   })
//                 }
//               />
//             </View>
//           )}

//           {/* Countdown / View Details */}
//           {!isCancelled && !canClockIn && countdownMessage && (
//             <>
//               <View style={styles.countdownContainer}>
//                 <Text style={styles.countdownText}>{countdownMessage}</Text>
//               </View>
//               <View style={styles.action}>
//                 <ButtonPrimary
//                   title={tSafe('view_details_button', 'View Details')}
//                   onPress={() =>
//                     navigation.navigate(ROUTES.cleaner_schedule_details_view, {
//                       item: item._id,
//                       scheduleId: item._id,
//                     })
//                   }
//                 />
//               </View>
//             </>
//           )}
//         </View>
//       </View>
//     </View>
//   );
// };

// const styles = StyleSheet.create({
//   // ... (same styles, no changes needed)
//   container: {
//     flexDirection: 'row',
//     marginBottom: 0,
//     marginTop: 5,
//   },
//   dotline: {
//     flex: 0.05,
//     height: '100%',
//     alignItems: 'flex-start',
//   },
//   line: {
//     borderLeftWidth: 0.7,
//     borderLeftColor: COLORS.light_gray,
//     minHeight: 78,
//     marginHorizontal: 5,
//     marginVertical: 0,
//   },
//   date_time: {
//     flex: 0.25,
//     alignItems: 'flex-end',
//     marginRight: 5,
//   },
//   task: {
//     fontWeight: '500',
//   },
//   apartment: {
//     color: COLORS.gray,
//     fontSize: 13,
//   },
//   date: {
//     marginTop: -4,
//     fontSize: 14,
//     fontWeight: '500',
//   },
//   time: {
//     marginTop: 4,
//     fontSize: 12,
//   },
//   task_details: {
//     flex: 0.7,
//     alignItems: 'flex-start',
//     width: '100%',
//     marginTop: -5,
//   },
//   dot: {
//     width: 10,
//     height: 10,
//     borderRadius: 5,
//     marginBottom: 5,
//   },
//   dotActive: {
//     backgroundColor: '#4CAF50',
//   },
//   dotUpcoming: {
//     backgroundColor: COLORS.primary,
//   },
//   dotCancelled: {
//     backgroundColor: '#6c757d',
//   },
//   action: {
//     flexDirection: 'row',
//     justifyContent: 'space-evenly',
//     marginTop: -5,
//     marginBottom: 5,
//   },
//   userCancelledContainer: {
//     backgroundColor: '#fff3cd',
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 6,
//     marginTop: 8,
//     borderWidth: 1,
//     borderColor: '#ffeaa7',
//   },
//   userCancelledText: {
//     color: '#856404',
//     fontWeight: '500',
//   },
//   cancelledContainer: {
//     backgroundColor: '#f8d7da',
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 6,
//     marginTop: 8,
//     borderWidth: 1,
//     borderColor: '#f5c6cb',
//   },
//   cancelledText: {
//     color: '#721c24',
//     textDecorationLine: 'line-through',
//   },
//   countdownContainer: {
//     backgroundColor: '#FFF3CD',
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 6,
//     marginTop: 8,
//     borderWidth: 1,
//     borderColor: '#FFEAA7',
//   },
//   countdownText: {
//     color: '#856404',
//     fontSize: 12,
//     fontWeight: '500',
//   },
//   pastContainer: {
//     backgroundColor: '#F8D7DA',
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 6,
//     marginTop: 8,
//     borderWidth: 1,
//     borderColor: '#F5C6CB',
//   },
//   pastText: {
//     color: '#721C24',
//     fontSize: 12,
//     fontWeight: '500',
//   },
// });

// export default UpcomingScheduleItem;


