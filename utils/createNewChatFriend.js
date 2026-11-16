// services/addFriend.js
import { Alert } from 'react-native';
import { createConversation } from '../services/connection/chatApi';

const addFriend = async (
  hostId,
  cleanerId,
  currentUser,
  schedule,
  scheduleId,
  fee,
  token,
  customInitialMessage = null
) => {
  try {
    const message = customInitialMessage || {
      text: 'The cleaning job has been successfully paid for and confirmed!',
      details: {
        selected_schedule: schedule,
        selected_scheduleId: scheduleId,
        hostId,
        hostFname: currentUser.firstname,
        hostLname: currentUser.lastname,
      },
      cleaning_fee: fee,
      status: 'payment_completed',
      createdAt: new Date().toISOString(),
      system: true,
    };

    const conversation = await createConversation(
      hostId,
      cleanerId,
      schedule,
      scheduleId,
      fee,
      message
    );

    

    console.log('✅ Conversation created for cleaner:', cleanerId);
    return conversation;
  } catch (error) {
    console.error('❌ Error adding friend for cleaner:', cleanerId, error);
    if (error.response) {
      const { status, data } = error.response;
      console.error('Server error details:', status, data);
      if (status === 409) {
        Alert.alert('Already Connected', 'You already have a conversation with this cleaner for this schedule.');
        return null;
      } else {
        Alert.alert('Error', data?.detail || data?.message || 'Failed to create conversation. Please try again.');
      }
    } else {
      Alert.alert('Error', 'Network error. Please check your connection.');
    }
    throw error;
  }
};

export default addFriend;