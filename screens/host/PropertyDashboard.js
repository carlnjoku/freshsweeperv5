// import React, { useState, useEffect, useLayoutEffect, useContext, useCallback, useRef } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   ScrollView,
//   RefreshControl,
//   TouchableOpacity,
//   Image,
//   Alert,
//   FlatList,
//   ActivityIndicator,
//   Switch,
// } from 'react-native';
// import { LinearGradient } from 'expo-linear-gradient';
// import { IconButton, Avatar, Divider, Chip } from 'react-native-paper';
// import { MaterialCommunityIcons, AntDesign, MaterialIcons } from '@expo/vector-icons';
// import { useNavigation, useFocusEffect } from '@react-navigation/native';
// import * as Animatable from 'react-native-animatable';
// import moment from 'moment';

// import COLORS from '../../constants/colors';
// import ROUTES from '../../constants/routes';
// import CircleIcon from '../../components/shared/CircleIcon';
// import AddICalModal from '../../components/host/AddICalModal';
// import CleanerManagementModal from '../../components/cleaner/CleanerManagementModal';

// import userService from '../../services/connection/userService';
// import { AuthContext } from '../../context/AuthContext';
// import { tSafe } from '../../utils/tSafe';

// import { minutesToDuration } from '../../utils/minuteToDuration';
// const FreshSweeperLogo = require('../../assets/notification_icon.png');

// export default function PropertyDashboard({ route }) {
//   const { property: passedProperty, propertyId: paramPropertyId } = route.params || {};
//   const { currentUserId } = useContext(AuthContext);
//   const navigation = useNavigation();

//   const [property, setProperty] = useState(passedProperty || null);
//   const [loadingProperty, setLoadingProperty] = useState(!passedProperty && !!paramPropertyId);
//   const [refreshing, setRefreshing] = useState(false);
//   const [linkedCleaners, setLinkedCleaners] = useState([]);
//   const [checklists, setChecklists] = useState([]);
//   const [syncedCalendars, setSyncedCalendars] = useState([]);
//   const [modalVisible, setModalVisible] = useState(false);
//   const [selectedCalendar, setSelectedCalendar] = useState(null);
//   const [selectedPlatform, setSelectedPlatform] = useState(null);
//   const [loadingCleaners, setLoadingCleaners] = useState(false);
//   const [loadingChecklists, setLoadingChecklists] = useState(false);
//   const [loadingInvites, setLoadingInvites] = useState(false);

//   // State for cleaner management modal
//   const [cleanerModalVisible, setCleanerModalVisible] = useState(false);
//   const [platformCleaners, setPlatformCleaners] = useState([]);
//   const [preferredCleaners, setPreferredCleaners] = useState([]);
//   const [invitedCleaners, setInvitedCleaners] = useState([]);

//   // State for pending invites (from cleaner_invites_collection)
//   const [pendingInvites, setPendingInvites] = useState([]);

//   const alertShownRef = useRef(false);

//   // Fetch property if only ID was provided (e.g., from notification)
//   useEffect(() => {
//     const fetchProperty = async () => {
//       if (passedProperty) {
//         setProperty(passedProperty);
//         setLoadingProperty(false);
//         return;
//       }
//       if (paramPropertyId) {
//         try {
//           const res = await userService.getApartmentById(paramPropertyId);
//           setProperty(res.data);
//         } catch (error) {
//           console.error('Error fetching property:', error);
//           Alert.alert('Error', 'Could not load property details');
//         } finally {
//           setLoadingProperty(false);
//         }
//       }
//     };
//     fetchProperty();
//   }, [passedProperty, paramPropertyId]);

//   // Room details (computed from property state)
//   const bedroomCount = property?.roomDetails?.find(r => r.type === "Bedroom")?.number || 0;
//   const bathroomCount = property?.roomDetails?.find(r => r.type === "Bathroom")?.number || 0;
//   const kitchen = property?.roomDetails?.find(r => r.type === "Kitchen")?.number || 0;
//   const livingroomCount = property?.roomDetails?.find(r => r.type === "Livingroom")?.number || 0;
//   const bedroomSize = property?.roomDetails?.find(r => r.type === "Bedroom")?.size || 0;
//   const bathroomSize = property?.roomDetails?.find(r => r.type === "Bathroom")?.size || 0;
//   const kitchenSize = property?.roomDetails?.find(r => r.type === "Kitchen")?.size || 0;
//   const livingroomSize = property?.roomDetails?.find(r => r.type === "Livingroom")?.size || 0;

//   // Fetch pending invites for this property
//   const fetchPendingInvites = async () => {
//     if (!property?._id) return;
//     setLoadingInvites(true);
//     try {
//       const response = await userService.getPropertyInvites(property._id);
//       if (response.data?.data?.invites) {
//         const invites = response.data.data.invites;
//         const pending = invites.filter(invite => invite.status === 'pending');
//         setPendingInvites(pending);
//       } else {
//         setPendingInvites([]);
//       }
//     } catch (error) {
//       console.error('Error fetching pending invites:', error);
//       setPendingInvites([]);
//     } finally {
//       setLoadingInvites(false);
//     }
//   };

//   // Fetch linked cleaners from property.preferredCleaners
//   const fetchLinkedCleaners = async () => {
//     if (!property?.preferredCleaners?.length) {
//       setLinkedCleaners([]);
//       return;
//     }
//     setLoadingCleaners(true);
//     try {
//       const cleanerIds = property.preferredCleaners.map(pc => pc.id);
//       const users = await Promise.all(
//         cleanerIds.map(id => userService.getUser(id).catch(() => null))
//       );
//       const validCleaners = users
//         .map(res => res?.data)
//         .filter(c => c && c._id);
//       setLinkedCleaners(validCleaners);
//     } catch (error) {
//       console.error('Error fetching linked cleaners:', error);
//     } finally {
//       setLoadingCleaners(false);
//     }
//   };

//   // Fetch checklists
//   const fetchChecklists = async () => {
//     if (!property?.checklists?.length) {
//       setChecklists([]);
//       return;
//     }
//     setLoadingChecklists(true);
//     try {
//       const response = await userService.getCustomChecklistsByProperty(property.checklists);
//       setChecklists(response.data.data || []);
//     } catch (error) {
//       console.error('Error fetching checklists:', error);
//     } finally {
//       setLoadingChecklists(false);
//     }
//   };

//   // Fetch synced calendars
//   const fetchSyncedCalendars = async () => {
//     if (!property?._id) return;
//     try {
//       const response = await userService.getSyncedCalsByApartmentIds(property._id);
//       if (!response.data || response.data.length === 0) {
//         setSyncedCalendars([]);
//         return;
//       }
//       const calId = response.data[0]._id;
//       const calendars = response.data[0].calendars
//         ? response.data[0].calendars.map(calendar => ({
//             ...calendar,
//             propertyId: property._id,
//             calId,
//           }))
//         : [];
//       setSyncedCalendars(calendars);
//     } catch (error) {
//       console.error('Error fetching synced calendars:', error);
//       setSyncedCalendars([]);
//     }
//   };

//   // Fetch platform cleaners near the property
//   const fetchPlatformCleanersNearby = async () => {
//     if (!property?.latitude || !property?.longitude) return;
//     try {
//       const response = await userService.getPlatformCleaners({
//         latitude: property.latitude,
//         longitude: property.longitude,
//         radius: 100,
//       });
//       setPlatformCleaners(response.data || []);
//     } catch (error) {
//       console.error('Error fetching platform cleaners:', error);
//     }
//   };

//   // Initialize local cleaner state from property
//   const initCleanerState = () => {
//     setPreferredCleaners(property?.preferredCleaners || []);
//     setInvitedCleaners(property?.invitedCleaners || []);
//   };

//   // Save changes to property cleaners
//   const saveCleanersToProperty = async () => {
//     try {
//       await userService.updatePropertyCleaners(property._id, {
//         preferredCleaners,
//         invitedCleaners,
//       });
//       await fetchLinkedCleaners();
//       Alert.alert(tSafe('success_title', 'Success'), tSafe('cleaners_updated', 'Cleaners updated successfully'));
//     } catch (error) {
//       console.error('Error updating property cleaners:', error);
//       Alert.alert(tSafe('error_title', 'Error'), tSafe('failed_update_cleaners', 'Failed to update cleaners'));
//     }
//   };

//   const fetchAll = async () => {
//     if (!property?._id) return;
//     await Promise.all([
//       fetchLinkedCleaners(),
//       fetchPendingInvites(),
//       fetchChecklists(),
//       fetchSyncedCalendars(),
//       fetchPlatformCleanersNearby(),
//     ]);
//   };

//   const onRefresh = async () => {
//     setRefreshing(true);
//     if (property?._id) {
//       await fetchAll();
//       initCleanerState();
//     } else if (paramPropertyId) {
//       // Try to reload property
//       try {
//         const res = await userService.getApartmentById(paramPropertyId);
//         setProperty(res.data);
//       } catch (error) {
//         console.error('Error refreshing property:', error);
//       }
//     }
//     setRefreshing(false);
//   };

//   useEffect(() => {
//     if (property?._id) {
//       fetchAll();
//       initCleanerState();
//     }
//   }, [property]);

//   // ─── Handle route params on focus ──────────────────────────────
//   useFocusEffect(
//     useCallback(() => {
//       const { refresh, message, status } = route.params || {};

//       // If refresh flag is present, reload data and optionally show an alert
//       if (refresh) {
//         fetchAll();
//         // Clear the refresh param to avoid repeated reloads
//         navigation.setParams({ refresh: undefined });

//         // If a success message is provided, show it once
//         if (status === 'success' && message && !alertShownRef.current) {
//           alertShownRef.current = true;
//           Alert.alert(
//             tSafe('success_title', 'Success'),
//             message,
//             [
//               {
//                 text: tSafe('ok', 'OK'),
//                 onPress: () => {
//                   // Clear the message params so it doesn't show again
//                   navigation.setParams({ message: undefined, status: undefined });
//                   alertShownRef.current = false;
//                 },
//               },
//             ]
//           );
//         }
//         return;
//       }

//       // If there are stale params, clean them up
//       if (route.params?.propertyId !== undefined) {
//         navigation.setParams({ propertyId: undefined });
//       }
//       if (route.params?.timestamp !== undefined) {
//         navigation.setParams({ timestamp: undefined });
//       }
//     }, [route.params, navigation])
//   );

//   useLayoutEffect(() => {
//     navigation.setOptions({
//       headerRight: () => null,
//     });
//   }, [navigation]);

//   // Handlers
//   const handleEditProperty = () => {
//     navigation.navigate(ROUTES.host_edit_apt, { propertyId: property._id });
//   };

//   const handleAddCleaner = () => {
//     navigation.navigate(ROUTES.host_invite_cleaners, { 
//       property,
//       hostId: currentUserId,
//     });
//   };

//   const handleAddChecklist = () => {
//     navigation.navigate(ROUTES.host_create_checklist, {
//       source: 'PropertyDetails',
//       propertyId: property._id,
//       apartmentName: property.apt_name,
//     });
//   };

//   const handleLinkCalendar = () => {
//     navigation.navigate(ROUTES.host_link_icalendar, { 
//       property,
//       hostId: currentUserId,
//       linkedCleaners: linkedCleaners
//     });
//   };

//   const handleAddCalendar = () => {
//     setSelectedCalendar(null);
//     setSelectedPlatform(null);
//     setModalVisible(true);
//   };

//   const handleEditCalendar = (calendar) => {
//     setSelectedCalendar(calendar);
//     setSelectedPlatform(calendar.platform);
//     setModalVisible(true);
//   };

//   const handleSaveSync = async (data) => {
//     try {
//       if (selectedCalendar) {
//         await userService.updateCalendar(data);
//       } else {
//         await userService.createSyncCalendar({
//           aptId: data.aptId,
//           calendar: data.calendar,
//           selectedChecklist: data.selectedChecklist,
//         });
//       }
//       await fetchSyncedCalendars();
//       Alert.alert(tSafe('success_title', 'Success'), tSafe('calendar_sync_saved', 'Calendar sync saved successfully'));
//     } catch (error) {
//       console.error('Error saving calendar sync:', error);
//       Alert.alert(tSafe('error_title', 'Error'), tSafe('failed_save_calendar', 'Failed to save calendar sync'));
//     }
//   };

//   const toggleSync = async (calendar) => {
//     try {
//       await userService.updateSyncCalendar(calendar._id, { enabled: !calendar.enabled });
//       await fetchSyncedCalendars();
//     } catch (error) {
//       console.error('Error toggling sync:', error);
//       Alert.alert(tSafe('error_title', 'Error'), tSafe('failed_update_sync', 'Failed to update sync status'));
//     }
//   };

//   const getPlatformName = (platformId) => {
//     const map = {
//       airbnb: tSafe('airbnb', 'Airbnb'),
//       booking: tSafe('booking_com', 'Booking.com'),
//       vrbo: tSafe('vrbo', 'Vrbo'),
//       ical: tSafe('other_calendar', 'Other Calendar'),
//     };
//     return map[platformId] || platformId;
//   };

//   // Renderers
//   const renderCleaner = ({ item }) => (
//     <View style={styles.cleanerItem}>
//       <Avatar.Image
//         size={40}
//         source={{ uri: item.avatar || 'https://via.placeholder.com/40' }}
//       />
//       <View style={styles.cleanerInfo}>
//         <Text style={styles.cleanerName}>{item.firstname} {item.lastname}</Text>
//         <Text style={styles.cleanerContact}>{item.email}</Text>
//       </View>
//       <TouchableOpacity
//         style={styles.unlinkButton}
//         onPress={() => {
//           Alert.alert(
//             tSafe('unlink_cleaner_title', 'Unlink Cleaner'),
//             tSafe('unlink_cleaner_confirm', 'Remove {name} from this property?', { name: item.firstname }),
//             [
//               { text: tSafe('cancel', 'Cancel'), style: 'cancel' },
//               {
//                 text: tSafe('unlink', 'Unlink'),
//                 style: 'destructive',
//                 onPress: async () => {
//                   try {
//                     await userService.unlinkCleaner({ propertyId: property._id, cleanerId: item._id });
//                     await fetchLinkedCleaners();
//                     setPreferredCleaners(prev => prev.filter(pc => pc.id !== item._id));
//                   } catch (err) {
//                     Alert.alert(tSafe('error_title', 'Error'), tSafe('failed_unlink', 'Failed to unlink cleaner'));
//                   }
//                 },
//               },
//             ]
//           );
//         }}
//       >
//         <MaterialIcons name="link-off" size={20} color={COLORS.error} />
//       </TouchableOpacity>
//     </View>
//   );

//   const renderChecklist = ({ item }) => (
//     <TouchableOpacity
//       style={styles.checklistItem}
//       onPress={() => navigation.navigate(ROUTES.host_edit_checklist, {
//         checklistId: item._id,
//       })}
//     >
//       <View style={styles.checklistHeader}>
//         <MaterialCommunityIcons name="clipboard-list-outline" size={24} color={COLORS.primary} />
//         <Text style={styles.checklistName} numberOfLines={1}>
//           {item.checklistName || tSafe('cleaning_checklist', 'Cleaning Checklist')}
//         </Text>
//       </View>
//       <View style={styles.checklistMeta}>
//         <Text style={styles.checklistMetaText}>⏱️ {minutesToDuration(item.totalTime)}</Text>
//         <Text style={styles.checklistMetaText}>💰 ${item.totalFee?.toFixed(2)}</Text>
//       </View>
//       <MaterialIcons name="chevron-right" size={20} color={COLORS.gray} style={styles.checklistArrow} />
//     </TouchableOpacity>
//   );

//   const renderCalendar = ({ item }) => {
//     const platformName = getPlatformName(item.platform);
//     return (
//       <View style={styles.calendarItem}>
//         <View style={styles.calendarInfo}>
//           <Text style={styles.calendarName}>{platformName}</Text>
//           <Text style={styles.calendarUrl} numberOfLines={1}>
//             {item.ical_url || item.calendar_url || tSafe('no_url_provided', 'No URL provided')}
//           </Text>
//           {item.last_synced && (
//             <Text style={styles.calendarDate}>
//               {tSafe('last_synced', 'Last synced:')} {new Date(item.last_synced).toLocaleDateString()}
//             </Text>
//           )}
//         </View>
//         <Switch
//           value={item.enabled !== false}
//           onValueChange={() => toggleSync(item)}
//           trackColor={{ false: COLORS.light_gray_1, true: COLORS.primary }}
//           thumbColor={COLORS.white}
//         />
//         <TouchableOpacity onPress={() => handleEditCalendar(item)} style={styles.editCalendarButton}>
//           <MaterialIcons name="edit" size={20} color={COLORS.gray} />
//         </TouchableOpacity>
//       </View>
//     );
//   };

//   if (loadingProperty) {
//     return (
//       <View style={styles.centered}>
//         <ActivityIndicator size="large" color={COLORS.primary} />
//         <Text style={styles.loadingText}>Loading property...</Text>
//       </View>
//     );
//   }

//   if (!property) {
//     return (
//       <View style={styles.centered}>
//         <Text style={styles.errorText}>Property not found</Text>
//         <TouchableOpacity onPress={() => navigation.goBack()}>
//           <Text style={styles.errorButton}>Go Back</Text>
//         </TouchableOpacity>
//       </View>
//     );
//   }

//   return (
//     <>
//       <ScrollView
//         style={styles.container}
//         contentContainerStyle={styles.contentContainer}
//         refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
//       >
//         {/* Property Card */}
//         <Animatable.View animation="fadeInUp" duration={500} style={styles.card}>
//           <View style={styles.cardHeader}>
//             <Text style={styles.cardTitle}>{tSafe('property_details', 'Property Details')}</Text>
//             <TouchableOpacity onPress={handleEditProperty} style={styles.cardButton}>
//               <MaterialIcons name="edit" size={20} color={COLORS.primary} />
//             </TouchableOpacity>
//           </View>
//           <Divider style={styles.divider} />
//           <View style={styles.propertyContent}>
//             <Text style={styles.propertyName}>{property.apt_name}</Text>
//             <View style={styles.addressRow}>
//               <MaterialCommunityIcons name="map-marker-outline" size={16} color={COLORS.gray} />
//               <Text style={styles.propertyAddress}>{property.address}</Text>
//             </View>
//             <View style={styles.roomStats}>
//               <CircleIcon
//                 iconName="bed-empty"
//                 buttonSize={26}
//                 radiusSise={13}
//                 iconSize={16}
//                 title={bedroomCount}
//                 roomSize={bedroomSize}
//                 type={tSafe('bedrooms', 'Bedrooms')}
//               />
//               <CircleIcon
//                 iconName="shower-head"
//                 buttonSize={26}
//                 radiusSise={13}
//                 iconSize={16}
//                 title={bathroomCount}
//                 roomSize={bathroomSize}
//                 type={tSafe('bathrooms', 'Bathrooms')}
//               />
//               <CircleIcon
//                 iconName="silverware-fork-knife"
//                 buttonSize={26}
//                 radiusSise={13}
//                 iconSize={16}
//                 title={kitchen}
//                 roomSize={kitchenSize}
//                 type={tSafe('kitchen', 'Kitchen')}
//               />
//               <CircleIcon
//                 iconName="seat-legroom-extra"
//                 buttonSize={26}
//                 radiusSise={13}
//                 iconSize={16}
//                 title={livingroomCount}
//                 roomSize={livingroomSize}
//                 type={tSafe('livingroom', 'Livingroom')}
//               />
//             </View>
//           </View>
//         </Animatable.View>

//         {/* Checklists Card */}
//         <Animatable.View animation="fadeInUp" delay={300} style={styles.card}>
//           <View style={styles.cardHeader}>
//             <Text style={styles.cardTitle}>{tSafe('cleaning_checklists', 'Cleaning Checklists')}</Text>
//             <TouchableOpacity onPress={handleAddChecklist} style={styles.cardButton}>
//               <MaterialIcons name="add" size={20} color={COLORS.primary} />
//             </TouchableOpacity>
//           </View>
//           <Divider style={styles.divider} />
//           {loadingChecklists ? (
//             <ActivityIndicator style={styles.loader} size="small" color={COLORS.primary} />
//           ) : checklists.length === 0 ? (
//             <TouchableOpacity onPress={handleAddChecklist} activeOpacity={0.95}>
//               <LinearGradient colors={['#8E2DE2', '#4A00E0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.gradientBanner}>
//                 <View style={styles.gradientBannerContent}>
//                   <View style={styles.gradientIconContainer}>
//                     <MaterialCommunityIcons name="clipboard-check-multiple" size={32} color="white" />
//                   </View>
//                   <Text style={styles.gradientTitle}>{tSafe('no_checklists_yet', 'No Checklists Yet')}</Text>
//                   <Text style={styles.gradientText}>{tSafe('checklist_encouragement', 'Create your first cleaning checklist to ensure nothing gets missed. Customize tasks for each room type.')}</Text>
//                   <View style={styles.gradientButton}>
//                     <Text style={styles.gradientButtonText}>{tSafe('create_checklist', 'Create Checklist')}</Text>
//                     <MaterialIcons name="arrow-forward" size={18} color="white" />
//                   </View>
//                 </View>
//               </LinearGradient>
//             </TouchableOpacity>
//           ) : (
//             <FlatList data={checklists} keyExtractor={(item) => item._id} renderItem={renderChecklist} scrollEnabled={false} />
//           )}
//         </Animatable.View>

//         {/* Pending Invites Section */}
//         {loadingInvites ? (
//           <Animatable.View animation="fadeInUp" delay={100} style={styles.card}>
//             <ActivityIndicator size="small" color={COLORS.primary} />
//           </Animatable.View>
//         ) : pendingInvites.length > 0 ? (
//           <Animatable.View animation="fadeInUp" delay={100} style={styles.card}>
//             <View style={styles.cardHeader}>
//               <MaterialCommunityIcons name="clock-outline" size={22} color={COLORS.warning} />
//               <Text style={styles.cardTitle}>{tSafe('pending_cleaner_invites', 'Pending Cleaner Invites')}</Text>
//               <Text style={styles.pendingCount}>{pendingInvites.length}</Text>
//             </View>
//             <View style={styles.pendingSubtitleContainer}>
//               <Text style={styles.pendingSubtitle}>
//                 {tSafe('pending_invites_subtitle_short', 'Awaiting response from invited cleaners. They will appear in "Linked Cleaners" once they accept.')}
//               </Text>
//             </View>
//             <Divider style={styles.divider} />
//             {pendingInvites.map((invite, index) => {
//               // Expiration calculation
//               const expiresAt = moment(invite.expires_at);
//               const now = moment();
//               const isExpired = now.isAfter(expiresAt);
//               const daysLeft = expiresAt.diff(now, 'days');
//               const hoursLeft = expiresAt.diff(now, 'hours');
              
//               let expiryText = '';
//               let expiryColor = COLORS.warning;
              
//               if (isExpired) {
//                 expiryText = tSafe('expired', 'Expired');
//                 expiryColor = COLORS.error;
//               } else if (daysLeft > 0) {
//                 const daysWord = daysLeft === 1 ? tSafe('day', 'day') : tSafe('days', 'days');
//                 expiryText = `${tSafe('expires_in', 'Expires in')} ${daysLeft} ${daysWord}`;
//                 expiryColor = daysLeft <= 3 ? COLORS.warning : COLORS.gray;
//               } else if (hoursLeft > 0) {
//                 const hoursWord = hoursLeft === 1 ? tSafe('hour', 'hour') : tSafe('hours', 'hours');
//                 expiryText = `${tSafe('expires_in', 'Expires in')} ${hoursLeft} ${hoursWord}`;
//                 expiryColor = COLORS.warning;
//               } else {
//                 expiryText = tSafe('expires_soon', 'Expires soon');
//                 expiryColor = COLORS.error;
//               }
              
//               const isPlatformInvite = invite.type === 'platform';
//               return (
//                 <View key={invite._id} style={styles.pendingInviteItem}>
//                   <View style={styles.pendingInviteAvatar}>
//                     {isPlatformInvite ? (
//                       <Avatar.Image size={30} source={FreshSweeperLogo} style={{ backgroundColor: COLORS.warning, marginLeft: 5 }} />
//                     ) : invite.type === 'phone' ? (
//                       <Avatar.Icon size={40} icon="phone-outline" style={{ backgroundColor: COLORS.warning + '20' }} color={COLORS.warning} />
//                     ) : (
//                       <Avatar.Icon size={40} icon="email-outline" style={{ backgroundColor: COLORS.warning + '20' }} color={COLORS.warning} />
//                     )}
//                   </View>
//                   <View style={styles.pendingInviteInfo}>
//                     <Text style={styles.pendingInviteName}>
//                       {isPlatformInvite
//                         ? invite.firstname && invite.lastname ? `${invite.firstname} ${invite.lastname.charAt(0)}.` : tSafe('platform_cleaner', 'Platform Cleaner')
//                         : invite.type === 'phone' ? invite.phone || tSafe('invited_cleaner', 'Invited Cleaner') : invite.email || tSafe('invited_cleaner', 'Invited Cleaner')
//                       }
//                     </Text>
//                     <Text style={styles.pendingInviteDetail}>
//                       {tSafe('invited_via', 'Invited via')}{' '}
//                       {isPlatformInvite ? tSafe('platform', 'Platform') : invite.type === 'phone' ? tSafe('phone', 'Phone') : tSafe('email', 'Email')}
//                     </Text>
//                     <View style={styles.pendingStatusRow}>
//                       <View style={styles.pendingStatusBadge}>
//                         <MaterialCommunityIcons name="clock-outline" size={13} color="orange" />
//                         <Text style={styles.pendingStatusBadgeText}>{tSafe('pending', 'Pending')}</Text>
//                       </View>
//                       <View style={[styles.expiryContainer, isExpired && styles.expiredContainer]}>
//                         <MaterialCommunityIcons name={isExpired ? "alert-circle-outline" : "timer-outline"} size={12} color={expiryColor} />
//                         <Text style={[styles.expiryText, { color: expiryColor }]}>{expiryText}</Text>
//                       </View>
//                     </View>
//                   </View>
//                   <View style={styles.pendingInviteRight}>
//                     <Text style={styles.pendingInviteDate}>{moment(invite.created_at).fromNow()}</Text>
//                   </View>
//                 </View>
//               );
//             })}
//           </Animatable.View>
//         ) : null}

//         {/* Linked Cleaners Card */}
//         <Animatable.View animation="fadeInUp" delay={200} style={styles.card}>
//           <View style={styles.cardHeader}>
//             <Text style={styles.cardTitle}>{tSafe('linked_cleaners', 'Linked Cleaners')}</Text>
//             <TouchableOpacity onPress={handleAddCleaner} style={styles.cardButton}>
//               <MaterialIcons name="add" size={20} color={COLORS.primary} />
//             </TouchableOpacity>
//           </View>
//           <Divider style={styles.divider} />
//           {loadingCleaners ? (
//             <ActivityIndicator style={styles.loader} size="small" color={COLORS.primary} />
//           ) : linkedCleaners.length === 0 ? (
//             <TouchableOpacity onPress={handleAddCleaner} activeOpacity={0.95}>
//               <View style={styles.segmentedBanner}>
//                 <View style={styles.segmentedColors}>
//                   <View style={[styles.colorSegment, { backgroundColor: '#FF6B6B' }]} />
//                   <View style={[styles.colorSegment, { backgroundColor: '#4ECDC4' }]} />
//                   <View style={[styles.colorSegment, { backgroundColor: '#45B7D1' }]} />
//                   <View style={[styles.colorSegment, { backgroundColor: '#96CEB4' }]} />
//                   <View style={[styles.colorSegment, { backgroundColor: '#FFEAA7' }]} />
//                 </View>
//                 <View style={styles.segmentedContent}>
//                   <MaterialCommunityIcons name="account-plus" size={50} color="#FF6B6B" />
//                   <Text style={styles.segmentedTitle}>{tSafe('invite_your_trusted_cleaners', 'Invite Your Trusted Cleaners')}</Text>
//                   <Text style={styles.segmentedText}>{tSafe('keep_working_with_cleaners', 'Keep working with cleaners you already know and trust')}</Text>
//                   <View style={styles.segmentedButton}>
//                     <Text style={styles.segmentedButtonText}>{tSafe('invite_cleaners', 'Invite Cleaners')}</Text>
//                   </View>
//                 </View>
//               </View>
//             </TouchableOpacity>
//           ) : (
//             <FlatList data={linkedCleaners} keyExtractor={(item) => item._id} renderItem={renderCleaner} scrollEnabled={false} />
//           )}
//         </Animatable.View>

//         {/* Calendar Connections Card */}
//         <Animatable.View animation="fadeInUp" delay={400} style={styles.card}>
//           <View style={styles.cardHeader}>
//             <Text style={styles.cardTitle}>{tSafe('calendar_connections', 'Calendar Connections')}</Text>
//             <TouchableOpacity onPress={handleLinkCalendar} style={styles.cardButton}>
//               <MaterialIcons name="add" size={20} color={COLORS.primary} />
//             </TouchableOpacity>
//           </View>
//           <Divider style={styles.divider} />
//           {syncedCalendars.length === 0 ? (
//             <TouchableOpacity onPress={handleLinkCalendar} activeOpacity={0.95}>
//               <View style={styles.softBlueBanner}>
//                 <MaterialIcons name="calendar-today" size={44} color="#3182CE" />
//                 <Text style={styles.softBlueTitle}>{tSafe('sync_booking_calendars', 'Sync Your Booking Calendars')}</Text>
//                 <Text style={styles.softBlueText}>{tSafe('calendar_sync_description', 'Connect Airbnb, Booking.com, Vrbo, iCal, or Google Calendar to automatically sync bookings and notify cleaners of new reservations')}</Text>
//                 <View style={styles.platformIcons}>
//                   <View style={styles.platformIconCircle}><MaterialCommunityIcons name="home" size={20} color="#FF5A5F" /></View>
//                   <View style={styles.platformIconCircle}><MaterialCommunityIcons name="web" size={20} color="#003580" /></View>
//                   <View style={styles.platformIconCircle}><MaterialCommunityIcons name="home-variant" size={20} color="#1E6F5C" /></View>
//                   <View style={styles.platformIconCircle}><MaterialCommunityIcons name="calendar" size={20} color="#4285F4" /></View>
//                   <View style={styles.platformIconCircle}><MaterialCommunityIcons name="google" size={20} color="#34A853" /></View>
//                 </View>
//                 <View style={styles.softBlueButton}>
//                   <Text style={styles.softBlueButtonText}>{tSafe('connect_calendar', 'Connect Calendar')}</Text>
//                   <MaterialIcons name="arrow-forward" size={18} color="#3182CE" />
//                 </View>
//               </View>
//             </TouchableOpacity>
//           ) : (
//             <FlatList data={syncedCalendars} keyExtractor={(item) => item._id} renderItem={renderCalendar} scrollEnabled={false} />
//           )}
//         </Animatable.View>

//         {/* Inventory Management Card */}
//         <Animatable.View animation="fadeInUp" delay={350} style={styles.card}>
//           <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate(ROUTES.host_inventory, { propertyId: property._id })}>
//             <View style={styles.cardHeader}>
//               <MaterialCommunityIcons name="package-variant" size={24} color={COLORS.primary} />
//               <Text style={styles.cardTitle}>{tSafe('inventory_management', 'Inventory Management')}</Text>
//               <MaterialIcons name="chevron-right" size={24} color={COLORS.gray} />
//             </View>
//             <Divider style={styles.divider} />
//             <View style={styles.inventoryPreview}>
//               <MaterialCommunityIcons name="clipboard-text" size={32} color={COLORS.primaryLight} />
//               <Text style={styles.inventoryPreviewText}>{tSafe('inventory_preview', 'Track supplies, set reorder levels, and manage stock for this property.')}</Text>
//             </View>
//           </TouchableOpacity>
//         </Animatable.View>

//         <AddICalModal
//           visible={modalVisible}
//           onClose={() => {
//             setModalVisible(false);
//             setSelectedCalendar(null);
//             setSelectedPlatform(null);
//           }}
//           onSave={handleSaveSync}
//           cleaners={[]}
//           aptId={property._id}
//           preselectedPlatform={selectedPlatform}
//           existingCalendar={selectedCalendar}
//           checklists={checklists}
//         />
//       </ScrollView>

//       <CleanerManagementModal
//         visible={cleanerModalVisible}
//         onClose={() => {
//           setCleanerModalVisible(false);
//           saveCleanersToProperty();
//         }}
//         platformCleaners={platformCleaners}
//         preferredCleaners={preferredCleaners}
//         setPreferredCleaners={setPreferredCleaners}
//         invitedCleaners={invitedCleaners}
//         setInvitedCleaners={setInvitedCleaners}
//       />
//     </>
//   );
// }

// // Styles (unchanged)
// const styles = StyleSheet.create({
//   container: {
//     backgroundColor: '#F8F9FC',
//   },
//   contentContainer: {
//     padding: 16,
//     paddingBottom: 40,
//   },
//   card: {
//     backgroundColor: '#fff',
//     borderRadius: 20,
//     padding: 16,
//     marginBottom: 16,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.05,
//     shadowRadius: 8,
//     elevation: 3,
//   },
//   cardHeader: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     alignItems: 'center',
//     marginBottom: 12,
//   },
//   cardTitle: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#1E1E2F',
//   },
//   cardButton: {
//     padding: 4,
//   },
//   divider: {
//     backgroundColor: '#E6E9F0',
//     marginBottom: 16,
//   },
//   propertyContent: {
//     marginTop: 4,
//   },
//   propertyName: {
//     fontSize: 20,
//     fontWeight: '700',
//     color: '#1E1E2F',
//     marginBottom: 8,
//   },
//   addressRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 16,
//   },
//   propertyAddress: {
//     fontSize: 14,
//     color: '#6C6C80',
//     marginLeft: 6,
//   },
//   roomStats: {
//     flexDirection: 'row',
//     justifyContent: 'space-between',
//     marginTop: 8,
//   },
//   cleanerItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 16,
//   },
//   cleanerInfo: {
//     flex: 1,
//     marginLeft: 12,
//   },
//   cleanerName: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: '#333',
//     marginBottom: 2,
//   },
//   cleanerContact: {
//     fontSize: 12,
//     color: '#6C6C80',
//   },
//   unlinkButton: {
//     padding: 8,
//   },
//   pendingCount: {
//     backgroundColor: COLORS.warning + '20',
//     paddingHorizontal: 8,
//     paddingVertical: 2,
//     borderRadius: 12,
//     fontSize: 12,
//     fontWeight: '600',
//     color: COLORS.warning,
//   },
//   pendingInviteItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginBottom: 16,
//     padding: 8,
//     backgroundColor: '#FFF8E1',
//     borderRadius: 12,
//   },
//   pendingInviteAvatar: {
//     marginRight: 12,
//   },
//   pendingInviteInfo: {
//     flex: 1,
//   },
//   pendingInviteName: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: '#1E1E2F',
//     marginBottom: 2,
//   },
//   pendingInviteDetail: {
//     fontSize: 12,
//     color: '#6C6C80',
//     marginBottom: 4,
//   },
//   pendingStatusChip: {
//     backgroundColor: COLORS.warning + '20',
//     height: 22,
//     alignSelf: 'flex-start',
//   },
//   pendingStatusText: {
//     fontSize: 10,
//     color: COLORS.warning,
//   },
//   pendingInviteDate: {
//     fontSize: 11,
//     color: '#6C6C80',
//   },
//   checklistItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     marginBottom: 12,
//     padding: 8,
//     backgroundColor: '#F9F9FC',
//     borderRadius: 12,
//   },
//   checklistHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     flex: 1,
//   },
//   checklistName: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#333',
//     marginLeft: 8,
//     flex: 1,
//   },
//   checklistMeta: {
//     flexDirection: 'row',
//     marginRight: 8,
//   },
//   checklistMetaText: {
//     fontSize: 12,
//     color: '#6C6C80',
//     marginLeft: 12,
//   },
//   checklistArrow: {
//     marginLeft: 8,
//   },
//   calendarItem: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     marginBottom: 16,
//   },
//   calendarInfo: {
//     flex: 1,
//   },
//   calendarName: {
//     fontSize: 15,
//     fontWeight: '600',
//     color: '#333',
//     marginBottom: 2,
//   },
//   calendarUrl: {
//     fontSize: 12,
//     color: '#6C6C80',
//     marginBottom: 2,
//     marginRight: 10,
//   },
//   calendarDate: {
//     fontSize: 11,
//     color: '#8E8E93',
//   },
//   editCalendarButton: {
//     padding: 8,
//     marginLeft: 8,
//   },
//   loader: {
//     marginVertical: 20,
//   },
//   segmentedBanner: {
//     backgroundColor: 'white',
//     borderRadius: 20,
//     marginVertical: 8,
//     overflow: 'hidden',
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 8,
//     elevation: 4,
//   },
//   segmentedColors: {
//     flexDirection: 'row',
//     height: 8,
//   },
//   colorSegment: {
//     flex: 1,
//   },
//   segmentedContent: {
//     padding: 24,
//     alignItems: 'center',
//   },
//   segmentedTitle: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#1E1E2F',
//     marginTop: 12,
//     marginBottom: 8,
//     textAlign: 'center',
//   },
//   segmentedText: {
//     fontSize: 14,
//     color: '#6C6C80',
//     textAlign: 'center',
//     marginBottom: 20,
//     lineHeight: 20,
//   },
//   segmentedButton: {
//     backgroundColor: '#4ECDC4',
//     paddingHorizontal: 24,
//     paddingVertical: 10,
//     borderRadius: 25,
//   },
//   segmentedButtonText: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: 'white',
//   },
//   gradientBanner: {
//     borderRadius: 20,
//     marginVertical: 8,
//     overflow: 'hidden',
//   },
//   gradientBannerContent: {
//     padding: 24,
//     alignItems: 'center',
//   },
//   gradientIconContainer: {
//     width: 64,
//     height: 64,
//     borderRadius: 32,
//     backgroundColor: 'rgba(255,255,255,0.2)',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginBottom: 16,
//   },
//   gradientTitle: {
//     fontSize: 20,
//     fontWeight: '800',
//     color: 'white',
//     marginBottom: 8,
//     textAlign: 'center',
//   },
//   gradientText: {
//     fontSize: 14,
//     color: 'rgba(255,255,255,0.9)',
//     textAlign: 'center',
//     marginBottom: 20,
//     lineHeight: 20,
//   },
//   gradientButton: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: 'rgba(255,255,255,0.2)',
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderRadius: 25,
//     gap: 8,
//   },
//   gradientButtonText: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: 'white',
//   },
//   softBlueBanner: {
//     backgroundColor: '#EBF8FF',
//     borderRadius: 20,
//     marginVertical: 8,
//     padding: 24,
//     alignItems: 'center',
//     borderWidth: 1,
//     borderColor: '#BEE3F8',
//   },
//   softBlueTitle: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#2B6CB0',
//     marginTop: 12,
//     marginBottom: 8,
//     textAlign: 'center',
//   },
//   softBlueText: {
//     fontSize: 14,
//     color: '#4A5568',
//     textAlign: 'center',
//     marginBottom: 16,
//     lineHeight: 20,
//     paddingHorizontal: 8,
//   },
//   softBlueButton: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: 'white',
//     paddingHorizontal: 20,
//     paddingVertical: 10,
//     borderRadius: 25,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.05,
//     shadowRadius: 4,
//     elevation: 2,
//   },
//   softBlueButtonText: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#3182CE',
//     marginRight: 4,
//   },
//   platformIcons: {
//     flexDirection: 'row',
//     justifyContent: 'center',
//     alignItems: 'center',
//     gap: 12,
//     marginBottom: 20,
//     flexWrap: 'wrap',
//   },
//   platformIconCircle: {
//     width: 40,
//     height: 40,
//     borderRadius: 20,
//     backgroundColor: 'white',
//     justifyContent: 'center',
//     alignItems: 'center',
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 1 },
//     shadowOpacity: 0.05,
//     shadowRadius: 2,
//     elevation: 1,
//   },
//   pendingSubtitleContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: COLORS.primary_light_2,
//     padding: 12,
//     borderRadius: 12,
//     marginBottom: 16,
//     borderLeftWidth: 3,
//     borderLeftColor: COLORS.primary_light,
//   },
//   pendingSubtitleIcon: {
//     marginRight: 8,
//   },
//   pendingSubtitle: {
//     flex: 1,
//     fontSize: 13,
//     color: COLORS.gray,
//     lineHeight: 18,
//   },
//   pendingStatusRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 4,
//     gap: 8,
//     flexWrap: 'wrap',
//   },
//   expiryContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#FFF3E0',
//     paddingHorizontal: 8,
//     paddingVertical: 4,
//     borderRadius: 12,
//     gap: 4,
//   },
//   expiredContainer: {
//     backgroundColor: '#FFEBEE',
//   },
//   expiryText: {
//     fontSize: 10,
//     fontWeight: '500',
//   },
//   pendingInviteRight: {
//     alignItems: 'flex-end',
//     justifyContent: 'center',
//   },
//   pendingStatusRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     marginTop: 6,
//     gap: 8,
//     flexWrap: 'wrap',
//   },
//   pendingStatusBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: COLORS.warning + '20',
//     paddingHorizontal: 8,
//     paddingVertical: 4,
//     borderRadius: 13,
//     gap: 4,
//     height: 26,
//     alignSelf: 'center',
//   },
//   pendingStatusBadgeText: {
//     fontSize: 12,
//     fontWeight: '500',
//     color: "orange",
//   },
//   expiryContainer: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     backgroundColor: '#FFF3E0',
//     paddingHorizontal: 8,
//     paddingVertical: 4,
//     borderRadius: 13,
//     gap: 4,
//     height: 26,
//     alignSelf: 'center',
//   },
//   expiredContainer: {
//     backgroundColor: '#FFEBEE',
//   },
//   expiryText: {
//     fontSize: 11,
//     fontWeight: '500',
//   },
//   inventoryPreview: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     paddingVertical: 8,
//     gap: 12,
//   },
//   inventoryPreviewText: {
//     flex: 1,
//     fontSize: 14,
//     color: '#6C6C80',
//     lineHeight: 20,
//   },
//   centered: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     padding: 20,
//   },
//   loadingText: {
//     marginTop: 12,
//     fontSize: 16,
//     color: COLORS.gray,
//   },
//   errorText: {
//     fontSize: 18,
//     color: COLORS.error,
//     marginBottom: 20,
//   },
//   errorButton: {
//     color: COLORS.primary,
//     fontWeight: '600',
//     fontSize: 16,
//   },
// });






import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useContext,
  useCallback,
  useRef,
} from 'react';

import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
  FlatList,
  ActivityIndicator,
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import { Avatar, Divider } from 'react-native-paper';

import {
  MaterialCommunityIcons,
  MaterialIcons,
} from '@expo/vector-icons';

import {
  useNavigation,
  useFocusEffect,
} from '@react-navigation/native';

import * as Animatable from 'react-native-animatable';
import moment from 'moment';

import ROUTES from '../../constants/routes';

import CircleIcon from '../../components/shared/CircleIcon';
import AddICalModal from '../../components/host/AddICalModal';
import CleanerManagementModal from '../../components/cleaner/CleanerManagementModal';

import userService from '../../services/connection/userService';
import { AuthContext } from '../../context/AuthContext';
import { tSafe } from '../../utils/tSafe';

import { minutesToDuration } from '../../utils/minuteToDuration';

import { useTheme } from '../../theme';
import { AppText } from '../../ui';

const FreshSweeperLogo = require('../../assets/notification_icon.png');

export default function PropertyDashboard({ route }) {
  const { theme, isDark } = useTheme();

  const {
    property: passedProperty,
    propertyId: paramPropertyId,
  } = route.params || {};

  const { currentUserId } = useContext(AuthContext);
  const navigation = useNavigation();

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const [property, setProperty] = useState(
    passedProperty || null
  );

  const [loadingProperty, setLoadingProperty] = useState(
    !passedProperty && !!paramPropertyId
  );

  const [refreshing, setRefreshing] = useState(false);

  const [linkedCleaners, setLinkedCleaners] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [syncedCalendars, setSyncedCalendars] = useState([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCalendar, setSelectedCalendar] =
    useState(null);
  const [selectedPlatform, setSelectedPlatform] =
    useState(null);

  const [loadingCleaners, setLoadingCleaners] =
    useState(false);
  const [loadingChecklists, setLoadingChecklists] =
    useState(false);
  const [loadingInvites, setLoadingInvites] =
    useState(false);

  // Cleaner management modal
  const [cleanerModalVisible, setCleanerModalVisible] =
    useState(false);

  const [platformCleaners, setPlatformCleaners] =
    useState([]);

  const [preferredCleaners, setPreferredCleaners] =
    useState([]);

  const [invitedCleaners, setInvitedCleaners] =
    useState([]);

  // Pending invites
  const [pendingInvites, setPendingInvites] =
    useState([]);

  const alertShownRef = useRef(false);

  // ---------------------------------------------------------------------------
  // Theme-aware styles
  // ---------------------------------------------------------------------------

  const themedStyles = {
    container: {
      backgroundColor: theme.background.default,
    },

    card: {
      backgroundColor: theme.card.background,
      borderColor: theme.card.border,
    },

    cardTitle: {
      color: theme.text.primary,
    },

    divider: {
      backgroundColor: theme.divider,
    },

    propertyName: {
      color: theme.text.primary,
    },

    propertyAddress: {
      color: theme.text.secondary,
    },

    cleanerName: {
      color: theme.text.primary,
    },

    cleanerContact: {
      color: theme.text.secondary,
    },

    pendingCountContainer: {
      backgroundColor: `${theme.status.warning}20`,
    },

    pendingCount: {
      color: theme.status.warning,
    },

    pendingInviteItem: {
      backgroundColor: `${theme.status.warning}10`,
    },

    pendingInviteName: {
      color: theme.text.primary,
    },

    pendingInviteDetail: {
      color: theme.text.secondary,
    },

    pendingInviteDate: {
      color: theme.text.muted,
    },

    pendingSubtitleContainer: {
      backgroundColor: `${theme.brand.primary}12`,
      borderLeftColor: theme.brand.primary,
    },

    pendingSubtitle: {
      color: theme.text.secondary,
    },

    pendingStatusBadge: {
      backgroundColor: `${theme.status.warning}20`,
    },

    pendingStatusBadgeText: {
      color: theme.status.warning,
    },

    expiryContainer: {
      backgroundColor: `${theme.status.warning}18`,
    },

    expiredContainer: {
      backgroundColor: `${theme.status.error}18`,
    },

    checklistItem: {
      backgroundColor: theme.surface.selected,
    },

    checklistName: {
      color: theme.text.primary,
    },

    checklistMetaText: {
      color: theme.text.secondary,
    },

    calendarName: {
      color: theme.text.primary,
    },

    calendarUrl: {
      color: theme.text.secondary,
    },

    calendarDate: {
      color: theme.text.muted,
    },

    segmentedBanner: {
      backgroundColor: theme.surface.elevated,
      borderColor: theme.card.border,
    },

    segmentedTitle: {
      color: theme.text.primary,
    },

    segmentedText: {
      color: theme.text.secondary,
    },

    segmentedButton: {
      backgroundColor: theme.brand.secondary,
    },

    segmentedButtonText: {
      color: theme.text.inverse,
    },

    softBlueBanner: {
      backgroundColor: `${theme.status.info}12`,
      borderColor: `${theme.status.info}35`,
    },

    softBlueTitle: {
      color: theme.status.info,
    },

    softBlueText: {
      color: theme.text.secondary,
    },

    softBlueButton: {
      backgroundColor: theme.surface.elevated,
    },

    softBlueButtonText: {
      color: theme.status.info,
    },

    platformIconCircle: {
      backgroundColor: theme.surface.elevated,
      borderColor: theme.card.border,
    },

    inventoryPreviewText: {
      color: theme.text.secondary,
    },

    loadingText: {
      color: theme.text.secondary,
    },

    errorText: {
      color: theme.status.error,
    },

    errorButton: {
      color: theme.brand.primary,
    },

    modalSurface: {
      backgroundColor: theme.surface.elevated,
    },
  };

  // ---------------------------------------------------------------------------
  // Room details
  // ---------------------------------------------------------------------------

  const bedroomCount =
    property?.roomDetails?.find(
      room => room.type === 'Bedroom'
    )?.number || 0;

  const bathroomCount =
    property?.roomDetails?.find(
      room => room.type === 'Bathroom'
    )?.number || 0;

  const kitchen =
    property?.roomDetails?.find(
      room => room.type === 'Kitchen'
    )?.number || 0;

  const livingroomCount =
    property?.roomDetails?.find(
      room => room.type === 'Livingroom'
    )?.number || 0;

  const bedroomSize =
    property?.roomDetails?.find(
      room => room.type === 'Bedroom'
    )?.size || 0;

  const bathroomSize =
    property?.roomDetails?.find(
      room => room.type === 'Bathroom'
    )?.size || 0;

  const kitchenSize =
    property?.roomDetails?.find(
      room => room.type === 'Kitchen'
    )?.size || 0;

  const livingroomSize =
    property?.roomDetails?.find(
      room => room.type === 'Livingroom'
    )?.size || 0;

  // ---------------------------------------------------------------------------
  // Fetch property
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const fetchProperty = async () => {
      if (passedProperty) {
        setProperty(passedProperty);
        setLoadingProperty(false);
        return;
      }

      if (paramPropertyId) {
        try {
          const response =
            await userService.getApartmentById(
              paramPropertyId
            );

          setProperty(response.data);
        } catch (error) {
          console.error(
            'Error fetching property:',
            error
          );

          Alert.alert(
            tSafe('error_title', 'Error'),
            tSafe(
              'property_load_failed',
              'Could not load property details'
            )
          );
        } finally {
          setLoadingProperty(false);
        }
      }
    };

    fetchProperty();
  }, [
    passedProperty,
    paramPropertyId,
  ]);

  // ---------------------------------------------------------------------------
  // Fetch pending invites
  // ---------------------------------------------------------------------------

  const fetchPendingInvites = async () => {
    if (!property?._id) return;

    setLoadingInvites(true);

    try {
      const response =
        await userService.getPropertyInvites(
          property._id
        );

      if (response.data?.data?.invites) {
        const invites =
          response.data.data.invites;

        const pending =
          invites.filter(
            invite =>
              invite.status === 'pending'
          );

        setPendingInvites(pending);
      } else {
        setPendingInvites([]);
      }
    } catch (error) {
      console.error(
        'Error fetching pending invites:',
        error
      );

      setPendingInvites([]);
    } finally {
      setLoadingInvites(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Fetch linked cleaners
  // ---------------------------------------------------------------------------

  const fetchLinkedCleaners = async () => {
    if (
      !property?.preferredCleaners?.length
    ) {
      setLinkedCleaners([]);
      return;
    }

    setLoadingCleaners(true);

    try {
      const cleanerIds =
        property.preferredCleaners.map(
          cleaner => cleaner.id
        );

      const users = await Promise.all(
        cleanerIds.map(id =>
          userService
            .getUser(id)
            .catch(() => null)
        )
      );

      const validCleaners = users
        .map(response => response?.data)
        .filter(
          cleaner =>
            cleaner && cleaner._id
        );

      setLinkedCleaners(
        validCleaners
      );
    } catch (error) {
      console.error(
        'Error fetching linked cleaners:',
        error
      );
    } finally {
      setLoadingCleaners(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Fetch checklists
  // ---------------------------------------------------------------------------

  const fetchChecklists = async () => {
    if (!property?.checklists?.length) {
      setChecklists([]);
      return;
    }

    setLoadingChecklists(true);

    try {
      const response =
        await userService.getCustomChecklistsByProperty(
          property.checklists
        );

      setChecklists(
        response.data.data || []
      );
    } catch (error) {
      console.error(
        'Error fetching checklists:',
        error
      );
    } finally {
      setLoadingChecklists(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Fetch synced calendars
  // ---------------------------------------------------------------------------

  const fetchSyncedCalendars = async () => {
    if (!property?._id) return;

    try {
      const response =
        await userService.getSyncedCalsByApartmentIds(
          property._id
        );

      if (
        !response.data ||
        response.data.length === 0
      ) {
        setSyncedCalendars([]);
        return;
      }

      const calId =
        response.data[0]._id;

      const calendars =
        response.data[0].calendars
          ? response.data[0].calendars.map(
              calendar => ({
                ...calendar,
                propertyId:
                  property._id,
                calId,
              })
            )
          : [];

      setSyncedCalendars(
        calendars
      );
    } catch (error) {
      console.error(
        'Error fetching synced calendars:',
        error
      );

      setSyncedCalendars([]);
    }
  };

  // ---------------------------------------------------------------------------
  // Fetch platform cleaners
  // ---------------------------------------------------------------------------

  const fetchPlatformCleanersNearby =
    async () => {
      if (
        !property?.latitude ||
        !property?.longitude
      ) {
        return;
      }

      try {
        const response =
          await userService.getPlatformCleaners(
            {
              latitude:
                property.latitude,
              longitude:
                property.longitude,
              radius: 100,
            }
          );

        setPlatformCleaners(
          response.data || []
        );
      } catch (error) {
        console.error(
          'Error fetching platform cleaners:',
          error
        );
      }
    };

  // ---------------------------------------------------------------------------
  // Initialize cleaner state
  // ---------------------------------------------------------------------------

  const initCleanerState = () => {
    setPreferredCleaners(
      property?.preferredCleaners || []
    );

    setInvitedCleaners(
      property?.invitedCleaners || []
    );
  };

  // ---------------------------------------------------------------------------
  // Save cleaners
  // ---------------------------------------------------------------------------

  const saveCleanersToProperty =
    async () => {
      try {
        await userService.updatePropertyCleaners(
          property._id,
          {
            preferredCleaners,
            invitedCleaners,
          }
        );

        await fetchLinkedCleaners();

        Alert.alert(
          tSafe(
            'success_title',
            'Success'
          ),
          tSafe(
            'cleaners_updated',
            'Cleaners updated successfully'
          )
        );
      } catch (error) {
        console.error(
          'Error updating property cleaners:',
          error
        );

        Alert.alert(
          tSafe(
            'error_title',
            'Error'
          ),
          tSafe(
            'failed_update_cleaners',
            'Failed to update cleaners'
          )
        );
      }
    };

  // ---------------------------------------------------------------------------
  // Fetch all
  // ---------------------------------------------------------------------------

  const fetchAll = async () => {
    if (!property?._id) return;

    await Promise.all([
      fetchLinkedCleaners(),
      fetchPendingInvites(),
      fetchChecklists(),
      fetchSyncedCalendars(),
      fetchPlatformCleanersNearby(),
    ]);
  };

  // ---------------------------------------------------------------------------
  // Refresh
  // ---------------------------------------------------------------------------

  const onRefresh = async () => {
    setRefreshing(true);

    try {
      if (property?._id) {
        await fetchAll();
        initCleanerState();
      } else if (paramPropertyId) {
        try {
          const response =
            await userService.getApartmentById(
              paramPropertyId
            );

          setProperty(response.data);
        } catch (error) {
          console.error(
            'Error refreshing property:',
            error
          );
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Initialize property data
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (property?._id) {
      fetchAll();
      initCleanerState();
    }
  }, [property]);

  // ---------------------------------------------------------------------------
  // Handle route params on focus
  // ---------------------------------------------------------------------------

  useFocusEffect(
    useCallback(() => {
      const {
        refresh,
        message,
        status,
      } = route.params || {};

      if (refresh) {
        fetchAll();

        navigation.setParams({
          refresh: undefined,
        });

        if (
          status === 'success' &&
          message &&
          !alertShownRef.current
        ) {
          alertShownRef.current =
            true;

          Alert.alert(
            tSafe(
              'success_title',
              'Success'
            ),
            message,
            [
              {
                text: tSafe(
                  'ok',
                  'OK'
                ),
                onPress: () => {
                  navigation.setParams({
                    message:
                      undefined,
                    status:
                      undefined,
                  });

                  alertShownRef.current =
                    false;
                },
              },
            ]
          );
        }

        return;
      }

      if (
        route.params?.propertyId !==
        undefined
      ) {
        navigation.setParams({
          propertyId: undefined,
        });
      }

      if (
        route.params?.timestamp !==
        undefined
      ) {
        navigation.setParams({
          timestamp: undefined,
        });
      }
    }, [
      route.params,
      navigation,
    ])
  );

  // ---------------------------------------------------------------------------
  // Header
  // ---------------------------------------------------------------------------

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => null,
    });
  }, [navigation]);

  // ---------------------------------------------------------------------------
  // Navigation handlers
  // ---------------------------------------------------------------------------

  const handleEditProperty =
    () => {
      navigation.navigate(
        ROUTES.host_edit_apt,
        {
          propertyId:
            property._id,
        }
      );
    };

  const handleAddCleaner =
    () => {
      navigation.navigate(
        ROUTES.host_invite_cleaners,
        {
          property,
          hostId: currentUserId,
        }
      );
    };

  const handleAddChecklist =
    () => {
      navigation.navigate(
        ROUTES.host_create_checklist,
        {
          source:
            'PropertyDetails',
          propertyId:
            property._id,
          apartmentName:
            property.apt_name,
        }
      );
    };

  const handleLinkCalendar =
    () => {
      navigation.navigate(
        ROUTES.host_link_icalendar,
        {
          property,
          hostId: currentUserId,
          linkedCleaners,
        }
      );
    };

  const handleAddCalendar =
    () => {
      setSelectedCalendar(null);
      setSelectedPlatform(null);
      setModalVisible(true);
    };

  const handleEditCalendar =
    calendar => {
      setSelectedCalendar(calendar);
      setSelectedPlatform(
        calendar.platform
      );
      setModalVisible(true);
    };

  // ---------------------------------------------------------------------------
  // Calendar save
  // ---------------------------------------------------------------------------

  const handleSaveSync =
    async data => {
      try {
        if (selectedCalendar) {
          await userService.updateCalendar(
            data
          );
        } else {
          await userService.createSyncCalendar(
            {
              aptId: data.aptId,
              calendar:
                data.calendar,
              selectedChecklist:
                data.selectedChecklist,
            }
          );
        }

        await fetchSyncedCalendars();

        Alert.alert(
          tSafe(
            'success_title',
            'Success'
          ),
          tSafe(
            'calendar_sync_saved',
            'Calendar sync saved successfully'
          )
        );
      } catch (error) {
        console.error(
          'Error saving calendar sync:',
          error
        );

        Alert.alert(
          tSafe(
            'error_title',
            'Error'
          ),
          tSafe(
            'failed_save_calendar',
            'Failed to save calendar sync'
          )
        );
      }
    };


  // ---------------------------------------------------------------------------
  // Platform name
  // ---------------------------------------------------------------------------

  const getPlatformName =
    platformId => {
      const map = {
        airbnb: tSafe(
          'airbnb',
          'Airbnb'
        ),
        booking: tSafe(
          'booking_com',
          'Booking.com'
        ),
        vrbo: tSafe(
          'vrbo',
          'Vrbo'
        ),
        ical: tSafe(
          'other_calendar',
          'Other Calendar'
        ),
      };

      return (
        map[platformId] ||
        platformId
      );
    };

  // ---------------------------------------------------------------------------
  // Render cleaner
  // ---------------------------------------------------------------------------

  const renderCleaner = ({
    item,
  }) => (
    <View
      style={styles.cleanerItem}
    >
      <Avatar.Image
        size={40}
        source={{
          uri:
            item.avatar ||
            'https://via.placeholder.com/40',
        }}
      />

      <View
        style={styles.cleanerInfo}
      >
        <AppText
          variant="body"
          style={[
            styles.cleanerName,
            themedStyles.cleanerName,
          ]}
        >
          {item.firstname}{' '}
          {item.lastname}
        </AppText>

        <AppText
          variant="caption"
          style={[
            styles.cleanerContact,
            themedStyles.cleanerContact,
          ]}
        >
          {item.email}
        </AppText>
      </View>

      <TouchableOpacity
        style={
          styles.unlinkButton
        }
        onPress={() => {
          Alert.alert(
            tSafe(
              'unlink_cleaner_title',
              'Unlink Cleaner'
            ),
            tSafe(
              'unlink_cleaner_confirm',
              'Remove {name} from this property?',
              {
                name:
                  item.firstname,
              }
            ),
            [
              {
                text: tSafe(
                  'cancel',
                  'Cancel'
                ),
                style: 'cancel',
              },
              {
                text: tSafe(
                  'unlink',
                  'Unlink'
                ),
                style:
                  'destructive',
                onPress:
                  async () => {
                    try {
                      await userService.unlinkCleaner(
                        {
                          propertyId:
                            property._id,
                          cleanerId:
                            item._id,
                        }
                      );

                      await fetchLinkedCleaners();

                      setPreferredCleaners(
                        previous =>
                          previous.filter(
                            cleaner =>
                              cleaner.id !==
                              item._id
                          )
                      );
                    } catch (error) {
                      Alert.alert(
                        tSafe(
                          'error_title',
                          'Error'
                        ),
                        tSafe(
                          'failed_unlink',
                          'Failed to unlink cleaner'
                        )
                      );
                    }
                  },
              },
            ]
          );
        }}
      >
        <MaterialIcons
          name="link-off"
          size={20}
          color={
            theme.status.error
          }
        />
      </TouchableOpacity>
    </View>
  );

  // ---------------------------------------------------------------------------
  // Render checklist
  // ---------------------------------------------------------------------------

  const renderChecklist = ({
    item,
  }) => (
    <TouchableOpacity
      style={[
        styles.checklistItem,
        themedStyles.checklistItem,
      ]}
      onPress={() =>
        navigation.navigate(
          ROUTES.host_edit_checklist,
          {
            checklistId:
              item._id,
          }
        )
      }
    >
      <View
        style={
          styles.checklistHeader
        }
      >
        <MaterialCommunityIcons
          name="clipboard-list-outline"
          size={24}
          color={
            theme.brand.primary
          }
        />

        <AppText
          variant="body"
          style={[
            styles.checklistName,
            themedStyles.checklistName,
          ]}
          numberOfLines={1}
        >
          {item.checklistName ||
            tSafe(
              'cleaning_checklist',
              'Cleaning Checklist'
            )}
        </AppText>
      </View>

      <View
        style={
          styles.checklistMeta
        }
      >
        <AppText
          variant="caption"
          style={[
            styles.checklistMetaText,
            themedStyles.checklistMetaText,
          ]}
        >
          ⏱️{' '}
          {minutesToDuration(
            item.totalTime
          )}
        </AppText>

        <AppText
          variant="caption"
          style={[
            styles.checklistMetaText,
            themedStyles.checklistMetaText,
          ]}
        >
          💰 $
          {item.totalFee?.toFixed(
            2
          )}
        </AppText>
      </View>

      <MaterialIcons
        name="chevron-right"
        size={20}
        color={
          theme.icon.muted
        }
        style={
          styles.checklistArrow
        }
      />
    </TouchableOpacity>
  );

  // ---------------------------------------------------------------------------
  // Render calendar
  // ---------------------------------------------------------------------------

  const renderCalendar = ({ item }) => {
    const platformName = getPlatformName(item.platform);
    const isEnabled = item.enabled !== false;
  
    return (
      <View style={styles.calendarItem}>
        <View style={styles.calendarInfo}>
          <View style={styles.calendarNameRow}>
            <AppText
              variant="body"
              style={[
                styles.calendarName,
                themedStyles.calendarName,
              ]}
              numberOfLines={1}
            >
              {platformName}
            </AppText>
  
            <View
              style={[
                styles.syncStatusBadge,
                {
                  backgroundColor: isEnabled
                    ? `${theme.status.success}18`
                    : theme.surface.elevated,
                },
              ]}
            >
              <View
                style={[
                  styles.syncStatusDot,
                  {
                    backgroundColor: isEnabled
                      ? theme.status.success
                      : theme.text.muted,
                  },
                ]}
              />
  
              <AppText
                variant="caption"
                style={[
                  styles.syncStatusText,
                  {
                    color: isEnabled
                      ? theme.status.success
                      : theme.text.secondary,
                  },
                ]}
              >
                {isEnabled
                  ? tSafe('sync_active', 'Active')
                  : tSafe('sync_paused', 'Paused')}
              </AppText>
            </View>
          </View>
  
          <AppText
            variant="caption"
            style={[
              styles.calendarUrl,
              themedStyles.calendarUrl,
            ]}
            numberOfLines={1}
          >
            {item.ical_url ||
              item.calendar_url ||
              tSafe('no_url_provided', 'No URL provided')}
          </AppText>
  
          {item.last_synced && (
            <AppText
              variant="caption"
              style={[
                styles.calendarDate,
                themedStyles.calendarDate,
              ]}
            >
              {tSafe('last_synced', 'Last synced:')}{' '}
              {new Date(item.last_synced).toLocaleDateString()}
            </AppText>
          )}
        </View>
  
        <TouchableOpacity
          onPress={() => handleEditCalendar(item)}
          style={styles.editCalendarButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={tSafe('edit_calendar', 'Edit calendar')}
        >
          <MaterialIcons
            name="edit"
            size={20}
            color={theme.brand.primary}
          />
        </TouchableOpacity>
      </View>
    );
  };

  // ---------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------

  if (loadingProperty) {
    return (
      <View
        style={[
          styles.centered,
          {
            backgroundColor:
              theme.background
                .default,
          },
        ]}
      >
        <ActivityIndicator
          size="large"
          color={
            theme.brand.primary
          }
        />

        <AppText
          variant="body"
          style={[
            styles.loadingText,
            themedStyles.loadingText,
          ]}
        >
          {tSafe(
            'loading_property',
            'Loading property...'
          )}
        </AppText>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // Property not found
  // ---------------------------------------------------------------------------

  if (!property) {
    return (
      <View
        style={[
          styles.centered,
          {
            backgroundColor:
              theme.background
                .default,
          },
        ]}
      >
        <AppText
          variant="title"
          style={[
            styles.errorText,
            themedStyles.errorText,
          ]}
        >
          {tSafe(
            'property_not_found',
            'Property not found'
          )}
        </AppText>

        <TouchableOpacity
          onPress={() =>
            navigation.goBack()
          }
        >
          <AppText
            variant="body"
            style={[
              styles.errorButton,
              themedStyles.errorButton,
            ]}
          >
            {tSafe(
              'go_back',
              'Go Back'
            )}
          </AppText>
        </TouchableOpacity>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // Main UI
  // ---------------------------------------------------------------------------

  return (
    <>
      <ScrollView
        style={[
          styles.container,
          themedStyles.container,
        ]}
        contentContainerStyle={
          styles.contentContainer
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={
              theme.brand.primary
            }
            colors={[
              theme.brand.primary,
            ]}
            progressBackgroundColor={
              theme.surface.elevated
            }
          />
        }
      >
        {/* ================================================================= */}
        {/* Property Details */}
        {/* ================================================================= */}

        <Animatable.View
          animation="fadeInUp"
          duration={500}
          style={[
            styles.card,
            themedStyles.card,
          ]}
        >
          <View
            style={styles.cardHeader}
          >
            <AppText
              variant="title"
              style={[
                styles.cardTitle,
                themedStyles.cardTitle,
              ]}
            >
              {tSafe(
                'property_details',
                'Property Details'
              )}
            </AppText>

            <TouchableOpacity
              onPress={
                handleEditProperty
              }
              style={
                styles.cardButton
              }
            >
              <MaterialIcons
                name="edit"
                size={20}
                color={
                  theme.brand.primary
                }
              />
            </TouchableOpacity>
          </View>

          <Divider
            style={[
              styles.divider,
              themedStyles.divider,
            ]}
          />

          <View
            style={
              styles.propertyContent
            }
          >
            <AppText
              variant="title"
              style={[
                styles.propertyName,
                themedStyles.propertyName,
              ]}
            >
              {property.apt_name}
            </AppText>

            <View
              style={
                styles.addressRow
              }
            >
              <MaterialCommunityIcons
                name="map-marker-outline"
                size={16}
                color={
                  theme.icon.muted
                }
              />

              <AppText
                variant="body"
                style={[
                  styles.propertyAddress,
                  themedStyles.propertyAddress,
                ]}
              >
                {property.address}
              </AppText>
            </View>

            <View
              style={
                styles.roomStats
              }
            >
              <CircleIcon
                iconName="bed-empty"
                buttonSize={26}
                radiusSise={13}
                iconSize={16}
                title={
                  bedroomCount
                }
                roomSize={
                  bedroomSize
                }
                type={tSafe(
                  'bedrooms',
                  'Bedrooms'
                )}
              />

              <CircleIcon
                iconName="shower-head"
                buttonSize={26}
                radiusSise={13}
                iconSize={16}
                title={
                  bathroomCount
                }
                roomSize={
                  bathroomSize
                }
                type={tSafe(
                  'bathrooms',
                  'Bathrooms'
                )}
              />

              <CircleIcon
                iconName="silverware-fork-knife"
                buttonSize={26}
                radiusSise={13}
                iconSize={16}
                title={kitchen}
                roomSize={
                  kitchenSize
                }
                type={tSafe(
                  'kitchen',
                  'Kitchen'
                )}
              />

              <CircleIcon
                iconName="seat-legroom-extra"
                buttonSize={26}
                radiusSise={13}
                iconSize={16}
                title={
                  livingroomCount
                }
                roomSize={
                  livingroomSize
                }
                type={tSafe(
                  'livingroom',
                  'Livingroom'
                )}
              />
            </View>
          </View>
        </Animatable.View>

        {/* ================================================================= */}
        {/* Cleaning Checklists */}
        {/* ================================================================= */}

        <Animatable.View
          animation="fadeInUp"
          delay={300}
          style={[
            styles.card,
            themedStyles.card,
          ]}
        >
          <View
            style={styles.cardHeader}
          >
            <AppText
              variant="title"
              style={[
                styles.cardTitle,
                themedStyles.cardTitle,
              ]}
            >
              {tSafe(
                'cleaning_checklists',
                'Cleaning Checklists'
              )}
            </AppText>

            <TouchableOpacity
              onPress={
                handleAddChecklist
              }
              style={
                styles.cardButton
              }
            >
              <MaterialIcons
                name="add"
                size={20}
                color={
                  theme.brand.primary
                }
              />
            </TouchableOpacity>
          </View>

          <Divider
            style={[
              styles.divider,
              themedStyles.divider,
            ]}
          />

          {loadingChecklists ? (
            <ActivityIndicator
              style={
                styles.loader
              }
              size="small"
              color={
                theme.brand.primary
              }
            />
          ) : checklists.length ===
            0 ? (
            <TouchableOpacity
              onPress={
                handleAddChecklist
              }
              activeOpacity={0.95}
            >
              <LinearGradient
                colors={[
                  theme.brand.secondary,
                  theme.brand.primary,
                ]}
                start={{
                  x: 0,
                  y: 0,
                }}
                end={{
                  x: 1,
                  y: 1,
                }}
                style={
                  styles.gradientBanner
                }
              >
                <View
                  style={
                    styles.gradientBannerContent
                  }
                >
                  <View
                    style={
                      styles.gradientIconContainer
                    }
                  >
                    <MaterialCommunityIcons
                      name="clipboard-check-multiple"
                      size={32}
                      color={
                        theme.text.inverse
                      }
                    />
                  </View>

                  <AppText
                    variant="title"
                    style={
                      styles.gradientTitle
                    }
                  >
                    {tSafe(
                      'no_checklists_yet',
                      'No Checklists Yet'
                    )}
                  </AppText>

                  <AppText
                    variant="body"
                    style={
                      styles.gradientText
                    }
                  >
                    {tSafe(
                      'checklist_encouragement',
                      'Create your first cleaning checklist to ensure nothing gets missed. Customize tasks for each room type.'
                    )}
                  </AppText>

                  <View
                    style={
                      styles.gradientButton
                    }
                  >
                    <AppText
                      variant="body"
                      style={
                        styles.gradientButtonText
                      }
                    >
                      {tSafe(
                        'create_checklist',
                        'Create Checklist'
                      )}
                    </AppText>

                    <MaterialIcons
                      name="arrow-forward"
                      size={18}
                      color={
                        theme.text.inverse
                      }
                    />
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <FlatList
              data={
                checklists
              }
              keyExtractor={item =>
                item._id
              }
              renderItem={
                renderChecklist
              }
              scrollEnabled={
                false
              }
            />
          )}
        </Animatable.View>

        {/* ================================================================= */}
        {/* Pending Cleaner Invites */}
        {/* ================================================================= */}

        {loadingInvites ? (
          <Animatable.View
            animation="fadeInUp"
            delay={100}
            style={[
              styles.card,
              themedStyles.card,
            ]}
          >
            <ActivityIndicator
              size="small"
              color={
                theme.brand.primary
              }
            />
          </Animatable.View>
        ) : pendingInvites.length >
          0 ? (
          <Animatable.View
            animation="fadeInUp"
            delay={100}
            style={[
              styles.card,
              themedStyles.card,
            ]}
          >
            <View
              style={styles.cardHeader}
            >
              <MaterialCommunityIcons
                name="clock-outline"
                size={22}
                color={
                  theme.status.warning
                }
              />

              <AppText
                variant="title"
                style={[
                  styles.cardTitle,
                  themedStyles.cardTitle,
                ]}
              >
                {tSafe(
                  'pending_cleaner_invites',
                  'Pending Cleaner Invites'
                )}
              </AppText>

              <View
                style={[
                  styles.pendingCountContainer,
                  themedStyles.pendingCountContainer,
                ]}
              >
                <AppText
                  variant="caption"
                  style={[
                    styles.pendingCount,
                    themedStyles.pendingCount,
                  ]}
                >
                  {
                    pendingInvites.length
                  }
                </AppText>
              </View>
            </View>

            <View
              style={[
                styles.pendingSubtitleContainer,
                themedStyles.pendingSubtitleContainer,
              ]}
            >
              <AppText
                variant="body"
                style={[
                  styles.pendingSubtitle,
                  themedStyles.pendingSubtitle,
                ]}
              >
                {tSafe(
                  'pending_invites_subtitle_short',
                  'Awaiting response from invited cleaners. They will appear in "Linked Cleaners" once they accept.'
                )}
              </AppText>
            </View>

            <Divider
              style={[
                styles.divider,
                themedStyles.divider,
              ]}
            />

            {pendingInvites.map(
              invite => {
                const expiresAt =
                  moment(
                    invite.expires_at
                  );

                const now =
                  moment();

                const isExpired =
                  now.isAfter(
                    expiresAt
                  );

                const daysLeft =
                  expiresAt.diff(
                    now,
                    'days'
                  );

                const hoursLeft =
                  expiresAt.diff(
                    now,
                    'hours'
                  );

                let expiryText =
                  '';

                let expiryColor =
                  theme.status
                    .warning;

                if (isExpired) {
                  expiryText =
                    tSafe(
                      'expired',
                      'Expired'
                    );

                  expiryColor =
                    theme.status
                      .error;
                } else if (
                  daysLeft > 0
                ) {
                  const daysWord =
                    daysLeft ===
                    1
                      ? tSafe(
                          'day',
                          'day'
                        )
                      : tSafe(
                          'days',
                          'days'
                        );

                  expiryText = `${tSafe(
                    'expires_in',
                    'Expires in'
                  )} ${daysLeft} ${daysWord}`;

                  expiryColor =
                    daysLeft <= 3
                      ? theme.status
                          .warning
                      : theme.text
                          .secondary;
                } else if (
                  hoursLeft > 0
                ) {
                  const hoursWord =
                    hoursLeft ===
                    1
                      ? tSafe(
                          'hour',
                          'hour'
                        )
                      : tSafe(
                          'hours',
                          'hours'
                        );

                  expiryText = `${tSafe(
                    'expires_in',
                    'Expires in'
                  )} ${hoursLeft} ${hoursWord}`;

                  expiryColor =
                    theme.status
                      .warning;
                } else {
                  expiryText =
                    tSafe(
                      'expires_soon',
                      'Expires soon'
                    );

                  expiryColor =
                    theme.status
                      .error;
                }

                const isPlatformInvite =
                  invite.type ===
                  'platform';

                return (
                  <View
                    key={
                      invite._id
                    }
                    style={[
                      styles.pendingInviteItem,
                      themedStyles.pendingInviteItem,
                    ]}
                  >
                    <View
                      style={
                        styles.pendingInviteAvatar
                      }
                    >
                      {isPlatformInvite ? (
                        <Avatar.Image
                          size={30}
                          source={
                            FreshSweeperLogo
                          }
                          style={{
                            backgroundColor:
                              theme
                                .status
                                .warning,
                            marginLeft: 5,
                          }}
                        />
                      ) : invite.type ===
                        'phone' ? (
                        <Avatar.Icon
                          size={40}
                          icon="phone-outline"
                          style={{
                            backgroundColor:
                              `${theme.status.warning}20`,
                          }}
                          color={
                            theme
                              .status
                              .warning
                          }
                        />
                      ) : (
                        <Avatar.Icon
                          size={40}
                          icon="email-outline"
                          style={{
                            backgroundColor:
                              `${theme.status.warning}20`,
                          }}
                          color={
                            theme
                              .status
                              .warning
                          }
                        />
                      )}
                    </View>

                    <View
                      style={
                        styles.pendingInviteInfo
                      }
                    >
                      <AppText
                        variant="body"
                        style={[
                          styles.pendingInviteName,
                          themedStyles.pendingInviteName,
                        ]}
                      >
                        {isPlatformInvite
                          ? invite.firstname &&
                            invite.lastname
                            ? `${invite.firstname} ${invite.lastname.charAt(
                                0
                              )}.`
                            : tSafe(
                                'platform_cleaner',
                                'Platform Cleaner'
                              )
                          : invite.type ===
                            'phone'
                          ? invite.phone ||
                            tSafe(
                              'invited_cleaner',
                              'Invited Cleaner'
                            )
                          : invite.email ||
                            tSafe(
                              'invited_cleaner',
                              'Invited Cleaner'
                            )}
                      </AppText>

                      <AppText
                        variant="caption"
                        style={[
                          styles.pendingInviteDetail,
                          themedStyles.pendingInviteDetail,
                        ]}
                      >
                        {tSafe(
                          'invited_via',
                          'Invited via'
                        )}{' '}
                        {isPlatformInvite
                          ? tSafe(
                              'platform',
                              'Platform'
                            )
                          : invite.type ===
                            'phone'
                          ? tSafe(
                              'phone',
                              'Phone'
                            )
                          : tSafe(
                              'email',
                              'Email'
                            )}
                      </AppText>

                      <View
                        style={
                          styles.pendingStatusRow
                        }
                      >
                        <View
                          style={[
                            styles.pendingStatusBadge,
                            themedStyles.pendingStatusBadge,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="clock-outline"
                            size={13}
                            color={
                              theme
                                .status
                                .warning
                            }
                          />

                          <AppText
                            variant="caption"
                            style={[
                              styles.pendingStatusBadgeText,
                              themedStyles.pendingStatusBadgeText,
                            ]}
                          >
                            {tSafe(
                              'pending',
                              'Pending'
                            )}
                          </AppText>
                        </View>

                        <View
                          style={[
                            styles.expiryContainer,
                            isExpired &&
                              styles.expiredContainer,
                            isExpired
                              ? themedStyles.expiredContainer
                              : themedStyles.expiryContainer,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={
                              isExpired
                                ? 'alert-circle-outline'
                                : 'timer-outline'
                            }
                            size={12}
                            color={
                              expiryColor
                            }
                          />

                          <AppText
                            variant="caption"
                            style={[
                              styles.expiryText,
                              {
                                color:
                                  expiryColor,
                              },
                            ]}
                          >
                            {
                              expiryText
                            }
                          </AppText>
                        </View>
                      </View>
                    </View>

                    <View
                      style={
                        styles.pendingInviteRight
                      }
                    >
                      <AppText
                        variant="caption"
                        style={[
                          styles.pendingInviteDate,
                          themedStyles.pendingInviteDate,
                        ]}
                      >
                        {moment(
                          invite.created_at
                        ).fromNow()}
                      </AppText>
                    </View>
                  </View>
                );
              }
            )}
          </Animatable.View>
        ) : null}

        {/* ================================================================= */}
        {/* Linked Cleaners */}
        {/* ================================================================= */}

        <Animatable.View
          animation="fadeInUp"
          delay={200}
          style={[
            styles.card,
            themedStyles.card,
          ]}
        >
          <View
            style={styles.cardHeader}
          >
            <AppText
              variant="title"
              style={[
                styles.cardTitle,
                themedStyles.cardTitle,
              ]}
            >
              {tSafe(
                'linked_cleaners',
                'Linked Cleaners'
              )}
            </AppText>

            <TouchableOpacity
              onPress={
                handleAddCleaner
              }
              style={
                styles.cardButton
              }
            >
              <MaterialIcons
                name="add"
                size={20}
                color={
                  theme.brand.primary
                }
              />
            </TouchableOpacity>
          </View>

          <Divider
            style={[
              styles.divider,
              themedStyles.divider,
            ]}
          />

          {loadingCleaners ? (
            <ActivityIndicator
              style={
                styles.loader
              }
              size="small"
              color={
                theme.brand.primary
              }
            />
          ) : linkedCleaners.length ===
            0 ? (
            <TouchableOpacity
              onPress={
                handleAddCleaner
              }
              activeOpacity={0.95}
            >
              <View
                style={[
                  styles.segmentedBanner,
                  themedStyles.segmentedBanner,
                ]}
              >
                <View
                  style={
                    styles.segmentedColors
                  }
                >
                  <View
                    style={[
                      styles.colorSegment,
                      {
                        backgroundColor:
                          '#FF6B6B',
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.colorSegment,
                      {
                        backgroundColor:
                          '#4ECDC4',
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.colorSegment,
                      {
                        backgroundColor:
                          '#45B7D1',
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.colorSegment,
                      {
                        backgroundColor:
                          '#96CEB4',
                      },
                    ]}
                  />

                  <View
                    style={[
                      styles.colorSegment,
                      {
                        backgroundColor:
                          '#FFEAA7',
                      },
                    ]}
                  />
                </View>

                <View
                  style={
                    styles.segmentedContent
                  }
                >
                  <MaterialCommunityIcons
                    name="account-plus"
                    size={50}
                    color={
                      theme.brand.primary
                    }
                  />

                  <AppText
                    variant="title"
                    style={[
                      styles.segmentedTitle,
                      themedStyles.segmentedTitle,
                    ]}
                  >
                    {tSafe(
                      'invite_your_trusted_cleaners',
                      'Invite Your Trusted Cleaners'
                    )}
                  </AppText>

                  <AppText
                    variant="body"
                    style={[
                      styles.segmentedText,
                      themedStyles.segmentedText,
                    ]}
                  >
                    {tSafe(
                      'keep_working_with_cleaners',
                      'Keep working with cleaners you already know and trust'
                    )}
                  </AppText>

                  <View
                    style={[
                      styles.segmentedButton,
                      themedStyles.segmentedButton,
                    ]}
                  >
                    <AppText
                      variant="body"
                      style={[
                        styles.segmentedButtonText,
                        themedStyles.segmentedButtonText,
                      ]}
                    >
                      {tSafe(
                        'invite_cleaners',
                        'Invite Cleaners'
                      )}
                    </AppText>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <FlatList
              data={
                linkedCleaners
              }
              keyExtractor={item =>
                item._id
              }
              renderItem={
                renderCleaner
              }
              scrollEnabled={
                false
              }
            />
          )}
        </Animatable.View>

        {/* ================================================================= */}
        {/* Calendar Connections */}
        {/* ================================================================= */}

        <Animatable.View
          animation="fadeInUp"
          delay={400}
          style={[
            styles.card,
            themedStyles.card,
          ]}
        >
          <View
            style={styles.cardHeader}
          >
            <AppText
              variant="title"
              style={[
                styles.cardTitle,
                themedStyles.cardTitle,
              ]}
            >
              {tSafe(
                'calendar_connections',
                'Calendar Connections'
              )}
            </AppText>

            <TouchableOpacity
              onPress={
                handleLinkCalendar
              }
              style={
                styles.cardButton
              }
            >
              <MaterialIcons
                name="add"
                size={20}
                color={
                  theme.brand.primary
                }
              />
            </TouchableOpacity>
          </View>

          <Divider
            style={[
              styles.divider,
              themedStyles.divider,
            ]}
          />

          {syncedCalendars.length ===
          0 ? (
            <TouchableOpacity
              onPress={
                handleLinkCalendar
              }
              activeOpacity={0.95}
            >
              <View
                style={[
                  styles.softBlueBanner,
                  themedStyles.softBlueBanner,
                ]}
              >
                <MaterialIcons
                  name="calendar-today"
                  size={44}
                  color={
                    theme.status.info
                  }
                />

                <AppText
                  variant="title"
                  style={[
                    styles.softBlueTitle,
                    themedStyles.softBlueTitle,
                  ]}
                >
                  {tSafe(
                    'sync_booking_calendars',
                    'Sync Your Booking Calendars'
                  )}
                </AppText>

                <AppText
                  variant="body"
                  style={[
                    styles.softBlueText,
                    themedStyles.softBlueText,
                  ]}
                >
                  {tSafe(
                    'calendar_sync_description',
                    'Connect Airbnb, Booking.com, Vrbo, iCal, or Google Calendar to automatically sync bookings and notify cleaners of new reservations'
                  )}
                </AppText>

                <View
                  style={
                    styles.platformIcons
                  }
                >
                  <View
                    style={[
                      styles.platformIconCircle,
                      themedStyles.platformIconCircle,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="home"
                      size={20}
                      color="#FF5A5F"
                    />
                  </View>

                  <View
                    style={[
                      styles.platformIconCircle,
                      themedStyles.platformIconCircle,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="web"
                      size={20}
                      color="#003580"
                    />
                  </View>

                  <View
                    style={[
                      styles.platformIconCircle,
                      themedStyles.platformIconCircle,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="home-variant"
                      size={20}
                      color="#1E6F5C"
                    />
                  </View>

                  <View
                    style={[
                      styles.platformIconCircle,
                      themedStyles.platformIconCircle,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="calendar"
                      size={20}
                      color="#4285F4"
                    />
                  </View>

                  <View
                    style={[
                      styles.platformIconCircle,
                      themedStyles.platformIconCircle,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="google"
                      size={20}
                      color="#34A853"
                    />
                  </View>
                </View>

                <View
                  style={[
                    styles.softBlueButton,
                    themedStyles.softBlueButton,
                  ]}
                >
                  <AppText
                    variant="body"
                    style={[
                      styles.softBlueButtonText,
                      themedStyles.softBlueButtonText,
                    ]}
                  >
                    {tSafe(
                      'connect_calendar',
                      'Connect Calendar'
                    )}
                  </AppText>

                  <MaterialIcons
                    name="arrow-forward"
                    size={18}
                    color={
                      theme.status.info
                    }
                  />
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <FlatList
              data={
                syncedCalendars
              }
              keyExtractor={item =>
                item._id
              }
              renderItem={
                renderCalendar
              }
              scrollEnabled={
                false
              }
            />
          )}
        </Animatable.View>

        {/* ================================================================= */}
        {/* Inventory Management */}
        {/* ================================================================= */}

        <Animatable.View
          animation="fadeInUp"
          delay={350}
          style={[
            styles.card,
            themedStyles.card,
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() =>
              navigation.navigate(
                ROUTES.host_inventory,
                {
                  propertyId:
                    property._id,
                }
              )
            }
          >
            <View
              style={styles.cardHeader}
            >
              <MaterialCommunityIcons
                name="package-variant"
                size={24}
                color={
                  theme.brand.primary
                }
              />

              <AppText
                variant="title"
                style={[
                  styles.cardTitle,
                  themedStyles.cardTitle,
                ]}
              >
                {tSafe(
                  'inventory_management',
                  'Inventory Management'
                )}
              </AppText>

              <MaterialIcons
                name="chevron-right"
                size={24}
                color={
                  theme.icon.muted
                }
              />
            </View>

            <Divider
              style={[
                styles.divider,
                themedStyles.divider,
              ]}
            />

            <View
              style={
                styles.inventoryPreview
              }
            >
              <MaterialCommunityIcons
                name="clipboard-text"
                size={32}
                color={
                  theme.brand
                    .primaryLight
                }
              />

              <AppText
                variant="body"
                style={[
                  styles.inventoryPreviewText,
                  themedStyles.inventoryPreviewText,
                ]}
              >
                {tSafe(
                  'inventory_preview',
                  'Track supplies, set reorder levels, and manage stock for this property.'
                )}
              </AppText>
            </View>
          </TouchableOpacity>
        </Animatable.View>

        {/* ================================================================= */}
        {/* Add / Edit iCal Modal */}
        {/* ================================================================= */}

        <AddICalModal
          visible={
            modalVisible
          }
          onClose={() => {
            setModalVisible(
              false
            );
            setSelectedCalendar(
              null
            );
            setSelectedPlatform(
              null
            );
          }}
          onSave={
            handleSaveSync
          }
          cleaners={[]}
          aptId={
            property._id
          }
          preselectedPlatform={
            selectedPlatform
          }
          existingCalendar={
            selectedCalendar
          }
          checklists={
            checklists
          }
        />
      </ScrollView>

      {/* =================================================================== */}
      {/* Cleaner Management Modal */}
      {/* =================================================================== */}

      <CleanerManagementModal
        visible={
          cleanerModalVisible
        }
        onClose={() => {
          setCleanerModalVisible(
            false
          );

          saveCleanersToProperty();
        }}
        platformCleaners={
          platformCleaners
        }
        preferredCleaners={
          preferredCleaners
        }
        setPreferredCleaners={
          setPreferredCleaners
        }
        invitedCleaners={
          invitedCleaners
        }
        setInvitedCleaners={
          setInvitedCleaners
        }
      />
    </>
  );
}

// =============================================================================
// Static Layout Styles
// =============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },

  card: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },

  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },

  cardButton: {
    padding: 4,
  },

  divider: {
    marginBottom: 16,
  },

  propertyContent: {
    marginTop: 4,
  },

  propertyName: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },

  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },

  propertyAddress: {
    flex: 1,
    fontSize: 14,
    marginLeft: 6,
  },

  roomStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },

  // ---------------------------------------------------------------------------
  // Cleaners
  // ---------------------------------------------------------------------------

  cleanerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },

  cleanerInfo: {
    flex: 1,
    marginLeft: 12,
  },

  cleanerName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },

  cleanerContact: {
    fontSize: 12,
  },

  unlinkButton: {
    padding: 8,
  },

  // ---------------------------------------------------------------------------
  // Pending Invites
  // ---------------------------------------------------------------------------

  pendingCountContainer: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },

  pendingCount: {
    fontSize: 12,
    fontWeight: '600',
  },

  pendingInviteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    padding: 8,
    borderRadius: 12,
  },

  pendingInviteAvatar: {
    marginRight: 12,
  },

  pendingInviteInfo: {
    flex: 1,
  },

  pendingInviteName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },

  pendingInviteDetail: {
    fontSize: 12,
    marginBottom: 4,
  },

  pendingSubtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderLeftWidth: 3,
  },

  pendingSubtitle: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },

  pendingStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
    flexWrap: 'wrap',
  },

  pendingStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 13,
    gap: 4,
    height: 26,
    alignSelf: 'center',
  },

  pendingStatusBadgeText: {
    fontSize: 12,
    fontWeight: '500',
  },

  expiryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 13,
    gap: 4,
    height: 26,
    alignSelf: 'center',
  },

  expiredContainer: {
    borderWidth: 0,
  },

  expiryText: {
    fontSize: 11,
    fontWeight: '500',
  },

  pendingInviteRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  pendingInviteDate: {
    fontSize: 11,
  },

  // ---------------------------------------------------------------------------
  // Checklists
  // ---------------------------------------------------------------------------

  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    padding: 8,
    borderRadius: 12,
  },

  checklistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  checklistName: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },

  checklistMeta: {
    flexDirection: 'row',
    marginRight: 8,
  },

  checklistMetaText: {
    fontSize: 12,
    marginLeft: 12,
  },

  checklistArrow: {
    marginLeft: 8,
  },

  loader: {
    marginVertical: 20,
  },

  // ---------------------------------------------------------------------------
  // Checklist Empty State
  // ---------------------------------------------------------------------------

  gradientBanner: {
    borderRadius: 20,
    marginVertical: 8,
    overflow: 'hidden',
  },

  gradientBannerContent: {
    padding: 24,
    alignItems: 'center',
  },

  gradientIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor:
      'rgba(255,255,255,0.20)',
  },

  gradientTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
    color: '#FFFFFF',
  },

  gradientText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.90)',
  },

  gradientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    gap: 8,
    backgroundColor:
      'rgba(255,255,255,0.20)',
  },

  gradientButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // ---------------------------------------------------------------------------
  // Linked Cleaners Empty State
  // ---------------------------------------------------------------------------

  segmentedBanner: {
    borderRadius: 20,
    marginVertical: 8,
    overflow: 'hidden',
    borderWidth: 1,
  },

  segmentedColors: {
    flexDirection: 'row',
    height: 8,
  },

  colorSegment: {
    flex: 1,
  },

  segmentedContent: {
    padding: 24,
    alignItems: 'center',
  },

  segmentedTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
    textAlign: 'center',
  },

  segmentedText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },

  segmentedButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 25,
  },

  segmentedButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

calendarItem: {
  flexDirection: 'row',
  alignItems: 'flex-start',   // ← was 'center' — that's the misalignment
  gap: 8,                     // ← replaces editCalendarButton.marginLeft
  marginBottom: 16,
},

calendarInfo: {
  flex: 1,
  minWidth: 0,                // ← lets long names truncate instead of pushing the edit button off-screen
},

calendarNameRow: {
  flexDirection: 'row',
  alignItems: 'center',
  // justifyContent: 'space-between',   ← remove — was creating the big gap
  gap: 8,
  marginBottom: 3,
},

calendarName: {
  flexShrink: 1,              // ← still needed so long names shrink, not overflow
  fontSize: 15,
  fontWeight: '600',
},

calendarUrl: {
  fontSize: 12,
  marginBottom: 2,
},

calendarDate: {
  fontSize: 11,
},

editCalendarButton: {
  padding: 8,
  // marginLeft: 8,           ← remove — gap on calendarItem handles spacing now
  //                         the padding already keeps the icon away from the top edge
},

syncStatusBadge: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingHorizontal: 8,
  paddingVertical: 3,
  borderRadius: 10,
  gap: 5,
  // add a tiny top offset so the pill's text baseline matches the name's
  marginTop: 1,
},

syncStatusDot: {
  width: 6,
  height: 6,
  borderRadius: 3,
},

syncStatusText: {
  fontSize: 11,
  fontWeight: '700',
},
  // ---------------------------------------------------------------------------
  // Calendar Empty State
  // ---------------------------------------------------------------------------

  softBlueBanner: {
    borderRadius: 20,
    marginVertical: 8,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
  },

  softBlueTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
    textAlign: 'center',
  },

  softBlueText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
    paddingHorizontal: 8,
  },

  softBlueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
  },

  softBlueButtonText: {
    fontSize: 14,
    fontWeight: '600',
    marginRight: 4,
  },

  platformIcons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
    flexWrap: 'wrap',
  },

  platformIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },

  // ---------------------------------------------------------------------------
  // Inventory
  // ---------------------------------------------------------------------------

  inventoryPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 12,
  },

  inventoryPreviewText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },

  // ---------------------------------------------------------------------------
  // Loading / Error
  // ---------------------------------------------------------------------------

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },

  errorText: {
    fontSize: 18,
    marginBottom: 20,
  },

  errorButton: {
    fontWeight: '600',
    fontSize: 16,
  },
});