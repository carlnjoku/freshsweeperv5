// services/chatApi.js
import React, { useState, useEffect, useContext } from 'react';
import { Platform } from 'react-native';
import api from './axiosInstance'; // import the configured axios instance
import { getAccessToken } from '../../utils/tokenManager';
import { AuthContext } from '../../context/AuthContext';





// Set token (this is now handled by the interceptor, but you can keep it for manual override)
export const setChatAuthToken = (token) => {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};


export const getConversations = async (currentUserId, lang = 'en') => {
    const response = await api.get(`/api/conversations/get_messages?debug_user_id=${currentUserId}&lang=${lang}`);

    console.log(

      'CHAT CONVERSATIONS RESPONSE:',

  );
  return response.data;
};


// Create a new conversation
// export const createConversation = async (currentUserId, otherUserId, schedule, scheduleId, cleaningFee, initialMessage) => {
//     const res = await api.post(`/api/conversations?debug_user_id=${currentUserId}`, {
//       otherUserId: otherUserId,
//       schedule: schedule,
//       scheduleId: scheduleId,
//       cleaningFee: cleaningFee,
//       initialMessage: initialMessage,
//     });
//     return res.data;
//   };

export const createConversation = async (currentUserId, otherUserId, schedule, scheduleId, cleaningFee, initialMessage) => {
  const payload = {
      otherUserId: otherUserId,
      schedule: schedule,
      scheduleId: scheduleId,
      cleaningFee: cleaningFee,
      initialMessage: initialMessage,
  };

  const response = await api.post('/api/conversations', payload, {
      params: { debug_user_id: currentUserId }
  });
  return response.data;
};


// Fetch messages for a specific conversation
// export const getMessages = async (conversationId, currentUserId) => {
//     const res = await api.get(`/api/conversations/get_conversations/${conversationId}/messages?debug_user_id=${currentUserId}`);
//     return res.data;
//   };



  export const getMessages = async (conversationId, currentUserId, queryParams = {}) => {
    const params = new URLSearchParams({ debug_user_id: currentUserId, ...queryParams });
    const response = await api.get(`/api/conversations/get_conversations/${conversationId}/messages?${params.toString()}`);
    return response.data;
  };
  
  // Mark a conversation as read
  export const markConversationRead = async (conversationId, currentUserId) => {
    await api.post(`/api/conversations/mark_conversation_as_read/${conversationId}/read?debug_user_id=${currentUserId}`);
  };

  

// Upload an image
export const uploadImage = async (uri) => {
  const formData = new FormData();
  formData.append('image', {
    uri,
    type: 'image/jpeg',
    name: 'photo.jpg',
  });
  const res = await api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.url;
};


export const uploadChatImage = async (uri) => {
  if (!uri) {
    throw new Error('No image URI provided for chat upload.');
  }

  const extension =
    uri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';

  const mimeType =
    extension === 'png'  ? 'image/png'  :
    extension === 'gif'  ? 'image/gif'  :
    extension === 'webp' ? 'image/webp' :
    extension === 'heic' ? 'image/heic' :
                           'image/jpeg';

  const formData = new FormData();
  formData.append('file', {          // ← field name is 'file' to match FastAPI's UploadFile param
    uri,
    type: mimeType,
    name: `chat_${Date.now()}.${extension}`,
  });

  const res = await api.post(
    '/api/task_photos/upload-chat-image',
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      // longer timeout for image uploads
      timeout: 30000,
    }
  );

  const uploadedUrl = res?.data?.url;

  if (!uploadedUrl) {
    throw new Error('Chat image upload succeeded but no URL was returned.');
  }

  return uploadedUrl;
};



// export const updateUserLanguage = async (language) => {
//   const token = await getAccessToken();
//   alert(token)
//   if (!token) {
//     console.warn('No access token found');
//     return;
//   }
//   console.log('🔑 Token being sent:', token.substring(0, 20) + '...');
//   const response = await api.post('/api/users/update_language', 
//     { language },
//     { headers: { Authorization: `Bearer ${token}` } }
//   );
//   return response.data;
// };

import AsyncStorage from '@react-native-async-storage/async-storage';

// export const updateUserLanguage = async (language) => {
//   const { currentUserId, userToken } = useContext(AuthContext);
//   const token = await AsyncStorage.getItem('accessToken');
//   console.log("My token ============ MT", userToken);
//   if (!token) {
//     console.warn('No access token found');
//     return;
//   }
//   console.log('🔑 Token being sent:', token.substring(0, 20) + '...');
//   const response = await api.post('/api/users/update_language', 
//     { language },
//     { headers: { Authorization: `Bearer ${userToken}` } }
//   );
//   return response.data;
// };

// export const updateUserLanguage = async (language, token) => {
//   alert(token)
//   if (!token) {
//     console.warn('No token provided');
//     return;
//   }
//   const response = await api.post('/api/users/update_language', 
//     { language },
//     { headers: { Authorization: `Bearer ${token}` } }
//   );
//   return response.data;
// };


// export const updateUserLanguage = async (userId, language) => {
//   const response = await api.post('/api/users/update_language', 
//     { language },
//     { params: { user_id: userId } }
//   );
//   return response.data;
// };


export const updateUserLanguage = async (userId, language) => {
  const response = await api.post(
    '/api/users/update_language',
    { language },
    { params: { user_id: userId } }
  );

  console.log(response.data)

  return response.data;
};



// export const updateUserLanguage = async (userId, language) => {
//   try {
//     console.log('Updating language:', { userId, language });

//     const response = await api.post(
//       '/api/users/update_language',
//       { language },
//       { params: { user_id: userId } }
//     );

//     console.log('Language update response:', response.data);

//     return response.data;
//   } catch (error) {
//     console.error(
//       'Language update failed:',
//       error.response?.status,
//       error.response?.data || error.message
//     );

//     throw error;
//   }
// };