import React, {
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import PropertyDetails from './CreateBookingContents/PropertyDetails';
import { AuthContext } from '../../context/AuthContext';
import Duration from './CreateBookingContents/Duration';
import CleaningTask from './CreateBookingContents/CleaningTask';
import Review from './CreateBookingContents/Review';
import { AntDesign } from '@expo/vector-icons';
import * as Animatable from 'react-native-animatable';
import { useBookingContext } from '../../context/BookingContext';
import { useNavigation } from '@react-navigation/native';
import userService from '../../services/connection/userService';
import { calculateCleaningTimeByTasks } from '../../utils/calculateCleaningTimeByTasks';
import ROUTES from '../../constants/routes';
import StepsIndicator from '../../components/shared/StepsIndicator';
import {
  before_photos,
  checklist,
} from '../../utils/tasks_photo';
import HeaderWithStatusBarAndClose from '../../components/shared/HeaderWithStatusBarAndClose';
import { addExtraCleaningTasks } from '../../utils/addExtraCleaningTasks';
import Toast from 'react-native-toast-message';
import { formatDateToYYYYMMDD } from '../../utils/formatDate';
import { tSafe } from '../../utils/tSafe';
import { useTheme } from '../../theme';

const NewBooking = ({
  schedule,
  close_modal,
  mode,
  onEditConflictingSchedule,
}) => {
  const { currentUser } = useContext(AuthContext);

  const {
    formData,
    setFormData,
    setModalVisible,
    modalVisible,
    resetFormData,
    handleCreateSchedule,
  } = useBookingContext();

  const navigation = useNavigation();

  const { theme, isDark } = useTheme();
  const styles = createStyles(theme);

  const [step, setStep] = useState(1);
  const [extras, setExtras] = useState([]);
  const [checkList, setChecklist] = useState([]);
  const [
    updated_task_checklist,
    setUpdatedTaskChecklist,
  ] = useState([]);


  const [isSubmitting, setIsSubmitting] = useState(false);

const stepTitles = [
  'Property',
  'Schedule',
  'Cleaning',
  'Review',
];

  // Validation states
  const [stepValidations, setStepValidations] =
    useState({
      step1: false,
      step2: false,
      step3: false,
      step4: true,
    });

  const validationRef = useRef({
    step1: false,
    step2: false,
    step3: false,
    step4: true,
  });

  // Refs for tracking
  const checklistCreatedRef = useRef(false);
  const prevFormDataRef = useRef({});

  const taskTimes = {
    'Window Washing': 20,
    'Inside Cabinets': 15,
    'Carpet Cleaning': 30,
    'Upholstery Cleaning': 20,
    'Tile & Grout Cleaning': 50,
    'Hardwood Floor Refinishing': 50,
    'Inside Fridge': 5,
    'Inside Oven': 30,
    'Pet Cleanup': 20,
    Dishwasher: 30,
    Laundry: 30,
    Exterior: 120,
  };

  // Form change effect
  useEffect(() => {
    if (
      prevFormDataRef.current.aptId !==
        formData.aptId ||
      prevFormDataRef.current.checklistId !==
        formData.checklistId ||
      prevFormDataRef.current.checklists
        ?.length !== formData.checklists?.length
    ) {
      if (step === 1) {
        const hasChecklist =
          formData.checklistId ||
          (formData.checklists &&
            formData.checklists.length > 0);

        const isValid =
          formData.aptId && hasChecklist;

        validateForm(isValid);
      }

      prevFormDataRef.current = {
        aptId: formData.aptId,
        checklistId: formData.checklistId,
        checklists: formData.checklists,
      };
    }
  }, [
    formData.aptId,
    formData.checklistId,
    formData.checklists,
    step,
  ]);

  // Modal open/close effect
  useEffect(() => {
    if (
      schedule &&
      !formData.cleaning_date
    ) {
      setFormData(schedule.schedule);
    }

    if (modalVisible) {
      checklistCreatedRef.current = false;

      if (
        step === 1 &&
        formData.aptId
      ) {
        const hasChecklist =
          formData.checklistId ||
          (formData.checklists &&
            formData.checklists.length > 0);

        validateForm(
          formData.aptId &&
            hasChecklist
        );
      }
    }

    if (!modalVisible) {
      validationRef.current = {
        step1: false,
        step2: false,
        step3: false,
        step4: true,
      };

      setStepValidations({
        step1: false,
        step2: false,
        step3: false,
        step4: true,
      });

      prevFormDataRef.current = {};
    }
  }, [
    schedule,
    modalVisible,
    mode,
    resetFormData,
    setFormData,
  ]);

  // Log step changes
  useEffect(() => {
    console.log(
      `Step changed to ${step}, validation:`,
      validationRef.current[
        `step${step}`
      ]
    );
  }, [step]);

  // Validation helper
  const validateForm = useCallback(
    (isFormValid) => {
      validationRef.current[
        `step${step}`
      ] = isFormValid;

      setStepValidations((prev) => ({
        ...prev,
        [`step${step}`]:
          isFormValid,
      }));
    },
    [step]
  );

  const forceStep1Validation =
    useCallback(() => {
      if (step === 1) {
        const hasChecklist =
          formData.checklistId ||
          (formData.checklists &&
            formData.checklists.length > 0);

        validateForm(
          formData.aptId &&
            hasChecklist
        );
      }
    }, [
      step,
      formData.aptId,
      formData.checklistId,
      formData.checklists,
      validateForm,
    ]);

  const resetSubsequentStepsValidation =
    useCallback((fromStep) => {
      for (
        let i = fromStep + 1;
        i <= 3;
        i++
      ) {
        validationRef.current[
          `step${i}`
        ] = false;

        setStepValidations((prev) => ({
          ...prev,
          [`step${i}`]: false,
        }));
      }
    }, []);

  const getCurrentStepValidation =
    useCallback(() => {
      return validationRef.current[
        `step${step}`
      ];
    }, [step]);

  // Checklist callback
  const handleChecklistCreatedCallback =
    useCallback(
      (checklistData) => {
        checklistCreatedRef.current = true;

        setTimeout(() => {
          forceStep1Validation();
        }, 100);
      },
      [forceStep1Validation]
    );

  // Form handlers
  const handleOnCleaningTime =
    useCallback(
      (value) => {
        setFormData((prev) => ({
          ...prev,
          cleaning_time: value,
        }));
      },
      [setFormData]
    );

  const handleOnCleaningDate =
    useCallback(
      (value) => {
        setFormData((prev) => ({
          ...prev,
          cleaning_date: value,
        }));
      },
      [setFormData]
    );

  const handleSelectedProperty =
    useCallback(
      (text, input) => {
        setFormData((prev) => ({
          ...prev,
          [input]: text,
        }));
      },
      [setFormData]
    );

  const handleCleanignExtraSelection =
    useCallback((selectedExtras) => {
      setExtras(selectedExtras);
    }, []);

  const handleExtraTaskTime =
    useCallback(
      (extra_task, input) => {
        const extraCleaningTime =
          calculateCleaningTimeByTasks(
            extra_task,
            taskTimes
          );

        setFormData((prev) => ({
          ...prev,
          [input]: extraCleaningTime,
        }));
      },
      [setFormData]
    );

  const handleTotalTaskTime =
    useCallback(
      (totalTime, input) => {
        setFormData((prev) => ({
          ...prev,
          [input]: totalTime,
        }));
      },
      [setFormData]
    );

  const handleBedroomBathroom =
    useCallback(
      (text, input) => {
        setFormData((prev) => ({
          ...prev,
          [input]: text,
        }));
      },
      [setFormData]
    );

  const handleNextStep =
    useCallback(() => {
      if (getCurrentStepValidation()) {
        setStep((prev) => prev + 1);
      }
    }, [getCurrentStepValidation]);

  const handlePrevStep =
    useCallback(() => {
      if (step > 1) {
        setStep((prev) => prev - 1);
      }
    }, [step]);

  const handleEditStep =
    useCallback((stp) => {
      setStep(stp);
    }, []);

  const handleInputChange =
    useCallback(
      (name, value) => {
        setFormData((prev) => ({
          ...prev,
          [name]: value,
        }));
      },
      [setFormData]
    );

  const handleClose =
    useCallback(() => {
      setModalVisible(false);
      resetFormData();
    }, [
      setModalVisible,
      resetFormData,
    ]);

  const handlePropertyChange =
    useCallback(
      (newPropertyData) => {
        resetSubsequentStepsValidation(1);

        setFormData((prev) => ({
          ...prev,
          ...newPropertyData,
          cleaning_date: '',
          cleaning_time: '',
          cleaning_end_time: '',
          total_cleaning_fee:
            newPropertyData.regular_cleaning_fee ||
            0,
          total_cleaning_time:
            newPropertyData.regular_cleaning_time ||
            0,
        }));

        setTimeout(() => {
          forceStep1Validation();
        }, 100);
      },
      [
        resetSubsequentStepsValidation,
        setFormData,
        forceStep1Validation,
      ]
    );

  const createTaskChecklist =
    useCallback(() => {
      if (
        formData.extra &&
        formData.extra.length > 0
      ) {
        const formattedExtras =
          formData.extra.map(
            (item, index) => ({
              id: index + 1,
              label: item.label,
              value: item,
            })
          );

        const cleanedArray =
          formattedExtras.map(
            (service) => {
              const {
                icon,
                price,
                ...valueWithoutIconAndPrice
              } = service.value;

              return {
                ...service,
                value:
                  valueWithoutIconAndPrice,
              };
            }
          );

        const formattedRegular =
          formData.regular_cleaning.map(
            (item, index) => ({
              id: index + 1,
              label: item.label,
              value: item,
            })
          );

        setUpdatedTaskChecklist([
          ...cleanedArray,
          ...formattedRegular,
        ]);
      } else {
        const formattedRegular =
          formData.regular_cleaning?.map(
            (item, index) => ({
              id: index + 1,
              label: item.label,
              value: item,
            })
          ) || [];

        setUpdatedTaskChecklist(
          formattedRegular
        );
      }
    }, [
      formData.extra,
      formData.regular_cleaning,
    ]);


  /**
   * New host-selection schedule creation flow.
   *
   * Schedule creation only creates the schedule and returns its ID.
   * Cleaner recommendations, cleaner requests, selection, payment,
   * and final assignment happen in the host-selection flow.
   */
  // const handleSubmit = useCallback(
  //   async () => {
  //     const formattedData = {
  //       ...formData,
  //       cleaning_date:
  //         formatDateToYYYYMMDD(
  //           formData.cleaning_date
  //         ),
  //     };

  //     const updatedChecklist =
  //       addExtraCleaningTasks(
  //         checklist,
  //         formattedData.extra
  //       );

  //     const data = {
  //       hostInfo: currentUser,
  //       schedule: formattedData,
  //       checklist: updatedChecklist,
  //       before_photos: before_photos,
  //     };

  //     try {
  //       const response =
  //         await userService.createSchedule(
  //           data
  //         );

  //       if (response.status !== 200) {
  //         throw new Error(
  //           'Failed to create schedule'
  //         );
  //       }

  //       const scheduleId =
  //         response.data?.schedule_id;

  //       if (!scheduleId) {
  //         throw new Error(
  //           'Schedule was created but no schedule_id was returned'
  //         );
  //       }

  //       Toast.show({
  //         type: 'success',
  //         text1: tSafe(
  //           'schedule_created',
  //           'Schedule created! Let’s build your cleaning team.'
  //         ),
  //       });

  //       // Close/reset the schedule creation modal before navigating.
  //       handleCreateSchedule(false);

  //       // Give the modal/context a moment to close before
  //       // navigating to the host cleaner recommendation flow.
  //       setTimeout(() => {
  //         navigation.navigate(
  //           ROUTES.host_recommended_cleaners,
  //           { scheduleId }
  //         );
  //       }, 300);
  //     } catch (err) {
  //       console.log(
  //         'Schedule creation error:',
  //         err
  //       );

  //       Toast.show({
  //         type: 'error',
  //         text1: tSafe(
  //           'error_title',
  //           'Something went wrong'
  //         ),
  //         text2: tSafe(
  //           'try_again',
  //           'Please try again'
  //         ),
  //       });
  //     }
  //   },
  //   [
  //     formData,
  //     checklist,
  //     currentUser,
  //     handleCreateSchedule,
  //     navigation,
  //   ]
  // );

  // const handleSubmit = useCallback(
  //   async (allowOverlap = false) => {
  //     const formattedData = {
  //       ...formData,
  //       cleaning_date: formatDateToYYYYMMDD(
  //         formData.cleaning_date
  //       ),
  //     };
  
  //     const updatedChecklist = addExtraCleaningTasks(
  //       checklist,
  //       formattedData.extra
  //     );
  
  //     const data = {
  //       hostInfo: currentUser,
  //       schedule: formattedData,
  //       checklist: updatedChecklist,
  //       before_photos: before_photos,
  //       allow_overlap: allowOverlap,
  //     };
  
  //     try {
  //       const response = await userService.createSchedule(data);
  //       console.log(
  //         'CREATE SCHEDULE RESPONSE:',
  //         JSON.stringify(response.data, null, 2)
  //       );
  //       alert("JOJO")
  //       console.log(
  //         'CREATE SCHEDULE HTTP STATUS:',
  //         response.status
  //       );


  //       if (response.status !== 200) {
  //         throw new Error('Failed to create schedule');
  //       }
  
  //       const scheduleId = response.data?.schedule_id;
        
  //       if (!scheduleId) {
  //         throw new Error('Schedule was created but no schedule_id was returned');
  //       }
        
  
  //       Toast.show({
  //         type: 'success',
  //         text1: tSafe(
  //           'schedule_created',
  //           'Schedule created! Let’s build your cleaning team.'
  //         ),
  //       });
  
  //       handleCreateSchedule(false);
  
  //       setTimeout(() => {
  //         navigation.navigate(
  //           ROUTES.host_recommended_cleaners,
  //           { scheduleId }
  //         );
  //       }, 300);
  
  //     } catch (err) {
  //       const responseData = err?.response?.data;
  //       const detail = responseData?.detail;
        
  //       // if (
  //       //   err?.response?.status === 409 &&
  //       //   err?.response?.data?.detail?.code === 'SCHEDULE_TIME_OVERLAP'
  //       // )
  //       if (
  //         err?.response?.status === 409 &&
  //         detail?.code === 'SCHEDULE_TIME_OVERLAP'
  //       ) {
          
  //         const conflicts = detail.conflicts || [];
  //         const existingSchedule = conflicts[0];
  
  //         Alert.alert(
  //           'Schedule Overlap',
  //           'There is already a cleaning schedule for this property that overlaps with the selected time.',
  //           [
  //             {
  //               text: 'Change Existing Schedule',
  //               onPress: () => {
  //                 if (existingSchedule) {
  //                   handleCreateSchedule(false);
  
  //                   setTimeout(() => {
  //                     onEditConflictingSchedule?.({
  //                       _id: existingSchedule.schedule_id,
  //                       schedule: existingSchedule.schedule,
  //                       status: existingSchedule.status,
  //                       overall_checklist: existingSchedule.overall_checklist,
  //                     });
  //                   }, 300);
  //                 }
  //               },
  //             },
  //             {
  //               text: 'Create Another Schedule',
  //               onPress: () => {
  //                 handleSubmit(true);
  //               },
  //             },
  //             {
  //               text: 'Cancel',
  //               style: 'cancel',
  //             },
  //           ],
  //           { cancelable: true }
  //         );
  
  //         return;
  //       }
  
  //       console.log('Schedule creation error:', err);
  
  //       Toast.show({
  //         type: 'error',
  //         text1: tSafe('error_title', 'Something went wrong'),
  //         text2: tSafe('try_again', 'Please try again'),
  //       });
  //     }
  //   },
  //   [
  //     formData,
  //     checklist,
  //     currentUser,
  //     handleCreateSchedule,
  //     navigation,
  //     onEditConflictingSchedule,
  //   ]
  // );


  const handleSubmit = useCallback(
    async (allowOverlap = false) => {
      if (isSubmitting) return;
  
      setIsSubmitting(true);
  
      const formattedData = {
        ...formData,
        cleaning_date: formatDateToYYYYMMDD(
          formData.cleaning_date
        ),
      };
  
      const updatedChecklist = addExtraCleaningTasks(
        checklist,
        formattedData.extra
      );
  
      const data = {
        hostInfo: currentUser,
        schedule: formattedData,
        checklist: updatedChecklist,
        before_photos,
        allow_overlap: allowOverlap,
      };
  
      try {
        const response = await userService.createSchedule(data);
  
        if (response.status !== 200) {
          throw new Error('Failed to create schedule');
        }
  
        const scheduleId = response.data?.schedule_id;
  
        if (!scheduleId) {
          throw new Error(
            'Schedule was created but no schedule_id was returned'
          );
        }
  
        Toast.show({
          type: 'success',
          text1: tSafe(
            'schedule_created',
            'Schedule created! Let’s build your cleaning team.'
          ),
        });
  
        handleCreateSchedule(false);
  
        setTimeout(() => {
          navigation.navigate(
            ROUTES.host_recommended_cleaners,
            { scheduleId }
          );
        }, 300);
  
      } catch (err) {
        const detail = err?.response?.data?.detail;
  
        if (
          err?.response?.status === 409 &&
          detail?.code === 'SCHEDULE_TIME_OVERLAP'
        ) {
          const conflicts = detail.conflicts || [];
          const existingSchedule = conflicts[0];
  
          Alert.alert(
            'Schedule Overlap',
            'There is already a cleaning schedule for this property that overlaps with the selected time.',
            [
              {
                text: 'Change Existing Schedule',
                onPress: () => {
                  if (!existingSchedule) return;
  
                  handleCreateSchedule(false);
  
                  setTimeout(() => {
                    onEditConflictingSchedule?.({
                      _id: existingSchedule.schedule_id,
                      schedule: existingSchedule.schedule,
                      status: existingSchedule.status,
                      overall_checklist:
                        existingSchedule.overall_checklist,
                    });
                  }, 300);
                },
              },
              {
                text: 'Create Another Schedule',
                onPress: () => handleSubmit(true),
              },
              {
                text: 'Cancel',
                style: 'cancel',
              },
            ],
            { cancelable: true }
          );
  
          return;
        }
  
        console.log('Schedule creation error:', err);
  
        Toast.show({
          type: 'error',
          text1: tSafe('error_title', 'Something went wrong'),
          text2: tSafe('try_again', 'Please try again'),
        });
  
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      formData,
      checklist,
      currentUser,
      handleCreateSchedule,
      navigation,
      onEditConflictingSchedule,
    ]
  );

  // return (
  //   <KeyboardAvoidingView
  //     style={styles.keyboardContainer}
  //     behavior={
  //       Platform.OS === 'ios'
  //         ? 'padding'
  //         : undefined
  //     }
  //   >
  //     <View style={styles.container}>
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

  //       <HeaderWithStatusBarAndClose
  //         title={tSafe(
  //           'create_schedule',
  //           'Create Schedule'
  //         )}
  //         onClose={handleClose}
  //       />

  //       {/* <StepsIndicator step={step} /> */}

  //       {!getCurrentStepValidation() &&
  //         step < 4 && (
  //           <View
  //             style={
  //               styles.validationBanner
  //             }
  //           >
  //             <AntDesign
  //               name="exclamationcircle"
  //               size={16}
  //               color={
  //                 theme.text.inverse
  //               }
  //             />

  //             <Text
  //               style={
  //                 styles.validationText
  //               }
  //             >
  //               {step === 1
  //                 ? tSafe(
  //                     'validation_step1',
  //                     'Please select a property and ensure it has a checklist'
  //                   )
  //                 : tSafe(
  //                     'validation_general',
  //                     'Please fill in all required fields to continue'
  //                   )}
  //             </Text>
  //           </View>
  //         )}

  //       <View style={styles.content}>
  //         <View style={styles.form}>
  //           {step === 1 && (
  //             <Animatable.View
  //               animation="slideInRight"
  //               duration={550}
  //             >
  //               <PropertyDetails
  //                 selectedProperty={
  //                   handleSelectedProperty
  //                 }
  //                 formData={formData}
  //                 setFormData={
  //                   setFormData
  //                 }
  //                 validateForm={
  //                   validateForm
  //                 }
  //                 onPropertyChange={
  //                   handlePropertyChange
  //                 }
  //                 navigation={
  //                   navigation
  //                 }
  //                 onChecklistCreated={
  //                   handleChecklistCreatedCallback
  //                 }
  //               />
  //             </Animatable.View>
  //           )}

  //           {step === 2 && (
  //             <Animatable.View
  //               animation="slideInRight"
  //               duration={600}
  //             >
  //               <Duration
  //                 getCleanTime={
  //                   handleOnCleaningTime
  //                 }
  //                 getCleanDate={
  //                   handleOnCleaningDate
  //                 }
  //                 formData={formData}
  //                 setFormData={
  //                   setFormData
  //                 }
  //                 validateForm={
  //                   validateForm
  //                 }
  //               />
  //             </Animatable.View>
  //           )}

  //           {step === 3 && (
  //             <Animatable.View
  //               animation="slideInRight"
  //               duration={600}
  //             >
  //               <CleaningTask
  //                 onExtraSelect={
  //                   handleCleanignExtraSelection
  //                 }
  //                 extraTasks={
  //                   handleExtraTaskTime
  //                 }
  //                 totalTaskTime={
  //                   handleTotalTaskTime
  //                 }
  //                 roomBathChange={
  //                   handleBedroomBathroom
  //                 }
  //                 formData={formData}
  //                 setFormData={
  //                   setFormData
  //                 }
  //                 extras={extras}
  //                 validateForm={
  //                   validateForm
  //                 }
  //               />
  //             </Animatable.View>
  //           )}

  //           {step === 4 && (
  //             <Animatable.View
  //               animation="slideInRight"
  //               duration={600}
  //             >
  //               <Review
  //                 onExtraSelect={
  //                   handleCleanignExtraSelection
  //                 }
  //                 formData={formData}
  //                 setFormData={
  //                   setFormData
  //                 }
  //                 extras={extras}
  //                 validateForm={
  //                   validateForm
  //                 }
  //                 step={handleEditStep}
  //               />
  //             </Animatable.View>
  //           )}
  //         </View>
  //       </View>

  //       <View
  //         style={styles.footerSticky}
  //       >
  //         <View style={styles.buttonRow}>
  //           {step > 1 && (
  //             <TouchableOpacity
  //               style={
  //                 styles.previousButton
  //               }
  //               onPress={handlePrevStep}
  //             >
  //               <View
  //                 style={
  //                   styles.previousIcon
  //                 }
  //               >
  //                 <AntDesign
  //                   name="caretleft"
  //                   size={20}
  //                   color={
  //                     theme.text.secondary
  //                   }
  //                 />

  //                 <Text
  //                   style={
  //                     styles.previousButtonText
  //                   }
  //                 >
  //                   {tSafe(
  //                     'previous',
  //                     ' Previous'
  //                   )}
  //                 </Text>
  //               </View>
  //             </TouchableOpacity>
  //           )}

  //           <View style={styles.spacer} />

  //           {step < 4 ? (
  //             <TouchableOpacity
  //               style={[
  //                 styles.nextButton,
  //                 getCurrentStepValidation()
  //                   ? styles.validButton
  //                   : styles.invalidButton,
  //               ]}
  //               onPress={
  //                 handleNextStep
  //               }
  //               disabled={
  //                 !getCurrentStepValidation()
  //               }
  //             >
  //               <Text
  //                 style={styles.buttonText}
  //               >
  //                 {tSafe(
  //                   'next',
  //                   'Next'
  //                 )}
  //               </Text>
  //             </TouchableOpacity>
  //           ) : (
              
  //             <TouchableOpacity
  //               style={styles.button}
  //               onPress={() => handleSubmit(false)}
  //             >
  //               <Text style={styles.buttonText}>
  //                 {tSafe('save_publish', 'Save & Publish')}
  //               </Text>
  //             </TouchableOpacity>
  //           )}
  //         </View>
  //       </View>
  //     </View>
  //   </KeyboardAvoidingView>
  // );

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <View style={styles.container}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={theme.background.default}
        />
  
        {/* Header */}
        <HeaderWithStatusBarAndClose
          title={tSafe('create_schedule', 'Create Schedule')}
          onClose={handleClose}
        />
  
        {/* Progress */}
        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.stepEyebrow}>
                STEP {step} OF 4
              </Text>
  
              <Text style={styles.stepTitle}>
                {stepTitles[step - 1]}
              </Text>
            </View>
  
            <Text style={styles.progressPercentage}>
              {Math.round((step / 4) * 100)}%
            </Text>
          </View>
  
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${(step / 4) * 100}%` },
              ]}
            />
          </View>
  
          <View style={styles.stepLabels}>
            {stepTitles.map((title, index) => (
              <Text
                key={title}
                style={[
                  styles.stepLabel,
                  index + 1 <= step && styles.activeStepLabel,
                ]}
              >
                {title}
              </Text>
            ))}
          </View>
        </View>
  
        {/* Validation message */}
        {!getCurrentStepValidation() && step < 4 && (
          <View style={styles.validationBanner}>
            <AntDesign
              name="infocirlce"
              size={16}
              color={theme.status.error}
            />
  
            <Text style={styles.validationText}>
              {step === 1
                ? tSafe(
                    'validation_step1',
                    'Please select a property and ensure it has a checklist.'
                  )
                : tSafe(
                    'validation_general',
                    'Please complete all required fields to continue.'
                  )}
            </Text>
          </View>
        )}
  
        {/* Scrollable form */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.formScrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.form}>
            {step === 1 && (
              <Animatable.View
                animation="slideInRight"
                duration={350}
              >
                <PropertyDetails
                  selectedProperty={handleSelectedProperty}
                  formData={formData}
                  setFormData={setFormData}
                  validateForm={validateForm}
                  onPropertyChange={handlePropertyChange}
                  navigation={navigation}
                  onChecklistCreated={handleChecklistCreatedCallback}
                />
              </Animatable.View>
            )}
  
            {step === 2 && (
              <Animatable.View
                animation="slideInRight"
                duration={350}
              >
                <Duration
                  getCleanTime={handleOnCleaningTime}
                  getCleanDate={handleOnCleaningDate}
                  formData={formData}
                  setFormData={setFormData}
                  validateForm={validateForm}
                />
              </Animatable.View>
            )}
  
            {step === 3 && (
              <Animatable.View
                animation="slideInRight"
                duration={350}
              >
                <CleaningTask
                  onExtraSelect={handleCleanignExtraSelection}
                  extraTasks={handleExtraTaskTime}
                  totalTaskTime={handleTotalTaskTime}
                  roomBathChange={handleBedroomBathroom}
                  formData={formData}
                  setFormData={setFormData}
                  extras={extras}
                  validateForm={validateForm}
                />
              </Animatable.View>
            )}
  
            {step === 4 && (
              <Animatable.View
                animation="slideInRight"
                duration={350}
              >
                <Review
                  onExtraSelect={handleCleanignExtraSelection}
                  formData={formData}
                  setFormData={setFormData}
                  extras={extras}
                  validateForm={validateForm}
                  step={handleEditStep}
                />
              </Animatable.View>
            )}
          </View>
        </ScrollView>
  
        {/* Persistent navigation footer */}
        <View style={styles.footerSticky}>
          {step > 1 && (
            <TouchableOpacity
              style={styles.previousButton}
              onPress={handlePrevStep}
              disabled={isSubmitting}
              activeOpacity={0.7}
            >
              <AntDesign
                name="arrowleft"
                size={18}
                color={theme.text.primary}
              />
  
              <Text style={styles.previousButtonText}>
                {tSafe('previous', 'Previous')}
              </Text>
            </TouchableOpacity>
          )}
  
          <View style={styles.footerSpacer} />
  
          {step < 4 ? (
            <TouchableOpacity
              style={[
                styles.actionButton,
                !getCurrentStepValidation() &&
                  styles.disabledButton,
              ]}
              onPress={handleNextStep}
              disabled={!getCurrentStepValidation()}
              activeOpacity={0.85}
            >
              <Text style={styles.buttonText}>
                {tSafe('next', 'Continue')}
              </Text>
  
              <AntDesign
                name="arrowright"
                size={18}
                color={theme.button.primaryText}
              />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.actionButton,
                isSubmitting && styles.disabledButton,
              ]}
              onPress={() => handleSubmit(false)}
              disabled={isSubmitting}
              activeOpacity={0.85}
            >
              {isSubmitting ? (
                <Text style={styles.buttonText}>
                  {tSafe('publishing', 'Publishing...')}
                </Text>
              ) : (
                <>
                  <Text style={styles.buttonText}>
                    {tSafe('save_publish', 'Save & Publish')}
                  </Text>
  
                  <AntDesign
                    name="check"
                    size={18}
                    color={theme.button.primaryText}
                  />
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const createStyles = (theme) =>
  StyleSheet.create({
    keyboardContainer: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    container: {
      flex: 1,
      backgroundColor: theme.background.default,
    },

    progressSection: {
      paddingHorizontal: 22,
      paddingTop: 18,
      paddingBottom: 16,
      backgroundColor: theme.background.default,
    },

    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },

    stepEyebrow: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.2,
      color: theme.text.secondary,
      marginBottom: 4,
    },

    stepTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: theme.text.primary,
    },

    progressPercentage: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text.secondary,
    },

    progressTrack: {
      height: 6,
      borderRadius: 10,
      backgroundColor: theme.divider,
      overflow: 'hidden',
    },

    progressFill: {
      height: '100%',
      borderRadius: 10,
      backgroundColor: theme.button.primaryBackground,
    },

    stepLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 10,
    },

    stepLabel: {
      fontSize: 11,
      color: theme.text.secondary,
      fontWeight: '500',
    },

    activeStepLabel: {
      color: theme.text.primary,
      fontWeight: '700',
    },

    validationBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.elevated,
      borderWidth: 1,
      borderColor: theme.status.error,
      borderRadius: 10,
      padding: 12,
      marginHorizontal: 20,
      marginBottom: 8,
    },

    validationText: {
      color: theme.text.primary,
      fontSize: 13,
      marginLeft: 9,
      flex: 1,
      lineHeight: 19,
    },

    content: {
      flex: 1,
    },

    formScrollContent: {
      flexGrow: 1,
      paddingBottom: 24,
    },

    form: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 20,
    },

    footerSticky: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: Platform.OS === 'ios' ? 24 : 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.divider,
      backgroundColor: theme.surface.elevated,
    },

    footerSpacer: {
      flex: 1,
    },

    previousButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 13,
      paddingHorizontal: 14,
      borderRadius: 30,
      backgroundColor: theme.background.default,
      borderWidth: 1,
      borderColor: theme.divider,
    },

    previousButtonText: {
      color: theme.text.primary,
      fontSize: 14,
      fontWeight: '600',
      marginLeft: 8,
    },

    actionButton: {
      minWidth: 145,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      paddingHorizontal: 22,
      borderRadius: 30,
      backgroundColor: theme.button.primaryBackground,
      gap: 10,
    },

    disabledButton: {
      opacity: 0.45,
    },

    buttonText: {
      color: theme.button.primaryText,
      fontSize: 15,
      fontWeight: '700',
    },
  });

// const createStyles = (theme) =>
//   StyleSheet.create({
//     keyboardContainer: {
//       flex: 1,
//     },

//     container: {
//       flex: 1,
//       backgroundColor:
//         theme.background.default,
//     },

//     content: {
//       flex: 1,
//     },

//     form: {
//       flex: 1,
//       padding: 20,
//     },

//     validationBanner: {
//       backgroundColor:
//         theme.status.error,
//       padding: 10,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       marginHorizontal: 20,
//       marginTop: 10,
//       borderRadius: 8,
//     },

//     validationText: {
//       color: theme.text.inverse,
//       marginLeft: 8,
//       fontSize: 14,
//       fontWeight: '500',
//       flexShrink: 1,
//     },

//     footerSticky: {
//       borderTopWidth: 1,
//       borderTopColor: theme.divider,
//       paddingVertical: 15,
//       paddingHorizontal: 20,
//       backgroundColor:
//         theme.surface.elevated,
//     },

//     buttonRow: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//     },

//     button: {
//       backgroundColor:
//         theme.button.primaryBackground,
//       paddingVertical: 12,
//       paddingHorizontal: 25,
//       borderRadius: 50,
//       minWidth: 120,
//       alignItems: 'center',
//     },

//     previousButton: {
//       backgroundColor:
//         'transparent',
//       paddingVertical: 12,
//       paddingHorizontal: 20,
//       borderRadius: 5,
//     },

//     buttonText: {
//       color: theme.button.primaryText,
//       fontSize: 16,
//       fontWeight: '600',
//     },

//     previousButtonText: {
//       color: theme.text.secondary,
//       fontSize: 16,
//       fontWeight: 'bold',
//     },

//     previousIcon: {
//       flexDirection: 'row',
//       justifyContent: 'space-between',
//       alignItems: 'center',
//     },

//     nextButton: {
//       paddingVertical: 12,
//       paddingHorizontal: 25,
//       borderRadius: 50,
//       minWidth: 120,
//       alignItems: 'center',
//     },

//     validButton: {
//       backgroundColor:
//         theme.button.primaryBackground,
//     },

//     invalidButton: {
//       backgroundColor:
//         theme.button.disabledBackground,
//     },

//     spacer: {
//       flex: 1,
//     },
//   });

export default NewBooking;








// import React, { useContext, useEffect, useState, useRef, useCallback } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   StatusBar,
//   KeyboardAvoidingView,
//   Platform,
//   TouchableOpacity
// } from 'react-native';
// import PropertyDetails from './CreateBookingContents/PropertyDetails';
// import { AuthContext } from '../../context/AuthContext';
// import Duration from './CreateBookingContents/Duration';
// import CleaningTask from './CreateBookingContents/CleaningTask';
// import Review from './CreateBookingContents/Review';
// import { AntDesign } from '@expo/vector-icons';
// import COLORS from '../../constants/colors';
// import * as Animatable from 'react-native-animatable';
// import { useBookingContext } from '../../context/BookingContext';
// import { useNavigation } from '@react-navigation/native';
// import userService from '../../services/connection/userService';
// import { calculateCleaningTimeByTasks } from '../../utils/calculateCleaningTimeByTasks';
// import ROUTES from '../../constants/routes';
// import StepsIndicator from '../../components/shared/StepsIndicator';
// import { before_photos, checklist } from '../../utils/tasks_photo';
// import HeaderWithStatusBarAndClose from '../../components/shared/HeaderWithStatusBarAndClose';
// import { addExtraCleaningTasks } from '../../utils/addExtraCleaningTasks';
// import Toast from 'react-native-toast-message';
// import { formatDateToYYYYMMDD } from '../../utils/formatDate';
// import { tSafe } from '../../utils/tSafe';

// const NewBooking = ({ schedule, close_modal, mode }) => {
//   const { currentUser } = useContext(AuthContext);
//   const {
//     formData,
//     setFormData,
//     setModalVisible,
//     modalVisible,
//     resetFormData,
//     handleCreateSchedule
//   } = useBookingContext();

//   const navigation = useNavigation();

//   const [step, setStep] = useState(1);
//   const [extras, setExtras] = useState([]);
//   const [checkList, setChecklist] = useState([]);
//   const [updated_task_checklist, setUpdatedTaskChecklist] = useState([]);

//   // Validation states
//   const [stepValidations, setStepValidations] = useState({
//     step1: false,
//     step2: false,
//     step3: false,
//     step4: true
//   });

//   const validationRef = useRef({
//     step1: false,
//     step2: false,
//     step3: false,
//     step4: true
//   });

//   // Refs for tracking
//   const checklistCreatedRef = useRef(false);
//   const prevFormDataRef = useRef({});

//   const taskTimes = {
//     "Window Washing": 20,
//     "Inside Cabinets": 15,
//     "Carpet Cleaning": 30,
//     "Upholstery Cleaning": 20,
//     "Tile & Grout Cleaning": 50,
//     "Hardwood Floor Refinishing": 50,
//     "Inside Fridge": 5,
//     "Inside Oven": 30,
//     "Pet Cleanup": 20,
//     "Dishwasher": 30,
//     "Laundry": 30,
//     "Exterior": 120,
//   };

//   // Form change effect
//   useEffect(() => {
//     if (
//       prevFormDataRef.current.aptId !== formData.aptId ||
//       prevFormDataRef.current.checklistId !== formData.checklistId ||
//       prevFormDataRef.current.checklists?.length !== formData.checklists?.length
//     ) {
//       if (step === 1) {
//         const hasChecklist =
//           formData.checklistId ||
//           (formData.checklists && formData.checklists.length > 0);

//         const isValid = formData.aptId && hasChecklist;
//         validateForm(isValid);
//       }

//       prevFormDataRef.current = {
//         aptId: formData.aptId,
//         checklistId: formData.checklistId,
//         checklists: formData.checklists
//       };
//     }
//   }, [
//     formData.aptId,
//     formData.checklistId,
//     formData.checklists,
//     step
//   ]);

//   // Modal open/close effect
//   useEffect(() => {
//     if (schedule && !formData.cleaning_date) {
//       setFormData(schedule.schedule);
//     }

//     if (modalVisible) {
//       checklistCreatedRef.current = false;

//       if (step === 1 && formData.aptId) {
//         const hasChecklist =
//           formData.checklistId ||
//           (formData.checklists && formData.checklists.length > 0);

//         validateForm(formData.aptId && hasChecklist);
//       }
//     }

//     if (!modalVisible) {
//       validationRef.current = {
//         step1: false,
//         step2: false,
//         step3: false,
//         step4: true
//       };

//       setStepValidations({
//         step1: false,
//         step2: false,
//         step3: false,
//         step4: true
//       });

//       prevFormDataRef.current = {};
//     }
//   }, [
//     schedule,
//     modalVisible,
//     mode,
//     resetFormData,
//     setFormData
//   ]);

//   // Log step changes
//   useEffect(() => {
//     console.log(
//       `Step changed to ${step}, validation:`,
//       validationRef.current[`step${step}`]
//     );
//   }, [step]);

//   // Validation helper
//   const validateForm = useCallback((isFormValid) => {
//     validationRef.current[`step${step}`] = isFormValid;

//     setStepValidations(prev => ({
//       ...prev,
//       [`step${step}`]: isFormValid
//     }));
//   }, [step]);

//   const forceStep1Validation = useCallback(() => {
//     if (step === 1) {
//       const hasChecklist =
//         formData.checklistId ||
//         (formData.checklists && formData.checklists.length > 0);

//       validateForm(formData.aptId && hasChecklist);
//     }
//   }, [
//     step,
//     formData.aptId,
//     formData.checklistId,
//     formData.checklists,
//     validateForm
//   ]);

//   const resetSubsequentStepsValidation = useCallback((fromStep) => {
//     for (let i = fromStep + 1; i <= 3; i++) {
//       validationRef.current[`step${i}`] = false;

//       setStepValidations(prev => ({
//         ...prev,
//         [`step${i}`]: false
//       }));
//     }
//   }, []);

//   const getCurrentStepValidation = useCallback(() => {
//     return validationRef.current[`step${step}`];
//   }, [step]);

//   // Checklist callback
//   const handleChecklistCreatedCallback = useCallback((checklistData) => {
//     checklistCreatedRef.current = true;

//     setTimeout(() => {
//       forceStep1Validation();
//     }, 100);
//   }, [forceStep1Validation]);

//   // Form handlers
//   const handleOnCleaningTime = useCallback((value) => {
//     setFormData(prev => ({
//       ...prev,
//       cleaning_time: value
//     }));
//   }, [setFormData]);

//   const handleOnCleaningDate = useCallback((value) => {
//     setFormData(prev => ({
//       ...prev,
//       cleaning_date: value
//     }));
//   }, [setFormData]);

//   const handleSelectedProperty = useCallback((text, input) => {
//     setFormData(prev => ({
//       ...prev,
//       [input]: text
//     }));
//   }, [setFormData]);

//   const handleCleanignExtraSelection = useCallback((selectedExtras) => {
//     setExtras(selectedExtras);
//   }, []);

//   const handleExtraTaskTime = useCallback((extra_task, input) => {
//     const extraCleaningTime = calculateCleaningTimeByTasks(
//       extra_task,
//       taskTimes
//     );

//     setFormData(prev => ({
//       ...prev,
//       [input]: extraCleaningTime
//     }));
//   }, [setFormData]);

//   const handleTotalTaskTime = useCallback((totalTime, input) => {
//     setFormData(prev => ({
//       ...prev,
//       [input]: totalTime
//     }));
//   }, [setFormData]);

//   const handleBedroomBathroom = useCallback((text, input) => {
//     setFormData(prev => ({
//       ...prev,
//       [input]: text
//     }));
//   }, [setFormData]);

//   const handleNextStep = useCallback(() => {
//     if (getCurrentStepValidation()) {
//       setStep(prev => prev + 1);
//     }
//   }, [getCurrentStepValidation]);

//   const handlePrevStep = useCallback(() => {
//     if (step > 1) {
//       setStep(prev => prev - 1);
//     }
//   }, [step]);

//   const handleEditStep = useCallback((stp) => {
//     setStep(stp);
//   }, []);

//   const handleInputChange = useCallback((name, value) => {
//     setFormData(prev => ({
//       ...prev,
//       [name]: value
//     }));
//   }, [setFormData]);

//   const handleClose = useCallback(() => {
//     setModalVisible(false);
//     resetFormData();
//   }, [setModalVisible, resetFormData]);

//   const handlePropertyChange = useCallback((newPropertyData) => {
//     resetSubsequentStepsValidation(1);

//     setFormData(prev => ({
//       ...prev,
//       ...newPropertyData,
//       cleaning_date: '',
//       cleaning_time: '',
//       cleaning_end_time: '',
//       total_cleaning_fee: newPropertyData.regular_cleaning_fee || 0,
//       total_cleaning_time: newPropertyData.regular_cleaning_time || 0
//     }));

//     setTimeout(() => {
//       forceStep1Validation();
//     }, 100);
//   }, [
//     resetSubsequentStepsValidation,
//     setFormData,
//     forceStep1Validation
//   ]);

//   const createTaskChecklist = useCallback(() => {
//     if (formData.extra && formData.extra.length > 0) {
//       const formattedExtras = formData.extra.map((item, index) => ({
//         id: index + 1,
//         label: item.label,
//         value: item
//       }));

//       const cleanedArray = formattedExtras.map(service => {
//         const {
//           icon,
//           price,
//           ...valueWithoutIconAndPrice
//         } = service.value;

//         return {
//           ...service,
//           value: valueWithoutIconAndPrice
//         };
//       });

//       const formattedRegular = formData.regular_cleaning.map(
//         (item, index) => ({
//           id: index + 1,
//           label: item.label,
//           value: item
//         })
//       );

//       setUpdatedTaskChecklist([
//         ...cleanedArray,
//         ...formattedRegular
//       ]);
//     } else {
//       const formattedRegular =
//         formData.regular_cleaning?.map((item, index) => ({
//           id: index + 1,
//           label: item.label,
//           value: item
//         })) || [];

//       setUpdatedTaskChecklist(formattedRegular);
//     }
//   }, [
//     formData.extra,
//     formData.regular_cleaning
//   ]);

//   console.log("Print the schedule", formData);

//   /**
//    * New host-selection schedule creation flow.
//    *
//    * Schedule creation only creates the schedule and returns its ID.
//    * Cleaner recommendations, cleaner requests, selection, payment,
//    * and final assignment happen in the host-selection flow.
//    */
//   const handleSubmit = useCallback(async () => {
//     const formattedData = {
//       ...formData,
//       cleaning_date: formatDateToYYYYMMDD(formData.cleaning_date)
//     };

//     const updatedChecklist = addExtraCleaningTasks(
//       checklist,
//       formattedData.extra
//     );

//     const data = {
//       hostInfo: currentUser,
//       schedule: formattedData,
//       checklist: updatedChecklist,
//       before_photos: before_photos
//     };

//     try {
//       const response = await userService.createSchedule(data);

//       if (response.status !== 200) {
//         throw new Error('Failed to create schedule');
//       }

//       const scheduleId = response.data?.schedule_id;

//       if (!scheduleId) {
//         throw new Error(
//           'Schedule was created but no schedule_id was returned'
//         );
//       }

//       Toast.show({
//         type: 'success',
//         text1: tSafe(
//           'schedule_created',
//           'Schedule created! Let’s build your cleaning team.'
//         )
//       });

//       // Close/reset the schedule creation modal before navigating.
//       handleCreateSchedule(false);

//       // Give the modal/context a moment to close before replacing
//       // the current screen with the host cleaner recommendation flow.
//       setTimeout(() => {
//         navigation.navigate(
//           ROUTES.host_recommended_cleaners,
//           { scheduleId }
//         );
//       }, 300);
//     } catch (err) {
//       console.log('Schedule creation error:', err);

//       Toast.show({
//         type: 'error',
//         text1: tSafe(
//           'error_title',
//           'Something went wrong'
//         ),
//         text2: tSafe(
//           'try_again',
//           'Please try again'
//         )
//       });
//     }
//   }, [
//     formData,
//     checklist,
//     currentUser,
//     handleCreateSchedule,
//     navigation
//   ]);

//   // Render
//   return (
//     <KeyboardAvoidingView
//       style={{ flex: 1 }}
//       behavior={Platform.OS === 'ios' ? 'padding' : undefined}
//     >
//       <View style={styles.container}>
//         <StatusBar
//           barStyle="dark-content"
//           backgroundColor="white"
//         />

//         <HeaderWithStatusBarAndClose
//           title={tSafe(
//             'create_schedule',
//             'Create Schedule'
//           )}
//           onClose={handleClose}
//         />

//         <StepsIndicator step={step} />

//         {!getCurrentStepValidation() && step < 4 && (
//           <View style={styles.validationBanner}>
//             <AntDesign
//               name="exclamationcircle"
//               size={16}
//               color="#fff"
//             />

//             <Text style={styles.validationText}>
//               {step === 1
//                 ? tSafe(
//                     'validation_step1',
//                     'Please select a property and ensure it has a checklist'
//                   )
//                 : tSafe(
//                     'validation_general',
//                     'Please fill in all required fields to continue'
//                   )}
//             </Text>
//           </View>
//         )}

//         <View style={styles.content}>
//           <View style={styles.form}>
//             {step === 1 && (
//               <Animatable.View
//                 animation="slideInRight"
//                 duration={550}
//               >
//                 <PropertyDetails
//                   selectedProperty={handleSelectedProperty}
//                   formData={formData}
//                   setFormData={setFormData}
//                   validateForm={validateForm}
//                   onPropertyChange={handlePropertyChange}
//                   navigation={navigation}
//                   onChecklistCreated={handleChecklistCreatedCallback}
//                 />
//               </Animatable.View>
//             )}

//             {step === 2 && (
//               <Animatable.View
//                 animation="slideInRight"
//                 duration={600}
//               >
//                 <Duration
//                   getCleanTime={handleOnCleaningTime}
//                   getCleanDate={handleOnCleaningDate}
//                   formData={formData}
//                   setFormData={setFormData}
//                   validateForm={validateForm}
//                 />
//               </Animatable.View>
//             )}

//             {step === 3 && (
//               <Animatable.View
//                 animation="slideInRight"
//                 duration={600}
//               >
//                 <CleaningTask
//                   onExtraSelect={handleCleanignExtraSelection}
//                   extraTasks={handleExtraTaskTime}
//                   totalTaskTime={handleTotalTaskTime}
//                   roomBathChange={handleBedroomBathroom}
//                   formData={formData}
//                   setFormData={setFormData}
//                   extras={extras}
//                   validateForm={validateForm}
//                 />
//               </Animatable.View>
//             )}

//             {step === 4 && (
//               <Animatable.View
//                 animation="slideInRight"
//                 duration={600}
//               >
//                 <Review
//                   onExtraSelect={handleCleanignExtraSelection}
//                   formData={formData}
//                   setFormData={setFormData}
//                   extras={extras}
//                   validateForm={validateForm}
//                   step={handleEditStep}
//                 />
//               </Animatable.View>
//             )}
//           </View>
//         </View>

//         <View style={styles.footerSticky}>
//           <View style={styles.buttonRow}>
//             {step > 1 && (
//               <TouchableOpacity
//                 style={styles.previous_button}
//                 onPress={handlePrevStep}
//               >
//                 <View style={styles.previous_icon}>
//                   <AntDesign
//                     name="caretleft"
//                     size={20}
//                     color={COLORS.gray}
//                   />

//                   <Text style={styles.previous_buttonText}>
//                     {tSafe('previous', ' Previous')}
//                   </Text>
//                 </View>
//               </TouchableOpacity>
//             )}

//             <View style={{ flex: 1 }} />

//             {step < 4 ? (
//               <TouchableOpacity
//                 style={[
//                   styles.nextButton,
//                   getCurrentStepValidation()
//                     ? styles.validButton
//                     : styles.invalidButton,
//                 ]}
//                 onPress={handleNextStep}
//                 disabled={!getCurrentStepValidation()}
//               >
//                 <Text style={styles.buttonText}>
//                   {tSafe('next', 'Next')}
//                 </Text>
//               </TouchableOpacity>
//             ) : (
//               <TouchableOpacity
//                 style={styles.button}
//                 onPress={handleSubmit}
//               >
//                 <Text style={styles.buttonText}>
//                   {tSafe('save_publish', 'Save & Publish')}
//                 </Text>
//               </TouchableOpacity>
//             )}
//           </View>
//         </View>
//       </View>
//     </KeyboardAvoidingView>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#f9f9f9',
//   },

//   content: {
//     flex: 1,
//   },

//   form: {
//     flex: 1,
//     padding: 20,
//   },

//   validationBanner: {
//     backgroundColor: '#FF6B6B',
//     padding: 10,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginHorizontal: 20,
//     marginTop: 10,
//     borderRadius: 8,
//   },

//   validationText: {
//     color: '#fff',
//     marginLeft: 8,
//     fontSize: 14,
//     fontWeight: '500',
//   },

//   footerSticky: {
//     borderTopWidth: 1,
//     borderTopColor: COLORS.light_gray_1,
//     paddingVertical: 15,
//     paddingHorizontal: 20,
//     backgroundColor: '#fff',
//   },

//   buttonRow: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//   },

//   button: {
//     backgroundColor: COLORS.primary,
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     borderRadius: 50,
//     minWidth: 120,
//     alignItems: 'center',
//   },

//   previous_button: {
//     backgroundColor: 'transparent',
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//     borderRadius: 5,
//   },

//   buttonText: {
//     color: '#ffffff',
//     fontSize: 16,
//     fontWeight: '600',
//   },

//   previous_buttonText: {
//     color: '#000',
//     fontSize: 16,
//     fontWeight: 'bold',
//   },

//   previous_icon: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//   },

//   nextButton: {
//     backgroundColor: 'gray',
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     borderRadius: 50,
//     minWidth: 120,
//     alignItems: 'center',
//   },

//   validButton: {
//     backgroundColor: COLORS.primary,
//   },

//   invalidButton: {
//     backgroundColor: 'gray',
//   },
// });

// export default NewBooking;














// import React, { useContext, useEffect, useState, useRef, useCallback } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   StatusBar,
//   KeyboardAvoidingView,
//   Platform,
//   ActivityIndicator,
//   TouchableOpacity
// } from 'react-native';
// import PropertyDetails from './CreateBookingContents/PropertyDetails';
// import { AuthContext } from '../../context/AuthContext';
// import Duration from './CreateBookingContents/Duration';
// import CleaningTask from './CreateBookingContents/CleaningTask';
// import Review from './CreateBookingContents/Review';
// import { AntDesign } from '@expo/vector-icons';
// import COLORS from '../../constants/colors';
// import * as Animatable from 'react-native-animatable';
// import { useBookingContext } from '../../context/BookingContext';
// import { useNavigation } from '@react-navigation/native';
// import userService from '../../services/connection/userService';
// import { calculateCleaningTimeByTasks } from '../../utils/calculateCleaningTimeByTasks';
// import ROUTES from '../../constants/routes';
// import StepsIndicator from '../../components/shared/StepsIndicator';
// import { before_photos, checklist } from '../../utils/tasks_photo';
// import HeaderWithStatusBarAndClose from '../../components/shared/HeaderWithStatusBarAndClose';
// import { addExtraCleaningTasks } from '../../utils/addExtraCleaningTasks';
// import Toast from 'react-native-toast-message';
// import { formatDateToYYYYMMDD } from '../../utils/formatDate';
// import { tSafe } from '../../utils/tSafe';

// const NewBooking = ({ schedule, close_modal, mode }) => {
//   const { currency, currentUser, currentUserId } = useContext(AuthContext);
//   const { formData, setFormData, setModalVisible, modalVisible, resetFormData, handleCreateSchedule } = useBookingContext();
//   const navigation = useNavigation();

//   const [step, setStep] = useState(1);
//   const [extras, setExtras] = useState([]);
//   const [checkList, setChecklist] = useState([]);
//   const [updated_task_checklist, setUpdatedTaskChecklist] = useState([]);

//   // Validation states
//   const [stepValidations, setStepValidations] = useState({
//     step1: false,
//     step2: false,
//     step3: false,
//     step4: true
//   });
//   const validationRef = useRef({
//     step1: false,
//     step2: false,
//     step3: false,
//     step4: true
//   });

//   // Refs for tracking
//   const checklistCreatedRef = useRef(false);
//   const prevFormDataRef = useRef({});

//   // Job tracking states
//   const [isPolling, setIsPolling] = useState(false);
//   const [jobStatus, setJobStatus] = useState(null);
//   const [jobProgress, setJobProgress] = useState('');
//   const [pollingComplete, setPollingComplete] = useState(false);
//   const [pollingError, setPollingError] = useState(null);
//   const [progressPercentage, setProgressPercentage] = useState(0);
//   const [additionalInfo, setAdditionalInfo] = useState('');
//   const [currentJobId, setCurrentJobId] = useState(null);

//   // Interval ref for cleanup
//   const pollingIntervalRef = useRef(null);

//   const taskTimes = {
//     "Window Washing": 20,
//     "Inside Cabinets": 15,
//     "Carpet Cleaning": 30,
//     "Upholstery Cleaning": 20,
//     "Tile & Grout Cleaning": 50,
//     "Hardwood Floor Refinishing": 50,
//     "Inside Fridge": 5,
//     "Inside Oven": 30,
//     "Pet Cleanup": 20,
//     "Dishwasher": 30,
//     "Laundry": 30,
//     "Exterior": 120,
//   };

//   // Cleanup interval on unmount
//   useEffect(() => {
//     return () => {
//       if (pollingIntervalRef.current) {
//         clearInterval(pollingIntervalRef.current);
//       }
//     };
//   }, []);

//   // Form change effect
//   useEffect(() => {
//     if (prevFormDataRef.current.aptId !== formData.aptId ||
//         prevFormDataRef.current.checklistId !== formData.checklistId ||
//         prevFormDataRef.current.checklists?.length !== formData.checklists?.length) {
//       if (step === 1) {
//         const hasChecklist = formData.checklistId || (formData.checklists && formData.checklists.length > 0);
//         const isValid = formData.aptId && hasChecklist;
//         validateForm(isValid);
//       }
//       prevFormDataRef.current = {
//         aptId: formData.aptId,
//         checklistId: formData.checklistId,
//         checklists: formData.checklists
//       };
//     }
//   }, [formData.aptId, formData.checklistId, formData.checklists, step]);

//   // Modal open/close effect
//   useEffect(() => {
//     if (schedule && !formData.cleaning_date) {
//       setFormData(schedule.schedule);
//     }
//     if (modalVisible) {
//       checklistCreatedRef.current = false;
//       if (step === 1 && formData.aptId) {
//         const hasChecklist = formData.checklistId || (formData.checklists && formData.checklists.length > 0);
//         validateForm(formData.aptId && hasChecklist);
//       }
//     }
//     if (!modalVisible) {
//       validationRef.current = { step1: false, step2: false, step3: false, step4: true };
//       setStepValidations({ step1: false, step2: false, step3: false, step4: true });
//       prevFormDataRef.current = {};
//     }
//   }, [schedule, modalVisible, mode, resetFormData, setFormData]);

//   // Log step changes
//   useEffect(() => {
//     console.log(`Step changed to ${step}, validation:`, validationRef.current[`step${step}`]);
//   }, [step]);

//   // Validation helper
//   const validateForm = useCallback((isFormValid) => {
//     validationRef.current[`step${step}`] = isFormValid;
//     setStepValidations(prev => ({ ...prev, [`step${step}`]: isFormValid }));
//   }, [step]);

//   const forceStep1Validation = useCallback(() => {
//     if (step === 1) {
//       const hasChecklist = formData.checklistId || (formData.checklists && formData.checklists.length > 0);
//       validateForm(formData.aptId && hasChecklist);
//     }
//   }, [step, formData.aptId, formData.checklistId, formData.checklists, validateForm]);

//   const resetSubsequentStepsValidation = useCallback((fromStep) => {
//     for (let i = fromStep + 1; i <= 3; i++) {
//       validationRef.current[`step${i}`] = false;
//       setStepValidations(prev => ({ ...prev, [`step${i}`]: false }));
//     }
//   }, []);

//   const getCurrentStepValidation = useCallback(() => {
//     return validationRef.current[`step${step}`];
//   }, [step]);

//   // Checklist callback
//   const handleChecklistCreatedCallback = useCallback((checklistData) => {
//     checklistCreatedRef.current = true;
//     setTimeout(() => forceStep1Validation(), 100);
//   }, [forceStep1Validation]);

//   // Form handlers
//   const handleOnCleaningTime = useCallback((value) => {
//     setFormData(prev => ({ ...prev, cleaning_time: value }));
//   }, [setFormData]);

//   const handleOnCleaningDate = useCallback((value) => {
//     setFormData(prev => ({ ...prev, cleaning_date: value }));
//   }, [setFormData]);

//   const handleSelectedProperty = useCallback((text, input) => {
//     setFormData(prev => ({ ...prev, [input]: text }));
//   }, [setFormData]);

//   const handleCleanignExtraSelection = useCallback((selectedExtras) => {
//     setExtras(selectedExtras);
//   }, []);

//   const handleExtraTaskTime = useCallback((extra_task, input) => {
//     const extraCleaningTime = calculateCleaningTimeByTasks(extra_task, taskTimes);
//     setFormData(prev => ({ ...prev, [input]: extraCleaningTime }));
//   }, [setFormData]);

//   const handleTotalTaskTime = useCallback((totalTime, input) => {
//     setFormData(prev => ({ ...prev, [input]: totalTime }));
//   }, [setFormData]);

//   const handleBedroomBathroom = useCallback((text, input) => {
//     setFormData(prev => ({ ...prev, [input]: text }));
//   }, [setFormData]);

//   const handleNextStep = useCallback(() => {
//     if (getCurrentStepValidation()) {
//       setStep(prev => prev + 1);
//     }
//   }, [getCurrentStepValidation]);

//   const handlePrevStep = useCallback(() => {
//     if (step > 1) setStep(prev => prev - 1);
//   }, [step]);

//   const handleEditStep = useCallback((stp) => {
//     setStep(stp);
//   }, []);

//   const handleInputChange = useCallback((name, value) => {
//     setFormData(prev => ({ ...prev, [name]: value }));
//   }, [setFormData]);

//   const handleClose = useCallback(() => {
//     setModalVisible(false);
//     resetFormData();
//   }, [setModalVisible, resetFormData]);

//   const handlePropertyChange = useCallback((newPropertyData) => {
//     resetSubsequentStepsValidation(1);
//     setFormData(prev => ({
//       ...prev,
//       ...newPropertyData,
//       cleaning_date: '',
//       cleaning_time: '',
//       cleaning_end_time: '',
//       total_cleaning_fee: newPropertyData.regular_cleaning_fee || 0,
//       total_cleaning_time: newPropertyData.regular_cleaning_time || 0
//     }));
//     setTimeout(() => forceStep1Validation(), 100);
//   }, [resetSubsequentStepsValidation, setFormData, forceStep1Validation]);

//   const createTaskChecklist = useCallback(() => {
//     if (formData.extra && formData.extra.length > 0) {
//       const formattedExtras = formData.extra.map((item, index) => ({
//         id: index + 1,
//         label: item.label,
//         value: item
//       }));
//       const cleanedArray = formattedExtras.map(service => {
//         const { icon, price, ...valueWithoutIconAndPrice } = service.value;
//         return { ...service, value: valueWithoutIconAndPrice };
//       });
//       const formattedRegular = formData.regular_cleaning.map((item, index) => ({
//         id: index + 1,
//         label: item.label,
//         value: item
//       }));
//       setUpdatedTaskChecklist([...cleanedArray, ...formattedRegular]);
//     } else {
//       const formattedRegular = formData.regular_cleaning?.map((item, index) => ({
//         id: index + 1,
//         label: item.label,
//         value: item
//       })) || [];
//       setUpdatedTaskChecklist(formattedRegular);
//     }
//   }, [formData.extra, formData.regular_cleaning]);


//   console.log("Print the schedule", formData)

//   // Polling function
//   const startJobPolling = useCallback(async (jobId) => {
//     setCurrentJobId(jobId);
    
//     setIsPolling(true);
//     setPollingComplete(false);
//     setPollingError(null);
    

//     let pollCount = 0;
//     const maxPolls = 60;

//     if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);

//     pollingIntervalRef.current = setInterval(async () => {
//       pollCount++;
//       try {
//         const response = await userService.getJobStatus(jobId);
//         const statusData = response.data;
//         setJobStatus(statusData.status);
        

//         if (statusData.progress) {
//           const progress = statusData.progress;
//           if (progress.percentage !== undefined) setProgressPercentage(progress.percentage);
//           if (progress.current_action) {
//             setJobProgress(progress.current_action);
//           } else if (progress.current_stage) {
//             const stageMessages = {
//               'starting': tSafe('job_starting', '🔄 Starting schedule processing...'),
//               'finding_cleaners': tSafe('job_finding_cleaners', '🔍 Finding available cleaners in your area...'),
//               'sending_host_notification': tSafe('job_sending_host_notification', '📧 Sending confirmation...'),
//               'sending_cleaner_requests': tSafe('job_sending_cleaner_requests', '📨 Notifying available cleaners...'),
//               'completed': tSafe('job_completed', '✅ All tasks completed! Redirecting...'),
//               'error': tSafe('job_error', '❌ An error occurred')
//             };
//             setJobProgress(stageMessages[progress.current_stage] || progress.current_stage);
//           }
//           if (progress.cleaners_found !== undefined) {
//             setAdditionalInfo(tSafe('found_cleaners', 'Found {count} cleaners', { count: progress.cleaners_found }));
//           }
//           if (progress.notifications_sent !== undefined) {
//             setAdditionalInfo(tSafe('notified_cleaners', 'Notified {count} cleaners', { count: progress.notifications_sent }));
//           }
          
//         } else {
//           switch (statusData.status) {
//             case 'queued':
//               setJobProgress(tSafe('job_queued', '🔄 Your schedule is in queue...'));
//               setProgressPercentage(0);
//               break;
//             case 'started':
//               setJobProgress(tSafe('job_started', '🔄 Processing your schedule...'));
//               setProgressPercentage(25);
//               break;
//             case 'finished':
//               setJobProgress(tSafe('job_finished', '✅ All tasks completed! Redirecting...'));
//               setProgressPercentage(100);
//               break;
//             case 'failed':
//               setJobProgress(tSafe('job_failed', '❌ We encountered an issue.'));
//               setProgressPercentage(0);
//               break;
//           }
//         }

//         // if (statusData.status === 'finished') {
//         //   setPollingComplete(true);
//         //   clearInterval(pollingIntervalRef.current);
//         //   pollingIntervalRef.current = null;
//         //   setTimeout(() => {
//         //     validationRef.current = { step1: false, step2: false, step3: false, step4: true };
//         //     setStepValidations({ step1: false, step2: false, step3: false, step4: true });
//         //     setIsPolling(false);
//         //     handleCreateSchedule(false);
//         //     navigation.navigate(ROUTES.host_home_tab);
//         //   }, 2000);
//         // }


//         if (statusData.status === 'finished') {
//           setPollingComplete(true);
//           clearInterval(pollingIntervalRef.current);
//           pollingIntervalRef.current = null;
//           setTimeout(() => {
//             // 1️⃣ Close the modal and reset context
//             handleCreateSchedule(false);   // this should close the modal
//             // 2️⃣ Wait a tiny bit for the modal to disappear
//             setTimeout(() => {
//               setIsPolling(false);
//               // 3️⃣ Replace the modal stack with the host home tab
//               navigation.replace(ROUTES.host_home_tab);
//             }, 300);
//           }, 2000);
//         }

//         if (statusData.status === 'failed') {
//           setPollingError(tSafe('job_failed_error', 'Job failed'));
//           clearInterval(pollingIntervalRef.current);
//           pollingIntervalRef.current = null;
//           setIsPolling(false);
//         }

//         // if (pollCount >= maxPolls) {
//         //   clearInterval(pollingIntervalRef.current);
//         //   pollingIntervalRef.current = null;
//         //   setJobProgress(tSafe('job_timeout', '✅ Schedule created! Some tasks may still be processing.'));
//         //   setPollingComplete(true);
//         //   setPollingError(tSafe('job_timeout_error', 'Processing took longer than expected'));
//         //   setTimeout(() => {
//         //     validationRef.current = { step1: false, step2: false, step3: false, step4: true };
//         //     setStepValidations({ step1: false, step2: false, step3: false, step4: true });
//         //     setIsPolling(false);
//         //     handleCreateSchedule(false);
            
//         //     console.log('Navigating to:', ROUTES.host_home_tab);
//         //     navigation.navigate(ROUTES.host_home_tab);
//         //   }, 2000);
//         // }

//         if (pollCount >= maxPolls) {
//           clearInterval(pollingIntervalRef.current);
//           pollingIntervalRef.current = null;
//           setPollingComplete(true);
//           setTimeout(() => {
//             handleCreateSchedule(false);
//             setTimeout(() => {
//               setIsPolling(false);
//               navigation.replace(ROUTES.host_home_tab);
//             }, 300);
//           }, 2000);
//         }
//       } catch (error) {
//         console.log('Polling error:', error);
//         // if (error.response?.status === 404 && pollCount > 2) {
//         //   setJobProgress(tSafe('job_completed_processing', '✅ Schedule processing completed!'));
//         //   setPollingComplete(true);
//         //   clearInterval(pollingIntervalRef.current);
//         //   pollingIntervalRef.current = null;
//         //   setTimeout(() => {
//         //     validationRef.current = { step1: false, step2: false, step3: false, step4: true };
//         //     setStepValidations({ step1: false, step2: false, step3: false, step4: true });
//         //     setIsPolling(false);
//         //     handleCreateSchedule(false);
//         //     navigation.navigate(ROUTES.host_home_tab);
//         //   }, 2000);
//         // }
//         if (error.response?.status === 404 && pollCount > 2) {
//           setJobProgress(tSafe('job_completed_processing', '✅ Schedule processing completed!'));
//           setPollingComplete(true);
//           clearInterval(pollingIntervalRef.current);
//           pollingIntervalRef.current = null;
//           setTimeout(() => {
//             handleCreateSchedule(false);
//             setTimeout(() => {
//               setIsPolling(false);
//               navigation.replace(ROUTES.host_home_tab);
//             }, 300);
//           }, 2000);
//         }
        
//       }
//     }, 3000);
//   }, [handleCreateSchedule, navigation]);

//   console.log("Current-user-details", currentUser)
//   // Submit handler
//   const handleSubmit = useCallback(async () => {
//     const formattedData = {
//       ...formData,
//       cleaning_date: formatDateToYYYYMMDD(formData.cleaning_date)
//     };
//     const updatedChecklist = addExtraCleaningTasks(checklist, formattedData.extra);
//     const data = {
//       hostInfo: currentUser,
//       schedule: formattedData,
//       checklist: updatedChecklist,
//       before_photos: before_photos
//     };

//     try {
//       const response = await userService.createSchedule(data);
//       if (response.status === 200) {
//         const job_id = response.data.job_id;
//         Toast.show({ type: 'success', text1: tSafe('schedule_created', 'Schedule created! Processing notifications...') });
//         startJobPolling(job_id);
//       } else {
//         throw new Error('Failed to create schedule');
//       }
//     } catch (err) {
//       console.log(err);
//       Toast.show({ type: 'error', text1: tSafe('error_title', 'Something went wrong'), text2: tSafe('try_again', 'Please try again') });
//       setIsPolling(false);
//     }
//   }, [formData, checklist, currentUser, startJobPolling]);

//   const handleManualRedirect = useCallback(() => {
//     validationRef.current = { step1: false, step2: false, step3: false, step4: true };
//     setStepValidations({ step1: false, step2: false, step3: false, step4: true });
//     setIsPolling(false);
//     handleCreateSchedule(false);
//     navigation.replace(ROUTES.host_home_tab);
//   }, [handleCreateSchedule, navigation]);

//   // Render
//   return (
//     <KeyboardAvoidingView
//       style={{ flex: 1 }}
//       behavior={Platform.OS === 'ios' ? 'padding' : undefined}
//     >
//       <View style={styles.container}>
//         <StatusBar barStyle="dark-content" backgroundColor="white" />
//         <HeaderWithStatusBarAndClose
//           title={isPolling ? tSafe('creating_schedule', 'Creating Schedule...') : tSafe('create_schedule', 'Create Schedule')}
//           onClose={handleClose}
//         />
//         <StepsIndicator step={step} />

//         {!isPolling && !getCurrentStepValidation() && step < 4 && (
//           <View style={styles.validationBanner}>
//             <AntDesign name="exclamationcircle" size={16} color="#fff" />
//             <Text style={styles.validationText}>
//               {step === 1
//                 ? tSafe('validation_step1', 'Please select a property and ensure it has a checklist')
//                 : tSafe('validation_general', 'Please fill in all required fields to continue')}
//             </Text>
//           </View>
//         )}

//         <View style={styles.content}>
//           {isPolling ? (
//             <View style={styles.pollingContainer}>
//               <View style={styles.pollingContent}>
//                 <ActivityIndicator size="large" color={COLORS.primary} style={styles.pollingSpinner} />
//                 <Text style={styles.pollingTitle}>{tSafe('setting_up_schedule', 'Setting up your schedule')}</Text>
//                 <Text style={styles.pollingText}>{jobProgress}</Text>
//                 {jobStatus === 'started' && (
//                   <Text style={styles.pollingHint}>
//                     {tSafe('polling_hint', 'This usually takes 10-30 seconds as we find the best cleaners near you')}
//                   </Text>
//                 )}
//                 {pollingError && <Text style={styles.pollingErrorText}>{pollingError}</Text>}
//                 {pollingComplete && (
//                   <View style={styles.pollingCompleteSection}>
//                     <AntDesign name="checkcircle" size={24} color="#4CAF50" />
//                     <Text style={styles.pollingCompleteText}>{tSafe('all_done_redirecting', 'All done! Redirecting...')}</Text>
//                   </View>
//                 )}
//                 {(jobStatus === 'queued' || jobStatus === 'started') && (
//                   <TouchableOpacity style={styles.pollingManualButton} onPress={handleManualRedirect}>
//                     <Text style={styles.pollingManualText}>{tSafe('continue_to_dashboard', 'Continue to dashboard')}</Text>
//                     <Text style={styles.pollingManualSubtext}>
//                       {tSafe('notifications_background', '(Notifications will continue in background)')}
//                     </Text>
//                   </TouchableOpacity>
//                 )}
//               </View>
//             </View>
//           ) : (
//             <View style={styles.form}>
//               {step === 1 && (
//                 <Animatable.View animation="slideInRight" duration={550}>
//                   <PropertyDetails
//                     selectedProperty={handleSelectedProperty}
//                     formData={formData}
//                     setFormData={setFormData}
//                     validateForm={validateForm}
//                     onPropertyChange={handlePropertyChange}
//                     navigation={navigation}
//                     onChecklistCreated={handleChecklistCreatedCallback}
//                   />
//                 </Animatable.View>
//               )}
//               {step === 2 && (
//                 <Animatable.View animation="slideInRight" duration={600}>
//                   <Duration
//                     getCleanTime={handleOnCleaningTime}
//                     getCleanDate={handleOnCleaningDate}
//                     formData={formData}
//                     setFormData={setFormData}
//                     validateForm={validateForm}
//                   />
//                 </Animatable.View>
//               )}
//               {step === 3 && (
//                 <Animatable.View animation="slideInRight" duration={600}>
//                   <CleaningTask
//                     onExtraSelect={handleCleanignExtraSelection}
//                     extraTasks={handleExtraTaskTime}
//                     totalTaskTime={handleTotalTaskTime}
//                     roomBathChange={handleBedroomBathroom}
//                     formData={formData}
//                     setFormData={setFormData}
//                     extras={extras}
//                     validateForm={validateForm}
//                   />
//                 </Animatable.View>
//               )}
//               {step === 4 && (
//                 <Animatable.View animation="slideInRight" duration={600}>
//                   <Review
//                     onExtraSelect={handleCleanignExtraSelection}
//                     formData={formData}
//                     setFormData={setFormData}
//                     extras={extras}
//                     validateForm={validateForm}
//                     step={handleEditStep}
//                   />
//                 </Animatable.View>
//               )}
//             </View>
//           )}
//         </View>

//         {!isPolling && (
//           <View style={styles.footerSticky}>
//             <View style={styles.buttonRow}>
//               {step > 1 && (
//                 <TouchableOpacity style={styles.previous_button} onPress={handlePrevStep}>
//                   <View style={styles.previous_icon}>
//                     <AntDesign name="caretleft" size={20} color={COLORS.gray} />
//                     <Text style={styles.previous_buttonText}>{tSafe('previous', ' Previous')}</Text>
//                   </View>
//                 </TouchableOpacity>
//               )}
//               <View style={{ flex: 1 }} />
//               {step < 4 ? (
//                 <TouchableOpacity
//                   style={[
//                     styles.nextButton,
//                     getCurrentStepValidation() ? styles.validButton : styles.invalidButton,
//                   ]}
//                   onPress={handleNextStep}
//                   disabled={!getCurrentStepValidation()}
//                 >
//                   <Text style={styles.buttonText}>{tSafe('next', 'Next')}</Text>
//                 </TouchableOpacity>
//               ) : (
//                 <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={isPolling}>
//                   <Text style={styles.buttonText}>{tSafe('save_publish', 'Save & Publish')}</Text>
//                 </TouchableOpacity>
//               )}
//             </View>
//           </View>
//         )}
//       </View>
//     </KeyboardAvoidingView>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#f9f9f9',
//   },
//   content: {
//     flex: 1,
//   },
//   form: {
//     flex: 1,
//     padding: 20,
//   },
//   validationBanner: {
//     backgroundColor: '#FF6B6B',
//     padding: 10,
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'center',
//     marginHorizontal: 20,
//     marginTop: 10,
//     borderRadius: 8,
//   },
//   validationText: {
//     color: '#fff',
//     marginLeft: 8,
//     fontSize: 14,
//     fontWeight: '500',
//   },
//   pollingContainer: {
//     flex: 1,
//     backgroundColor: '#f9f9f9',
//     justifyContent: 'center',
//     alignItems: 'center',
//     padding: 30,
//   },
//   pollingContent: {
//     alignItems: 'center',
//     width: '100%',
//   },
//   pollingSpinner: {
//     marginBottom: 25,
//   },
//   pollingTitle: {
//     fontSize: 22,
//     fontWeight: 'bold',
//     color: COLORS.primary,
//     marginBottom: 15,
//     textAlign: 'center',
//   },
//   pollingText: {
//     fontSize: 16,
//     color: COLORS.dark,
//     textAlign: 'center',
//     marginBottom: 15,
//     lineHeight: 22,
//   },
//   pollingHint: {
//     fontSize: 14,
//     color: COLORS.gray,
//     textAlign: 'center',
//     fontStyle: 'italic',
//     marginTop: 10,
//     lineHeight: 18,
//   },
//   pollingErrorText: {
//     fontSize: 14,
//     color: '#f44336',
//     textAlign: 'center',
//     marginTop: 10,
//     fontWeight: '500',
//   },
//   pollingCompleteSection: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 15,
//   },
//   pollingCompleteText: {
//     fontSize: 16,
//     color: '#4CAF50',
//     fontWeight: '600',
//     textAlign: 'center',
//     marginLeft: 8,
//   },
//   pollingManualButton: {
//     marginTop: 25,
//     padding: 15,
//     backgroundColor: COLORS.light_gray_1,
//     borderRadius: 8,
//     alignItems: 'center',
//     width: '80%',
//   },
//   pollingManualText: {
//     fontSize: 14,
//     color: COLORS.primary,
//     fontWeight: '600',
//   },
//   pollingManualSubtext: {
//     fontSize: 12,
//     color: COLORS.gray,
//     marginTop: 4,
//     textAlign: 'center',
//   },
//   footerSticky: {
//     borderTopWidth: 1,
//     borderTopColor: COLORS.light_gray_1,
//     paddingVertical: 15,
//     paddingHorizontal: 20,
//     backgroundColor: '#fff',
//   },
//   buttonRow: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//   },
//   button: {
//     backgroundColor: COLORS.primary,
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     borderRadius: 50,
//     minWidth: 120,
//     alignItems: 'center',
//   },
//   previous_button: {
//     backgroundColor: 'transparent',
//     paddingVertical: 12,
//     paddingHorizontal: 20,
//     borderRadius: 5,
//   },
//   buttonText: {
//     color: '#ffffff',
//     fontSize: 16,
//     fontWeight: '600',
//   },
//   previous_buttonText: {
//     color: '#000',
//     fontSize: 16,
//     fontWeight: 'bold',
//   },
//   previous_icon: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//   },
//   nextButton: {
//     backgroundColor: 'gray',
//     paddingVertical: 12,
//     paddingHorizontal: 25,
//     borderRadius: 50,
//     minWidth: 120,
//     alignItems: 'center',
//   },
//   validButton: {
//     backgroundColor: COLORS.primary,
//   },
//   invalidButton: {
//     backgroundColor: 'gray',
//   },
// });

// export default NewBooking;