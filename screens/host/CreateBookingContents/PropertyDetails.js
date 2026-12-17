import React, {
  useState,
  useEffect,
  useContext,
  useCallback,
  useRef,
} from 'react';
import COLORS from '../../../constants/colors';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { AuthContext } from '../../../context/AuthContext';
import * as Animatable from 'react-native-animatable';
import FloatingLabelPickerSelect from '../../../components/shared/FloatingLabelPicker';
import SingleApartmentItem from '../../../components/shared/SingleApartmentItem';
import userService from '../../../services/connection/userService';
import { calculateRoomCleaningTime } from '../../../utils/calculateRoomCleaningTime';
import { calculateCleaningPrice } from '../../../utils/calculateCleaningPrice';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useBookingContext } from '../../../context/BookingContext';
import ROUTES from '../../../constants/routes';
import { tSafe } from '../../../utils/tSafe';

// ============================================================================
// Checklist helpers — module scope so they are created once
// ============================================================================

// Flatten all room tasks from a single checklist document.
const extractChecklistTasks = (checklistDoc) => {
  if (!checklistDoc || typeof checklistDoc !== 'object') return [];

  const groups = checklistDoc.checklist || {};
  const tasks = [];

  Object.values(groups).forEach((group) => {
    if (!group || typeof group !== 'object') return;
    const details = group.details || {};
    Object.values(details).forEach((room) => {
      if (Array.isArray(room?.tasks)) {
        tasks.push(...room.tasks);
      }
    });
  });

  return tasks;
};

// Returns per-group task counts.
//   [{ group: 'group_a', label: 'Group A', count: 13 }, ...]
const extractGroupTaskCounts = (checklistDoc) => {
  if (!checklistDoc || typeof checklistDoc !== 'object') return [];

  const groups = checklistDoc.checklist || {};

  return Object.entries(groups).map(([groupKey, group]) => {
    const details = group?.details || {};
    let count = 0;

    Object.values(details).forEach((room) => {
      if (Array.isArray(room?.tasks)) {
        count += room.tasks.length;
      }
    });

    return {
      group: groupKey,
      label: groupKey
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      count,
    };
  });
};

// Compact summary line shown under the checklist name.
//   single group  → "13 tasks configured"
//   multiple      → "13 tasks per group · 2 groups"
const formatTaskSummary = (groupCounts) => {
  if (!Array.isArray(groupCounts) || groupCounts.length === 0) {
    return tSafe('no_tasks_configured', 'No tasks configured');
  }

  if (groupCounts.length === 1) {
    const count = groupCounts[0].count;
    return tSafe(
      'tasks_configured_count',
      '{{count}} task{{plural}} configured'
    )
      .replace('{{count}}', String(count))
      .replace('{{plural}}', count === 1 ? '' : 's');
  }

  const counts = groupCounts.map((g) => g.count);
  const min = Math.min(...counts);

  return tSafe(
    'tasks_per_group_compact',
    '{{count}} tasks per group · {{groups}} groups'
  )
    .replace('{{count}}', String(min))
    .replace('{{groups}}', String(groupCounts.length));
};

// ============================================================================
// Component
// ============================================================================

export default function PropertyDetails({
  selectedProperty,
  formData,
  setFormData,
  validateForm,
  onPropertyChange,
  navigation,
  onChecklistCreated,
}) {
  const { currentUserId } = useContext(AuthContext);
  const { setModalVisible, handleCreateSchedule } = useBookingContext();

  const [ownerApartments, setOwnerApartments] = useState([]);
  const [checkingChecklist, setCheckingChecklist] = useState(false);
  const [checklistStatus, setChecklistStatus] = useState({
    hasChecklist: false,
    checklistId: null,
    checklistName: null,
    checklistTasks: [],
    groupTaskCounts: [],
  });

  // Use refs to prevent infinite loops
  const initialLoadRef = useRef(true);
  const prevAptIdRef = useRef(null);

  // Validation effect
  useEffect(() => {
    if (initialLoadRef.current) {
      initialLoadRef.current = false;
      return;
    }

    const isFormValid =
      formData?.aptId &&
      (formData?.checklistId || formData?.checklists?.length > 0);

    console.log('[PropertyDetails] Validation check:', {
      aptId: formData?.aptId,
      checklistId: formData?.checklistId,
      checklistsLength: formData?.checklists?.length,
      isValid: isFormValid,
    });

    if (validateForm) {
      validateForm(isFormValid);
    }
  }, [formData?.aptId, formData?.checklistId, formData?.checklists]);

  // Memoized validateForm callback
  const memoizedValidateForm = useCallback(() => {
    if (!validateForm) return;
    const isFormValid =
      formData?.aptId &&
      (formData?.checklistId || formData?.checklists?.length > 0);
    validateForm(isFormValid);
  }, [
    formData?.aptId,
    formData?.checklistId,
    formData?.checklists,
    validateForm,
  ]);

  // Fetch apartments on mount
  useEffect(() => {
    fetchApartments();
  }, []);

  // Recheck checklist when apartment changes
  useEffect(() => {
    if (!formData?.aptId || formData.aptId === prevAptIdRef.current) {
      return;
    }

    console.log(
      '[PropertyDetails] Apartment changed, checking checklist for:',
      formData.aptId
    );
    prevAptIdRef.current = formData.aptId;

    const timer = setTimeout(() => {
      checkApartmentChecklist(formData.aptId);
    }, 100);

    return () => clearTimeout(timer);
  }, [formData?.aptId]);

  const fetchApartments = useCallback(async () => {
    try {
      const response = await userService.getApartment(currentUserId);
      const apartments = response.data;
      setOwnerApartments(apartments);
      console.log('My properties select', apartments);
    } catch (error) {
      console.error('Error fetching apartments:', error);
    }
  }, [currentUserId]);

  const checkApartmentChecklist = useCallback(async (apartmentId) => {
    if (!apartmentId) return;

    setCheckingChecklist(true);

    try {
      const apartmentResponse = await userService.getApartmentById(apartmentId);
      const apartment = apartmentResponse.data;

      const checklists = Array.isArray(apartment.checklists)
        ? apartment.checklists
        : [];

      console.log('[PropertyDetails] Apartment checklist IDs:', checklists);

      if (checklists.length === 0) {
        const empty = {
          hasChecklist: false,
          checklistId: null,
          checklistName: null,
          checklistTasks: [],
          groupTaskCounts: [],
        };

        setChecklistStatus(empty);
        setFormData((prev) => ({
          ...prev,
          checklists: [],
          checklistId: null,
          checklistName: null,
          checklistTasks: [],
          groupTaskCounts: [],
        }));
        return;
      }

      // Fetch all checklist docs; tolerate individual failures.
      const responses = await Promise.all(
        checklists.map((id) =>
          userService.getChecklistById(id).catch((err) => {
            console.warn(
              '[PropertyDetails] Failed to fetch checklist',
              id,
              err?.response?.data || err?.message
            );
            return null;
          })
        )
      );

      // Normalize the response wrapping across possible shapes.
      const checklistDocs = responses
        .map((r) => r?.data?.data || r?.data || r || null)
        .filter(Boolean);

      const allTasks = checklistDocs.flatMap(extractChecklistTasks);
      const groupTaskCounts = checklistDocs.flatMap(extractGroupTaskCounts);

      const checklistName =
        checklistDocs.length === 1
          ? checklistDocs[0].checklistName || null
          : checklistDocs.length > 1
            ? `${checklistDocs.length} checklists`
            : null;

      console.log('[PropertyDetails] Task summary:', {
        checklistCount: checklistDocs.length,
        totalTasks: allTasks.length,
        groupTaskCounts,
      });

      const next = {
        hasChecklist: checklistDocs.length > 0,
        checklistId: checklists[0],
        checklistName,
        checklistTasks: allTasks,
        groupTaskCounts,
      };

      setChecklistStatus(next);
      setFormData((prev) => ({
        ...prev,
        checklists,
        checklistId: checklists[0],
        checklistName,
        checklistTasks: allTasks,
        groupTaskCounts,
      }));
    } catch (error) {
      console.error(
        '[PropertyDetails] Error checking checklist:',
        error
      );

      const empty = {
        hasChecklist: false,
        checklistId: null,
        checklistName: null,
        checklistTasks: [],
        groupTaskCounts: [],
      };

      setChecklistStatus(empty);
      setFormData((prev) => ({
        ...prev,
        checklists: [],
        checklistId: null,
        checklistName: null,
        checklistTasks: [],
        groupTaskCounts: [],
      }));
    } finally {
      setCheckingChecklist(false);
    }
  }, []);

  const handleApartmentChange = useCallback(
    (apartment) => {
      if (!apartment) return;

      const cleaningFee = calculateCleaningPrice(apartment.roomDetails);
      const cleaningTime = calculateRoomCleaningTime(apartment.roomDetails);

      const checklists = Array.isArray(apartment.checklists)
        ? apartment.checklists
        : [];

      const selectedChecklistId = checklists[0] || null;

      const updatedFormData = {
        address: apartment.address,
        aptId: apartment._id,
        apartment_name: apartment.apt_name,
        apartment_latitude: apartment.latitude,
        apartment_longitude: apartment.longitude,

        selected_apt_room_type_and_size: apartment.roomDetails,

        regular_cleaning_fee: cleaningFee,
        regular_cleaning_time: cleaningTime,

        total_cleaning_fee: cleaningFee,
        total_cleaning_time: cleaningTime,

        expected_cleaners: 1,
        group_task: false,

        checklists,
        checklistId: selectedChecklistId,

        // checkApartmentChecklist will populate these in ~100 ms
        checklistName: null,
        checklistTasks: [],
        groupTaskCounts: [],
      };

      console.log('[PropertyDetails] Selected property form data:');

      setFormData(updatedFormData);

      if (onPropertyChange) {
        onPropertyChange(updatedFormData);
      }
    },
    [setFormData, onPropertyChange]
  );

  const handleCreateChecklist = useCallback(() => {
    if (!formData.aptId) {
      Alert.alert(
        tSafe('error_title', 'Error'),
        tSafe(
          'select_apartment_first',
          'Please select an apartment first'
        )
      );
      return;
    }

    console.log(
      '[PropertyDetails] Creating checklist for apartment:',
      formData.aptId
    );

    navigation.navigate(ROUTES.host_create_checklist, {
      propertyId: formData.aptId,
      apartmentName: formData.apartment_name,
      source: 'schedule',
      onChecklistCreated: handleChecklistCreated,
    });
    handleCreateSchedule(false);
  }, [formData.aptId, formData.apartment_name, navigation]);

  const handleChecklistCreated = useCallback(
    (checklistData) => {
      console.log(
        '[PropertyDetails] Checklist created callback received:',
        checklistData
      );

      if (onChecklistCreated) {
        onChecklistCreated(checklistData);
      }

      if (formData.aptId) {
        console.log(
          '[PropertyDetails] Re-checking checklist for apartment:',
          formData.aptId
        );
        checkApartmentChecklist(formData.aptId);
      }
    },
    [formData.aptId, checkApartmentChecklist, onChecklistCreated]
  );

  const selectedApartment =
    ownerApartments.find((apt) => apt._id === formData?.aptId) || null;

  return (
    <View>
      <Text style={{ fontSize: 24, fontWeight: 'bold' }}>
        {tSafe('choose_property', 'Choose Your Property')}
      </Text>
      <Text style={{ fontSize: 14, marginBottom: 20, color: COLORS.gray }}>
        {tSafe(
          'select_apartment_desc',
          'Select the Apartment You Want to Schedule for Cleaning'
        )}
      </Text>

      <FloatingLabelPickerSelect
        label={tSafe('select_apartment_1', 'Select Property')}
        value={formData?.aptId}
        onValueChange={(value) => {
          console.log('[PropertyDetails] Property selected:', value);
          const selected = ownerApartments.find(
            (apt) => apt._id === value
          );
          if (selected) {
            handleApartmentChange(selected);
          }
        }}
        items={ownerApartments.map((apt) => ({
          label: apt.apt_name,
          value: apt._id,
        }))}
      />

      {checkingChecklist && (
        <View style={styles.checklistChecking}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.checklistText}>
            {tSafe('checking_checklist', 'Checking for checklist...')}
          </Text>
        </View>
      )}

      {selectedApartment && (
        <Animatable.View animation="slideInRight" duration={550}>
          <SingleApartmentItem apartment={selectedApartment} />
        </Animatable.View>
      )}

      {formData?.aptId && !checkingChecklist && (
        <View style={styles.checklistStatus}>
          {checklistStatus.hasChecklist ? (
            <View style={styles.checklistAvailable}>
              <MaterialCommunityIcons
                name="checkbox-marked-circle-outline"
                size={24}
                color="#4CAF50"
              />
              <View style={styles.checklistInfo}>
                <Text style={styles.checklistName}>
                  {tSafe('checklist_prefix', 'Checklist:')}{' '}
                  {checklistStatus.checklistName ||
                    tSafe(
                      'untitled_checklist',
                      'Untitled Checklist'
                    )}
                </Text>

                <Text style={styles.checklistTasks}>
                  {formatTaskSummary(
                    checklistStatus.groupTaskCounts
                  )}
                </Text>

                {Array.isArray(
                  checklistStatus.groupTaskCounts
                ) &&
                  checklistStatus.groupTaskCounts.length > 1 && (
                    <View style={styles.groupBreakdown}>
                      {checklistStatus.groupTaskCounts.map((g) => (
                        <View key={g.group} style={styles.groupPill}>
                          <Text style={styles.groupPillLabel}>
                            {g.label}
                          </Text>
                          <Text style={styles.groupPillCount}>
                            {g.count}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
              </View>
            </View>
          ) : (
            <>
              <View style={styles.checklistMissing}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={24}
                  color="#FF6B6B"
                />
                <View style={styles.checklistInfo}>
                  <Text style={styles.checklistWarning}>
                    {tSafe(
                      'no_checklist_found',
                      'No checklist found for this property'
                    )}
                  </Text>
                  <Text style={styles.checklistInstruction}>
                    {tSafe(
                      'create_checklist_instruction',
                      'You need to create a checklist before scheduling cleaning'
                    )}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.createChecklistButton}
                onPress={handleCreateChecklist}
              >
                <Text style={styles.createChecklistButtonText}>
                  {tSafe('create_checklist', 'Create Checklist')}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      <View style={styles.note}>
        <Text style={styles.noteText}>
          {tSafe(
            'property_note',
            'Note: Each property must have a cleaning checklist before scheduling.'
          )}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  address: {
    marginVertical: 10,
  },
  address_text: {
    fontSize: 16,
  },
  checklistChecking: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3CD',
    padding: 12,
    borderRadius: 8,
    marginTop: 16,
    marginBottom: 16,
  },
  checklistText: {
    marginLeft: 8,
    color: '#856404',
  },
  checklistStatus: {
    marginTop: 0,
    marginBottom: 10,
  },
  checklistAvailable: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#d4edda',
    padding: 16,
    borderRadius: 8,
  },
  checklistMissing: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f8d7da',
    padding: 16,
    borderRadius: 8,
  },
  checklistInfo: {
    marginLeft: 12,
    flexShrink: 1,
  },
  checklistName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#155724',
  },
  checklistTasks: {
    fontSize: 14,
    color: '#155724',
    opacity: 0.8,
  },

  // New group pill styles
  groupBreakdown: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  groupPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#c3e6cb',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  groupPillLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#155724',
    marginRight: 6,
  },
  groupPillCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0b7a3e',
  },

  checklistWarning: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  checklistInstruction: {
    fontSize: 14,
    color: '#721c24',
    marginTop: 4,
  },
  createChecklistButton: {
    backgroundColor: '#dc3545',
    padding: 12,
    borderRadius: 6,
    marginTop: 12,
    alignItems: 'center',
  },
  createChecklistButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  note: {
    marginTop: 20,
    padding: 12,
    backgroundColor: '#E8F4FD',
    borderRadius: 8,
  },
  noteText: {
    color: COLORS.dark,
    fontSize: 14,
    fontStyle: 'italic',
  },
});




// import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
// import COLORS from '../../../constants/colors';
// import { 
//   View, 
//   StyleSheet, 
//   Text, 
//   TouchableOpacity, 
//   Alert, 
//   ActivityIndicator 
// } from 'react-native';
// import { AuthContext } from '../../../context/AuthContext';
// import * as Animatable from 'react-native-animatable';
// import FloatingLabelPickerSelect from '../../../components/shared/FloatingLabelPicker';
// import SingleApartmentItem from '../../../components/shared/SingleApartmentItem';
// import userService from '../../../services/connection/userService';
// import { calculateRoomCleaningTime } from '../../../utils/calculateRoomCleaningTime';
// import { calculateCleaningPrice } from '../../../utils/calculateCleaningPrice';
// import { MaterialCommunityIcons } from '@expo/vector-icons';
// import { useBookingContext } from '../../../context/BookingContext';
// import ROUTES from '../../../constants/routes';
// import { tSafe } from '../../../utils/tSafe'; // added import

// export default function PropertyDetails({ 
//   selectedProperty, 
//   formData, 
//   setFormData, 
//   validateForm,
//   onPropertyChange,
//   navigation,
//   onChecklistCreated
// }) {
//   const { currentUserId } = useContext(AuthContext);
//   const { setModalVisible, handleCreateSchedule } = useBookingContext();
  
  
//   const [ownerApartments, setOwnerApartments] = useState([]);
//   const [checkingChecklist, setCheckingChecklist] = useState(false);
//   const [checklistStatus, setChecklistStatus] = useState({
//     hasChecklist: false,
//     checklistId: null,
//     checklistName: null,
//     checklistTasks: []
//   });
// // Returns the flattened task list from all groups/rooms in a checklist doc.
// const extractChecklistTasks = (checklistDoc) => {
//   if (!checklistDoc || typeof checklistDoc !== 'object') return [];

//   const groups = checklistDoc.checklist || {};
//   const tasks = [];

//   Object.values(groups).forEach((group) => {
//     if (!group || typeof group !== 'object') return;
//     const details = group.details || {};
//     Object.values(details).forEach((room) => {
//       if (Array.isArray(room?.tasks)) {
//         tasks.push(...room.tasks);
//       }
//     });
//   });

//   return tasks;
// };

// // Returns per-group task counts.
// //   [{ group: 'group_a', label: 'Group A', count: 13 }, ...]
// const extractGroupTaskCounts = (checklistDoc) => {
//   if (!checklistDoc || typeof checklistDoc !== 'object') return [];

//   const groups = checklistDoc.checklist || {};

//   return Object.entries(groups).map(([groupKey, group]) => {
//     const details = group?.details || {};
//     let count = 0;

//     Object.values(details).forEach((room) => {
//       if (Array.isArray(room?.tasks)) {
//         count += room.tasks.length;
//       }
//     });

//     return {
//       group: groupKey,
//       label: groupKey
//         .replace(/_/g, ' ')
//         .replace(/\b\w/g, (c) => c.toUpperCase()),
//       count,
//     };
//   });
// };

// // Builds the one-line summary shown under the checklist name.
// // const formatTaskSummary = (groupCounts, allTasks) => {
// //   if (!Array.isArray(groupCounts) || groupCounts.length === 0) {
// //     return tSafe('no_tasks_configured', 'No tasks configured');
// //   }

// //   if (groupCounts.length === 1) {
// //     const count = groupCounts[0].count;
// //     return tSafe(
// //       'tasks_configured_count',
// //       '{{count}} task{{plural}} configured'
// //     )
// //       .replace('{{count}}', String(count))
// //       .replace('{{plural}}', count === 1 ? '' : 's');
// //   }

// //   const counts = groupCounts.map((g) => g.count);
// //   const min = Math.min(...counts);
// //   const max = Math.max(...counts);

// //   if (min === max) {
// //     return tSafe(
// //       'tasks_per_group_uniform',
// //       '{{count}} tasks per group · {{groups}} groups'
// //     )
// //       .replace('{{count}}', String(min))
// //       .replace('{{groups}}', String(groupCounts.length));
// //   }

// //   return tSafe(
// //     'tasks_per_group_range',
// //     '{{min}}–{{max}} tasks per group · {{groups}} groups'
// //   )
// //     .replace('{{min}}', String(min))
// //     .replace('{{max}}', String(max))
// //     .replace('{{groups}}', String(groupCounts.length));
// // };

// const formatTaskSummary = (groupCounts, allTasks) => {
//   if (!Array.isArray(groupCounts) || groupCounts.length === 0) {
//     return tSafe('no_tasks_configured', 'No tasks configured');
//   }

//   // Single-group checklists stay on the simple "N tasks configured" form.
//   if (groupCounts.length === 1) {
//     const count = groupCounts[0].count;
//     return tSafe(
//       'tasks_configured_count',
//       '{{count}} task{{plural}} configured'
//     )
//       .replace('{{count}}', String(count))
//       .replace('{{plural}}', count === 1 ? '' : 's');
//   }

//   const counts = groupCounts.map((g) => g.count);
//   const min = Math.min(...counts);
//   const max = Math.max(...counts);

//   // When every group has the same number, no need to say "per group".
//   if (min === max) {
//     return tSafe(
//       'tasks_per_group_uniform',
//       '{{count}} tasks per group · {{groups}} groups'
//     )
//       .replace('{{count}}', String(min))
//       .replace('{{groups}}', String(groupCounts.length));
//   }

//   // Counts differ — report the minimum so the host sees the floor.
//   // Swap `min` → `Math.round(max / 1)` for the ceiling,
//   // or `Math.round(counts.reduce((a,b)=>a+b,0) / counts.length)`
//   // for the average.
//   return tSafe(
//     'tasks_per_group_compact',
//     '{{count}} tasks per group · {{groups}} groups'
//   )
//     .replace('{{count}}', String(min))
//     .replace('{{groups}}', String(groupCounts.length));
// };



//   // Use refs to prevent infinite loops
//   const initialLoadRef = useRef(true);
//   const prevAptIdRef = useRef(null);

//   // Single validation effect - simplified
//   useEffect(() => {
//     // Skip initial mount
//     if (initialLoadRef.current) {
//       initialLoadRef.current = false;
//       return;
//     }

//     const isFormValid = formData?.aptId && 
//                       (formData?.checklistId || formData?.checklists?.length > 0);
    
//     console.log("[PropertyDetails] Validation check:", {
//       aptId: formData?.aptId,
//       checklistId: formData?.checklistId,
//       checklistsLength: formData?.checklists?.length,
//       isValid: isFormValid
//     });
    
//     if (validateForm) {
//       validateForm(isFormValid);
//     }
//   }, [formData?.aptId, formData?.checklistId, formData?.checklists]); // Remove validateForm from dependencies

//   // Memoize validateForm callback to prevent unnecessary re-renders
//   const memoizedValidateForm = useCallback(() => {
//     if (!validateForm) return;
    
//     const isFormValid = formData?.aptId && 
//                       (formData?.checklistId || formData?.checklists?.length > 0);
//     validateForm(isFormValid);
//   }, [formData?.aptId, formData?.checklistId, formData?.checklists, validateForm]);

  

//   // Fetch apartments on mount only
//   useEffect(() => {
//     fetchApartments();
//   }, []); // Empty array - runs once on mount

//   // Check for checklist when apartment changes - with debouncing logic
//   useEffect(() => {
//     if (!formData?.aptId || formData.aptId === prevAptIdRef.current) {
//       return;
//     }
    
//     console.log("[PropertyDetails] Apartment changed, checking checklist for:", formData.aptId);
//     prevAptIdRef.current = formData.aptId;
    
//     const timer = setTimeout(() => {
//       checkApartmentChecklist(formData.aptId);
//     }, 100);
    
//     return () => clearTimeout(timer);
//   }, [formData?.aptId]); // Only depend on aptId

//   // Memoize fetchApartments function
//   const fetchApartments = useCallback(async () => {
//     try {
//       const response = await userService.getApartment(currentUserId);
//       const apartments = response.data;
//       setOwnerApartments(apartments);
//       console.log("My properties select", apartments);
//     } catch (error) {
//       console.error('Error fetching apartments:', error);
//     }
//   }, [currentUserId]);


//   // const checkApartmentChecklist = useCallback(async (apartmentId) => {
//   //   if (!apartmentId) return;
  
//   //   setCheckingChecklist(true);
  
//   //   try {
//   //     const apartmentResponse = await userService.getApartmentById(apartmentId);
//   //     const apartment = apartmentResponse.data;
  
//   //     console.log("[PropertyDetails] Apartment data:", {
//   //       id: apartment._id,
//   //       checklists: apartment.checklists,
//   //       default_checklist: apartment.default_checklist
//   //     });
  
//   //     // The property can have multiple checklists.
//   //     // PropertyDetails should ONLY attach the available checklist IDs.
//   //     // The user will select the actual checklist later in CleaningTask.js.
//   //     const formDataUpdates = {
//   //       checklists: apartment.checklists || [],
//   //       default_checklist: apartment.default_checklist || null,
  
//   //       // IMPORTANT:
//   //       // Do NOT automatically select the first/default checklist here.
//   //       // CleaningTask.js will set these when the user selects a checklist.
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: []
//   //     };
  
//   //     // Update checklist status for the property.
//   //     // This only tells us whether the property has checklists.
//   //     // It does NOT select one.
//   //     setChecklistStatus({
//   //       hasChecklist: (apartment.checklists || []).length > 0,
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: []
//   //     });
  
//   //     // Update booking form with the property's checklist array.
//   //     setFormData(prev => ({
//   //       ...prev,
//   //       ...formDataUpdates
//   //     }));
  
//   //     console.log("[PropertyDetails] Checklist data attached to form:", {
//   //       checklists: formDataUpdates.checklists,
//   //       default_checklist: formDataUpdates.default_checklist,
//   //       checklistId: formDataUpdates.checklistId
//   //     });
  
//   //   } catch (error) {
//   //     console.error(
//   //       "[PropertyDetails] Error checking checklist:",
//   //       error
//   //     );
  
//   //     setChecklistStatus({
//   //       hasChecklist: false,
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: []
//   //     });
  
//   //     // Clear checklist information if the apartment lookup fails.
//   //     setFormData(prev => ({
//   //       ...prev,
//   //       checklists: [],
//   //       default_checklist: null,
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: []
//   //     }));
  
//   //   } finally {
//   //     setCheckingChecklist(false);
//   //   }
//   // }, []);

//   // const checkApartmentChecklist = useCallback(async (apartmentId) => {
//   //   if (!apartmentId) return;
  
//   //   setCheckingChecklist(true);
  
//   //   try {
//   //     const apartmentResponse = await userService.getApartmentById(apartmentId);
//   //     const apartment = apartmentResponse.data;
  
//   //     const checklists = Array.isArray(apartment.checklists)
//   //       ? apartment.checklists
//   //       : [];
  
//   //     console.log('[PropertyDetails] Apartment checklist IDs:', checklists);
  
//   //     if (checklists.length === 0) {
//   //       setChecklistStatus({
//   //         hasChecklist: false,
//   //         checklistId: null,
//   //         checklistName: null,
//   //         checklistTasks: [],
//   //       });
  
//   //       setFormData(prev => ({
//   //         ...prev,
//   //         checklists: [],
//   //         checklistId: null,
//   //         checklistName: null,
//   //         checklistTasks: [],
//   //       }));
  
//   //       return;
//   //     }
  
//   //     // Apartment may reference one or more checklist docs.
//   //     // Fetch them all; tolerate individual failures.
//   //     const responses = await Promise.all(
//   //       checklists.map((id) =>
//   //         userService
//   //           .getChecklistById(id)
//   //           .catch((err) => {
//   //             console.warn(
//   //               '[PropertyDetails] Failed to fetch checklist',
//   //               id,
//   //               err?.response?.data || err?.message
//   //             );
//   //             return null;
//   //           })
//   //       )
//   //     );
  
//   //     // Each response may be:
//   //     //   { data: { ...checklistDoc } }   ← axios response
//   //     //   { data: { data: { ...doc } } }  ← double-wrapped backend
//   //     //   { ...doc }                      ← already unwrapped
//   //     const checklistDocs = responses
//   //       .map(
//   //         (r) =>
//   //           r?.data?.data ||
//   //           r?.data ||
//   //           r ||
//   //           null
//   //       )
//   //       .filter(Boolean);
  
//   //     console.log(
//   //       '[PropertyDetails] Checklist docs loaded:',
//   //       checklistDocs.map((d) => ({
//   //         _id: d._id,
//   //         checklistName: d.checklistName,
//   //         groups: Object.keys(d.checklist || {}),
//   //       }))
//   //     );
  
//   //     // Aggregate tasks across all checklists so the count is meaningful
//   //     const allTasks = checklistDocs.flatMap(extractChecklistTasks);
  
//   //     // Display name: single checklist → its name.
//   //     // Multiple → generic label (can't show a single name for many).
//   //     const checklistName =
//   //       checklistDocs.length === 1
//   //         ? checklistDocs[0].checklistName || null
//   //         : checklistDocs.length > 1
//   //           ? `${checklistDocs.length} checklists`
//   //           : null;
  
//   //     setChecklistStatus({
//   //       hasChecklist: checklistDocs.length > 0,
//   //       checklistId: checklists[0],
//   //       checklistName,
//   //       checklistTasks: allTasks,
//   //     });
  
//   //     setFormData(prev => ({
//   //       ...prev,
//   //       checklists,
//   //       checklistId: checklists[0],
//   //       checklistName,
//   //       checklistTasks: allTasks,
//   //     }));
  
//   //     console.log('[PropertyDetails] Task summary:', {
//   //       checklistCount: checklistDocs.length,
//   //       totalTasks: allTasks.length,
//   //       checklistName,
//   //     });
//   //   } catch (error) {
//   //     console.error('[PropertyDetails] Error checking checklist:', error);
  
//   //     setChecklistStatus({
//   //       hasChecklist: false,
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: [],
//   //     });
  
//   //     setFormData(prev => ({
//   //       ...prev,
//   //       checklists: [],
//   //       checklistId: null,
//   //       checklistName: null,
//   //       checklistTasks: [],
//   //     }));
//   //   } finally {
//   //     setCheckingChecklist(false);
//   //   }
//   // }, []);

//   const checkApartmentChecklist = useCallback(async (apartmentId) => {
//     if (!apartmentId) return;
  
//     setCheckingChecklist(true);
  
//     try {
//       const apartmentResponse = await userService.getApartmentById(apartmentId);
//       const apartment = apartmentResponse.data;
  
//       const checklists = Array.isArray(apartment.checklists)
//         ? apartment.checklists
//         : [];
  
//       if (checklists.length === 0) {
//         setChecklistStatus({
//           hasChecklist: false,
//           checklistId: null,
//           checklistName: null,
//           checklistTasks: [],
//           groupTaskCounts: [],
//         });
  
//         setFormData(prev => ({
//           ...prev,
//           checklists: [],
//           checklistId: null,
//           checklistName: null,
//           checklistTasks: [],
//           groupTaskCounts: [],
//         }));
  
//         return;
//       }
  
//       // Fetch all checklist docs; tolerate individual failures.
//       const responses = await Promise.all(
//         checklists.map((id) =>
//           userService
//             .getChecklistById(id)
//             .catch((err) => {
//               console.warn(
//                 '[PropertyDetails] Failed to fetch checklist',
//                 id,
//                 err?.response?.data || err?.message
//               );
//               return null;
//             })
//         )
//       );
  
//       // Normalize the response wrapping across possible shapes.
//       const checklistDocs = responses
//         .map(
//           (r) =>
//             r?.data?.data ||
//             r?.data ||
//             r ||
//             null
//         )
//         .filter(Boolean);
  
//       // Aggregate tasks + per-group counts across all checklists.
//       const allTasks = checklistDocs.flatMap(extractChecklistTasks);
//       const groupTaskCounts = checklistDocs.flatMap(extractGroupTaskCounts);
  
//       const checklistName =
//         checklistDocs.length === 1
//           ? checklistDocs[0].checklistName || null
//           : checklistDocs.length > 1
//             ? `${checklistDocs.length} checklists`
//             : null;
  
//       console.log('[PropertyDetails] Task summary:', {
//         checklistCount: checklistDocs.length,
//         totalTasks: allTasks.length,
//         groupTaskCounts,
//       });
  
//       setChecklistStatus({
//         hasChecklist: checklistDocs.length > 0,
//         checklistId: checklists[0],
//         checklistName,
//         checklistTasks: allTasks,
//         groupTaskCounts,
//       });
  
//       setFormData(prev => ({
//         ...prev,
//         checklists,
//         checklistId: checklists[0],
//         checklistName,
//         checklistTasks: allTasks,
//         groupTaskCounts,
//       }));
//     } catch (error) {
//       console.error('[PropertyDetails] Error checking checklist:', error);
  
//       setChecklistStatus({
//         hasChecklist: false,
//         checklistId: null,
//         checklistName: null,
//         checklistTasks: [],
//         groupTaskCounts: [],
//       });
  
//       setFormData(prev => ({
//         ...prev,
//         checklists: [],
//         checklistId: null,
//         checklistName: null,
//         checklistTasks: [],
//         groupTaskCounts: [],
//       }));
//     } finally {
//       setCheckingChecklist(false);
//     }
//   }, []);


//   const handleApartmentChange = useCallback((apartment) => {
//     if (!apartment) return;
  
//     const cleaningFee = calculateCleaningPrice(apartment.roomDetails);
//     const cleaningTime = calculateRoomCleaningTime(apartment.roomDetails);
  
//     const checklists = apartment.checklists || [];
  
//     const selectedChecklistId =
//       apartment.default_checklist ||
//       checklists[0] ||
//       null;
  
//     const updatedFormData = {
//       address: apartment.address,
//       aptId: apartment._id,
//       apartment_name: apartment.apt_name,
//       apartment_latitude: apartment.latitude,
//       apartment_longitude: apartment.longitude,
  
//       selected_apt_room_type_and_size: apartment.roomDetails,
  
//       regular_cleaning_fee: cleaningFee,
//       regular_cleaning_time: cleaningTime,
  
//       total_cleaning_fee: cleaningFee,
//       total_cleaning_time: cleaningTime,
  
//       expected_cleaners: 1,
//       group_task: false,
  
//       // ALL checklists attached to property
//       checklists,
  
//       // Property default checklist
//       default_checklist:
//         apartment.default_checklist || null,
  
//       // Selected checklist for this booking
//       checklistId: selectedChecklistId,
  
//       // These will be populated after checklist details are resolved
//       checklistName: null,
//       checklistTasks: []
//     };
  
//     console.log(
//       '[PropertyDetails] Selected property form data:',
//     );
  
//     setFormData(updatedFormData);
  
//     if (onPropertyChange) {
//       onPropertyChange(updatedFormData);
//     }
//   }, [setFormData, onPropertyChange]);

//   const handleCreateChecklist = useCallback(() => {
//     if (!formData.aptId) {
//       Alert.alert(
//         tSafe('error_title', 'Error'), 
//         tSafe('select_apartment_first', 'Please select an apartment first')
//       );
//       return;
//     }
    
//     console.log("[PropertyDetails] Creating checklist for apartment:", formData.aptId);
    
//     navigation.navigate(ROUTES.host_create_checklist, {
//       propertyId: formData.aptId,
//       apartmentName: formData.apartment_name,
//       source: 'schedule',
//       onChecklistCreated: handleChecklistCreated
//     });
//     handleCreateSchedule(false);
//   }, [formData.aptId, formData.apartment_name, navigation]);

//   const handleChecklistCreated = useCallback((checklistData) => {
//     console.log("[PropertyDetails] Checklist created callback received:", checklistData);
    
//     if (onChecklistCreated) {
//       onChecklistCreated(checklistData);
//     }
    
//     // Re-check checklist after creation
//     if (formData.aptId) {
//       console.log("[PropertyDetails] Re-checking checklist for apartment:", formData.aptId);
//       checkApartmentChecklist(formData.aptId);
//     }
//   }, [formData.aptId, checkApartmentChecklist, onChecklistCreated]);

//   const selectedApartment = ownerApartments.find((apt) => apt._id === formData?.aptId) || null;

//   return (
//     <View>
//       <Text style={{ fontSize: 24, fontWeight: 'bold' }}>
//         {tSafe('choose_property', 'Choose Your Property')}
//       </Text>
//       <Text style={{ fontSize: 14, marginBottom: 20, color: COLORS.gray }}>
//         {tSafe('select_apartment_desc', 'Select the Apartment You Want to Schedule for Cleaning')}
//       </Text>

//       <FloatingLabelPickerSelect
//         label={tSafe('select_apartment_1', 'Select Property')}
//         value={formData?.aptId}
//         onValueChange={(value) => {
//           console.log("[PropertyDetails] Property selected:", value);
//           const selected = ownerApartments.find((apt) => apt._id === value);
//           if (selected) {
//             handleApartmentChange(selected);
//           }
//         }}
//         items={ownerApartments.map((apt) => ({
//           label: apt.apt_name,
//           value: apt._id,
//         }))}
//       />

//       {checkingChecklist && (
//         <View style={styles.checklistChecking}>
//           <ActivityIndicator size="small" color={COLORS.primary} />
//           <Text style={styles.checklistText}>
//             {tSafe('checking_checklist', 'Checking for checklist...')}
//           </Text>
//         </View>
//       )}

//       {selectedApartment && (
//         <Animatable.View animation="slideInRight" duration={550}>
//           <SingleApartmentItem apartment={selectedApartment} />
//         </Animatable.View>
//       )}

//       {formData?.aptId && !checkingChecklist && (
//         <View style={styles.checklistStatus}>
//           {checklistStatus.hasChecklist ? (
//             <View style={styles.checklistAvailable}>
//               <MaterialCommunityIcons 
//                 name="checkbox-marked-circle-outline" 
//                 size={24} 
//                 color="#4CAF50" 
//               />
//               <View style={styles.checklistInfo}>
//                 <Text style={styles.checklistName}>
//                   {tSafe('checklist_prefix', 'Checklist:')} {checklistStatus.checklistName}
//                 </Text>
//                 <Text style={styles.checklistTasks}>
//                   {checklistStatus.checklistTasks?.length || 0}{' '}
//                   {tSafe('tasks_configured', 'tasks configured')}
//                 </Text>
//               </View>
//             </View>
//           ) : (
//             <>
//               <View style={styles.checklistMissing}>
//                 <MaterialCommunityIcons 
//                   name="alert-circle-outline" 
//                   size={24} 
//                   color="#FF6B6B" 
//                 />
//                 <View style={styles.checklistInfo}>
//                   <Text style={styles.checklistWarning}>
//                     {tSafe('no_checklist_found', 'No checklist found for this property')}
//                   </Text>
//                   <Text style={styles.checklistInstruction}>
//                     {tSafe('create_checklist_instruction', 'You need to create a checklist before scheduling cleaning')}
//                   </Text>
//                 </View>
//               </View>
//               <TouchableOpacity
//                 style={styles.createChecklistButton}
//                 onPress={handleCreateChecklist}
//               >
//                 <Text style={styles.createChecklistButtonText}>
//                   {tSafe('create_checklist', 'Create Checklist')}
//                 </Text>
//               </TouchableOpacity>
//             </>
//           )}
//         </View>
//       )}

//       <View style={styles.note}>
//         <Text style={styles.noteText}>
//           {tSafe('property_note', 'Note: Each property must have a cleaning checklist before scheduling.')}
//         </Text>
//       </View>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   address: {
//     marginVertical: 10,
//   },
//   address_text: {
//     fontSize: 16,
//   },
//   checklistChecking: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#FFF3CD',
//     padding: 12,
//     borderRadius: 8,
//     marginTop: 16,
//     marginBottom: 16,
//   },
//   checklistText: {
//     marginLeft: 8,
//     color: '#856404',
//   },
//   checklistStatus: {
//     marginTop: 0,
//     marginBottom: 10,
//   },
//   checklistAvailable: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#d4edda',
//     padding: 16,
//     borderRadius: 8,
//   },
//   checklistMissing: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     backgroundColor: '#f8d7da',
//     padding: 16,
//     borderRadius: 8,
//   },
//   checklistInfo: {
//     marginLeft: 12,
//     flexShrink: 1,
//   },
//   checklistName: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: '#155724',
//   },
//   checklistTasks: {
//     fontSize: 14,
//     color: '#155724',
//     opacity: 0.8,
//   },
//   checklistWarning: {
//     fontSize: 16,
//     fontWeight: '600',
//     color: '#000000',
//   },
//   checklistInstruction: {
//     fontSize: 14,
//     color: '#721c24',
//     marginTop: 4,
//   },
//   createChecklistButton: {
//     backgroundColor: '#dc3545',
//     padding: 12,
//     borderRadius: 6,
//     marginTop: 12,
//     alignItems: 'center',
//   },
//   createChecklistButtonText: {
//     color: '#fff',
//     fontWeight: '600',
//   },
//   note: {
//     marginTop: 20,
//     padding: 12,
//     backgroundColor: '#E8F4FD',
//     borderRadius: 8,
//   },
//   noteText: {
//     color: COLORS.dark,
//     fontSize: 14,
//     fontStyle: 'italic',
//   },
// });