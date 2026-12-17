import http from './http-commons';
// import urlencode from 'urlencode';
class UserService {
    userLogin(data) {
      return http.post('/api/auth/login', data);
    }
    updatePhoneAndLocation(data) {
      return http.put('/api/users/update_phone_location', data);
    }

    generateCleanerBio(userid){
      return http.get(`/api/users/generate-bio/${userid}`);
    }
    changePassword(data) {
      return http.post('/api/auth/change_password', data);
    }
    
    requestPasswordReset(data){
      return http.post('/api/auth/request_password_reset', data)
    }

    resetPassword(data){
      return http.post('/api/auth/reset_password', data)
    }
    forgotPassword(data){
      return http.post('/api/auth/forgot_password', data)
    }
    // forgotPassword(data){
    //   return http.post('/api/auth/reset_password', data)
    // }
    

  // ============================================================
    // EMAIL VERIFICATION
    // ============================================================

    sendEmailVerification() {
      return http.post(
        '/api/verification/send_email_verification'
      );
    }

    verifyEmailOTP(data) {
      return http.post(
        '/api/verification/verify_email_otp',
        data
      );
    }

    // ============================================================
    // PHONE VERIFICATION
    // ============================================================

    sendPhoneVerification() {
      return http.post(
        '/api/verification/send_phone_verification'
      );
    }

    verifyPhoneOTP(data) {
      return http.post(
        '/api/verification/verify_phone_otp',
        data
      );
    }
  
    
    createUser(data) {
      return http.post('/api/users/', data);
    }
    getUser(id) {
      return http.get(`/api/users/${id}`);
    }
    getUsers() {
      return http.get('/api/users/');
    }

    updateCleanerContact(data){
      return http.put('/api/users/update_cleaner_contact', data)
    }
    

    verifyCleanerServiceArea(data) {
      return http.put('/api/users/verify_cleaner_service_area', data);
    }

    updateCleanerAbout(data){
      return http.put('/api/users/update_cleaner_aboutme', data)
    }
    updateCleanerCertification(data){
      return http.put('/api/users/update_cleaner_certification', data)
    }
    updateAvailability(data){
      return http.put('/api/users/update_cleaner_availability', data)
    }

    getCleanerAvailability(cleanerId){
      return http.get(`/api/users/get_cleaner_availability/${cleanerId}`)
    }
    deleteAccount(userId){
      return http.delete(`/api/users/delete/${userId}`)
    }
  
    logOut(data) {
      return http.put('/api/users/logout', data);
    }
  
    addApartment(data){
      return http.post('/api/apartments/add_apartment', data)
    }

    updateApartment(data, authToken){
      return http.put(
        '/api/apartments/update_apartment', data ,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
    }

    getApartment(userId){
      return http.get(`/api/apartments/get_host_apartments/${userId}`)
    }
    getApartmentById(aptId){
      return http.get(`/api/apartments/get_apartment_by_id/${aptId}`)
    }

    sendCleanerInvitations(invitationData){
      return http.post('/api/apartments/invite_cleaners', invitationData)
    }

    getPropertyInvites(aptId){
      return http.get(`/api/apartments/property_invites/${aptId}`)
    }
    
  
    acceptInviteOnSignup(payload){
      return http.post('/api/apartments/accept_invite_on_signup', payload);
    }

    getPendingInvites(cleanerId){
      return http.get(`/api/apartments/get_pending_invite/${cleanerId}`)
    }

    acceptInvite(authToken, inviteToken){

      return http.post(
        '/api/apartments/accept_invite',
        { token: inviteToken },
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
    
    }

    acceptInvite(payload){
      return http.post('api/apartments/accept_platform_invite', payload)
    }
    acceptPlatformInvite(payload){
      return http.post('api/apartments/accept_platform_invite', payload)
    }

  
    unlinkCleaner(data, authToken){
      console.log(data)
      return http.post(
        '/api/apartments/unlink_cleaner', data,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
    
    }

    

    
    

    //
    getInviteStatus(propertyId, cleanerId){
      return http.get(`/api/apartments/get_invite_status/${propertyId}/${cleanerId}`)
    }
    // getLinkedCleaners(authToken){
    //   return http.get(
    //     '/api/apartments/linked_cleaners',
    //     {
    //       headers: {
    //         Authorization: `Bearer ${authToken}`,
    //       },
    //     }
    //   );
    // }
    getLinkedCleaners(authToken, hostId) {
      return http.get('/api/apartments/linked_cleaners', {
        params: {
          host_id: hostId
        },
        // headers: {
        //   Authorization: `Bearer ${authToken}`,
        // },
      });
    }
    // getHostInvites(authToken, hostId){
    //   return http.get(
    //     '/api/apartments/get_all_host_invites',
    //     {
    //       headers: {
    //         Authorization: `Bearer ${authToken}`,
    //       },
    //     }
    //   );
    // }

    getHostInvites(authToken, hostId) {
      return http.get('/api/apartments/get_all_host_invites', {
        params: {
          host_id: hostId
        },
        // headers: {
        //   Authorization: `Bearer ${authToken}`,
        // },
      });
    }

    resendInvite(payload){
      return http.post('/api/apartments/resend_invite_email', payload)
    }
    resendPlatformInvite(payload){
      return http.post('/api/apartments/resend_platform_cleaner', payload)
    }
    cancelInvite(payload){
      return http.post('/api/apartments/invites_cancel', payload)
    }

    
    

    

    getCleanerGigs(cleanerId, authToken){
      return http.get(
        `/api/apartments/get_cleaner_gigs/${cleanerId}`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
    }
    // getLinkedProperties(){
    //   return http.get('/api/apartments/linked_properties');
    // }

    getLinkedProperties() {
      return http.get('/api/apartments/linked_properties');
    }
    getPropertyGigs(property_id, authToken){
      return http.get(
        `/api/apartments/property/${property_id}/gigs`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
    }

    cleanerHasLinkedProperty(cleanerId){
      return http.get(`api/apartments/has_linked_properties/${cleanerId}`)
    }
    
     
    getClanersAssignedByApartmentIds(aptId){
      return http.get(`/api/apartments/get_cleaner_assigned_to_apartments/${aptId}`)
    }
    
    getCustomChecklistsByProperty(checklist){
      return http.post('/api/apartments/get_checklist_by_property', checklist)
    }
    updatePropertyWithChecklist(propertyId, updateData){
      return http.put(`/api/apartments/update_property_checklist/${propertyId}`, updateData)
    }

    createSyncCalendar(data){
      return http.post('/api/apartments/create_ical_sync', data)
    }
    updateCalendar(data){
      return http.put('/api/apartments/update_ical_sync', data)
    }

    getSyncedCalsByApartmentIds(aptId){
      return http.get(`/api/apartments/get_sync_calendar/${aptId}`)
    }
    
    saveChecklist(data){
      return http.post('/api/schedules/create_checklist', data)
    }

    updateCleanerAvailability(cleanerId, payload){
      return http.post(`/api/schedules/availability_update/${cleanerId}`, payload)
    }
    
    
    deleteChecklist(chlistId, token) {
      return http.delete(
        `/api/schedules/delete_checklist/${chlistId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
    }
    

    getChecklists(hostId){
      return http.get(`/api/schedules/get_checklists/${hostId}`)
    }
    
    getChecklistById(checklisId){
      return http.get(`/api/schedules/get_checklists_checklistId/${checklisId}`)
    }


    createSchedule(data){
      return http.post('/api/schedules/create_schedule', data)
    }
    updateSchedule(scheduleId, data){
      return http.put(`/api/schedules/update_schedule/${scheduleId}`, data)
    }

    getSchedulesByHostId(hostId){
      return http.get(`/api/schedules/get_host_schedules/${hostId}`)
    }


    getSchedulesAssignedToCleaner(cleanerId){
      return http.get(`/api/schedules/get_schedules_assigned_to_cleaner/${cleanerId}`)
    }
    getUpcomingSchedulesByHostId(hostId){
      return http.get(`/api/schedules/get_host_upcoming_schedules/${hostId}`)
    }

    getPaymentsByHostId(hostId){
      return http.get(`/api/schedules/get_all_payment_history/${hostId}`)
    }
    
    approveSchedule(data){
      return http.put('/api/schedules/approve_schedule', data)
    }
    clockIn(data){
      return http.post('/api/schedules/clock_in', data)
    }
    getPendingPayments(apartmentId){
      return http.get(`/api/schedules/get_payments/${apartmentId}`)
    }

    // userService.js
    approveWork(data) {
      return http.post('/api/schedules/approve_work', data);
    }
    rejectWork(data) {
      return http.post('/api/schedules/reject_work', data);
    }

    
    

    getDateChangeRequest(requestId) {
      return http.get(
        `/api/schedules/date_change_request/${requestId}`
      );
    }
    replyToDateChang(data){
      return http.put('/api/schedules/respond_to_date_change', data);
    }


    // ============================================================

  // MANUAL SCHEDULE CHANGE

  // ============================================================

  getManualScheduleChangeRequest(requestId) {
    return http.get(
      `/api/schedules/manual_schedule_change_request/${requestId}`
    );
  }

  respondToManualScheduleChange(data) {
    return http.put(
      '/api/schedules/respond_to_manual_schedule_change',
      data
    );
  }


    getRecommendedCleaners(schedulId){
      return http.get(`/api/recommended_cleaners/get_recommended_cleaners/${schedulId}`)
    }

    getHostCleanerCandidates(scheduleId) {
      return http.get(`/api/recommended_cleaners/host_candidates/${scheduleId}`);
    }

    sendHostGroupCleanerRequests(scheduleId) {
      return http.post(`/api/recommended_cleaners/host_group_requests/${scheduleId}`);
    }
  
    findCleaners(schedulId){
      return http.get(`/api/recommended_cleaners/find_cleaners/${schedulId}`)
    }

    
    getPlatformCleaners(data){
      return http.post(`/api/recommended_cleaners/get_platform_cleaners`, data)
    }

    getReplacementCleaners(scheduleId, requestId) {
      return http.get(`/api/recommended_cleaners/replacement_cleaners/${scheduleId}/${requestId}`);
    }

    sendReplacementRequests(data) {
      return http.post(
        '/api/recommended_cleaners/send_replacement_requests',
        data
      );
    }

    startCleanerRecommendation(scheduleId) {
      return http.post(
        `/api/recommended_cleaners/start_cleaner_recommendation/${scheduleId}`
      );
    }

    getReplacementRequestStatus(scheduleId, requestId) {
      return http.get(
        `/api/recommended_cleaners/replacement_request_status/${scheduleId}/${requestId}`
      );
    }

    

    selectReplacementCleaner(data) {
      return http.post(
        '/api/recommended_cleaners/select_replacement_cleaner',
        data
      );
    }

    respondToReplacementRequest(data) {
      return http.put(
        '/api/recommended_cleaners/respond_to_replacement_request',
        data
      );
    }

    getReplacementRequest(requestId) {
      return http.get(
        `/api/recommended_cleaners/replacement_request/${requestId}`
      );
    }

    getReplacementWorkflows(scheduleId) {
      return http.get(
        `/api/recommended_cleaners/replacement_workflows/${scheduleId}`
      );
    }

    getReplacementWorkflow(
      scheduleId,
      requestId
    ) {
      return http.get(
        `/api/schedules/replacement_workflow/${scheduleId}/${requestId}`
      );
    }

    getReplacementPaymentDetails(
      scheduleId,
      replacementRequestId
    ) {
      return http.get(
        `/api/recommended_cleaners/replacement_payment/${scheduleId}/${replacementRequestId}`
      );
    }

    createReplacementPaymentIntent(data) {
      return http.post(
        '/api/stripes/create-replacement-payment-intent',
        data
      );
    }

    createCleanerBonusPaymentIntent(data) {
      return http.post(
        '/api/stripes/create-cleaner-bonus-payment-intent',
        data
      );
    }

    // createConnectUpdateLink() {
    //   return http.post(
    //     '/api/stripes/update'
    //   );
    // }

    // getCleanerPayoutSettings() {
    //   return http.get(
    //     '/api/stripes/payout-settings'
    //   );
    // }

    getTaxReportingStatus() {
      return http.get(
        '/api/stripes/tax-reporting-status'
      );
    }

    
    requestTaxReporting(taxType = '1099_misc') {
      return http.post(
        `/api/stripes/request-tax-reporting?tax_type=${encodeURIComponent(taxType)}`
      );
    }

    // createExpressDashboardLink() {
    //   return http.post(
    //     '/api/stripes/express-dashboard-link'
    //   );
    // }

    getTransactionBalance(currency = 'USD') {
      return http.get('/api/transactions/balance', {
        params: { currency },
      });
    }
    
    getTransactions(currency = 'USD', limit = 50) {
      return http.get('/api/transactions', {
        params: {
          currency,
          limit,
        },
      });
    }
  
    getMyCleaningRequest(cleanerId){
      return http.get(`/api/schedules/get_cleaners_requests/${cleanerId}`);
    }
    getMyCleaningPendingPayment(cleanerId){
      return http.get(`/api/schedules/get_cleaners_pending_payment/${cleanerId}`);
    }
    getAllCleaningRequest(cleanerId){
      return http.get(`/api/schedules/get_all_cleaners_requests/${cleanerId}`);
    }
    getHostCleaningRequest(hostId, currentTime){
      return http.get(`/api/schedules/get_host_requests/${hostId}/${currentTime}`);
    }
    getCleanerEarnings(cleanerId){
      return http.get(`/api/users/earnings/${cleanerId}`);
    }
    getAllCleanerPayments(cleanerId){
      return http.get(`/api/users/payment/${cleanerId}/payments`);
    }
    getHostCleaningRequestByScheduleId(scheduleId, currentTime){
      return http.get(`/api/schedules/get_host_requests_by_scheduleId/${scheduleId}/${currentTime}`);
    }

    getCleanerChatReference(cleanerId, scheduleId){
      return http.get(`/api/schedules/get_cleaner_chat_reference/${cleanerId}/${scheduleId}`)
    }
    
    addApplication(data) {
      return http.post('/api/schedules/add_application', data);
    }

    deleteApplication(applicationId){
      return http.get(`/api/schedules/delete_application/${applicationId}`)
    }
    getAllHostApplications(hostId){
      return http.get(`/api/schedules/get_all_host_applications/${hostId}`)
    }

    getAllCleanerApplications(cleanerId){
      return http.get(`/api/schedules/get_all_cleaner_applications/${cleanerId}`)
    }
    updateApproved(data){
      return http.put('/api/schedules/manual_payment_approval', data)
    }

   
    // Profile 
    updateProfile(data) {
      return http.put('/api/users/update_profile', data);
    }
    updateHostProfile(data) {
      return http.put('/api/users/update_host_profile', data);
    }
    // Profile 
    updateProfileAvatar(data) {
      return http.put('/api/users/update_profile_photo', data);
    }
    

    // Upload task photos
    // uploadTaskPhotos(data){
    //   return http.put('/api/task_photos/upload_task_photos', data)
    // }

    uploadTaskPhotos(data) {
      return http.put('/api/task_photos/upload_task_photos', data, {
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }
  
    // Upload task photos
    uploadBeforeTaskPhotos(data){
      return http.put(`/api/task_photos/upload_before_task_photos`, data)
    }
  
    
    // Delete photo
    deleteBeforePhoto(scheduleId, taskTitle, imageUrl) {
      const encodedImageUrl = encodeURIComponent(imageUrl); 
      return http.delete(`/api/task_photos/delete_before_task_photo/${scheduleId}/${taskTitle}?image_url=${encodedImageUrl}`);
  }
   
  deleteSpaceAfterPhoto(data){
    return http.post('/api/task_photos/delete_after_task_photo', data)
  }


    // Upload incident photos
    uploadPhotosIncidentPhotos(data){
      return http.post('/api/task_photos/upload-incident-photos', data, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Accept': 'application/json'
        }})
    }

    sendFeedback(data){
      return http.post('/api/feedbacks/', data)
    }

    
    getCleanerFeedbacks(cleanerId){
      return http.get(`/api/feedbacks/cleaner_id/${cleanerId}`)
    }

    

    // Stripe connect
    createStripeConnectAccount(){
      return http.post('/api/stripes/create_connected_account')
    }
    
    createStripeOnboardingLink() {
      return http.post('/api/stripes/update');
    }
    
    getCleanerPayoutSettings() {
      return http.get('/api/stripes/payout-settings');
    }
    
    createExpressDashboardLink() {
      return http.post('/api/stripes/express-dashboard-link');
    }


    getWeeklyEarning(cleanerId){
      return http.get(`/api/stripes/weekly-earnings/${cleanerId}`)
    }
    

    getWeeklyEarningToDate(cleanerId) {
      return http.get(`/api/users/weekly-earnings-to-date/${cleanerId}`);
  }
  
    getClientSecret(){
      return http.post(`/api/stripes/create-setup-intent/`)
    }
    fetchSinglePaymentIntentClientSecret(data){
      return http.post('/api/stripes/create-setup-intent-single-payment', data)
    }
    fetchGroupPaymentIntentClientSecret(data){
      return http.post('/api/stripes/create-setup-intent-group-payment', data)
    }
    fetchPaymentIntentClientSecret(data){
      return http.post('/api/stripes/create-setup-intent-outstanding-payment/', data)
    }
    fetchCustomerPaymentMethods(data){
      return http.post('/api/stripes/retrieve-saved-payment-methods', data)
    }

    createLinkUrl(accountId, cleanerId){
      return http.get(`/api/stripes/onboard_cleaner/${accountId}/${cleanerId}`)
    }
    getStatus(accountId){
      return http.get(`/api/stripes/check_account_status/${accountId}`)
    }

    getPaymentsByStripeCustomerId(customer_id){
      return http.get(`/api/stripes/payments/stripe/customer/${customer_id}`)
    }
    getStripeInvoice(invoiceId){
      return http.get(`/api/stripes/invoice/${invoiceId}`)
    }

    getStripeReceipt(payment_intent){
      return http.get(`/api/stripes/receipt/${payment_intent}`)
    }
    downloadStripeReceipt(invoiceId){
      return http.get(`/api/stripes/receipt_pdf/${invoiceId}`)
    }

     
    
    // Card payment
    createPayment(data){
      return http.post('/api/payments/create-payment-intent', data)
    } 

    // Create verification session
    createVerificationSession(data){
      return http.post('/api/stripes/create-verification-session', data)
    }

    // Check verification status
    checkVerificationStatus(cleanerId){
      return http.get(`/api/stripes/check-verification-status/${cleanerId}`)
    }
    
    // Tax information 
    updateTaxInfomation(stripe_account_id){
      return http.get(`/api/stripes/update-tax-info/${stripe_account_id}`)
    }
    

    // Send push notitfication for cleaner request
    sendCleaningRequestPushNotification(data){
      return http.post('/api/push_notification/cleaning_request', data)
    }
    sendCleaningRequest(data){
      return http.post('/api/schedules/cleaning_request', data)
    }
    acceptCleaningRequest(data){
      return http.put('/api/schedules/accept_cleaning_request', data)
    }
    declineCleaningRequest(requestId){
      return http.post(`/api/schedules/decline_cleaning_request/${requestId}`)
    }
    acceptedCleaners(scheduleId){
      return http.get(`/api/schedules/${scheduleId}/accepted_cleaners`)
    }

    sendExtraTimeRequest(data){
      return http.post('/api/schedules/send_extra_time_request', data)
    }

    getExtraTime(hostId){
      return http.get(`/api/schedules/get_cleaning_time_requests/${hostId}`)
    }

    updateTimeRequest(data){
      return http.put('/api/schedules/approve_extra_cleaning_time_request', data)
    }

    updateAssignedToID(data){
      return http.put('/api/schedules/update_assigned_cleaner_id', data)
    }

    
    sendChatMessagePushNotification(data){
      return http.post('/api/schedules/payment_success', data)
    }

  
    // Update expo push token
    updateExpoPushToken(data){
      return http.put('/api/push_notification/update_expo_push_token', data)
    }

    // Redis push notifications
    // Validate token
    validateToken(data){
      return http.post("/api/redis/validate", data)
    }
    // Store token
    storeToken(data){
      return http.post("/api/redis/store-token", data)
    }

    getUserPushTokens(userId){
      return http.get(`/api/redis/get-tokens/${userId}`)
    }
    // Get updated images
    getUpdatedImageUrls(scheduleId){
      return http.get(`/api/task_photos/fetch_uploaded_images/${scheduleId}`)
    }
    // Get updated images
    getIncidents(scheduleId){
      return http.get(`/api/task_photos/fetch_incidents/${scheduleId}`)
    }

    updateScheduleIncidents(data){
      return http.put('/api/task_photos/update_incident', data)
    }
    updateChecklist(data){
      return http.put('/api/task_photos/update_checklist_tasks', data)
    }

    
    editChecklist(checklistId, data){
      return http.put(`/api/schedules/${checklistId}/edit_checklist`, data)
    }
    getICalendar(){
      return http.get(`/api/schedules/calendar`)
    }

    cancelSchedule(schedule_id, data){
      return http.post(`/api/schedules/${schedule_id}/cancel`, data)
    }

    cancelFullSchedule(schedule_id, data){
      return http.post(`/api/schedules/${schedule_id}/cancel-full`, data)
    }

    removeCleanerFromSchedule(scheduleId, data) {
      return http.post(
          `/api/schedules/${scheduleId}/remove-cleaner`,
          data
      );
    }

    // Get cleaner's tasks upcoming, passed, completed and cancelled

    getMySchedules(cleanerId){
      return http.get(`/api/schedules/get_all_cleaning_schedules/${cleanerId}`)
    }
    getAllSchedules(){
      return http.get(`/api/schedules/get_all_cleaning_schedules`)
    }
    getScheduleById(scheduleId){
      return http.get(`/api/schedules/get_schedule_by_id/${scheduleId}`)
    }
    getUserCompletedJobs(cleanerId){
      return http.get(`/api/schedules/get_completed_schedules/${cleanerId}`)
    }
    updateSheduleWithChatroom(chatroom){
      return http.put('/api/schedules/add_chatroom_to_schedule', chatroom)
    }
    finishCleaning(data){
      return http.put('/api/schedules/finish_cleaning', data)
    }

    markCleanerUncompleted(data) {
      return http.put('/api/schedules/mark_cleaner_uncompleted', data);
    }

    updateAva(id){
      return http.get(`/api/schedules/update_avail/${id}`)
    }

    // Schedule Polling 
    getJobStatus(job_id){
      return http.get(`/api/job_queue/job_status/${job_id}`)
    }

    
    


    
    
  






    
    // Categories Components
    getCategories(){
      return http.get('/categories/')
    }
    getSubCategories(categoryId){
      return http.get(`/categories/get_sub_categories/${categoryId}`)
    }
  
    getFieldData(categoryId){
        return http.get(`/categories/get_fields_data_by_sub_category_name/${categoryId}` )
    }

    getFields(subcategory_name){
      return http.get(`/categories/get_fields/${subcategory_name}`)
    }
  
    getFieldDataBySubCategoryName(subcatname){
      return http.get(`/categories/get_fields_data_by_sub_category_name/${subcatname}` )
    }
    getAttributeFieldDataBySubCategoryName(subcatname){
      return http.get(`/categories/get_attribute_fields_data_by_sub_category_name/${subcatname}` )
    }

    getAttributeData(attr_name, child_field, sub_category_name){
        return http.get(`/categories/get_fields_attribute_data/${attr_name}/${child_field}/${sub_category_name}` )
      }

    

    // Post / Ads

    add_new_listing(data){
        return http.post('/posts/add_new_listing_mobile', data)
    }
    getAllPosts(){
        return http.get('/posts')
    }
    
    // getSimilarAds(data){
    //     return http.post(`/posts/get_similar_ads`, data)
    //   }
  
    // getSimilarAds(id){
    //     return http.get(`/posts/get_similar_ads/${id}`)
    // }
    getSimilarAds(data){
      return http.post('/posts/get_similar_ads', data)
    }
  
    // Locations
    getCountries(){
      return http.get('/get_countries')
    }

    // Reviews
    createReview(data){
      return http.post('/posts/create_review', data)
    }

    getReviews(ownerId){
      return http.get(`/posts/get_reviews/${ownerId}`)
    }
    getMyReviews(currentUsrId){
      return http.get(`/posts/get_my_reviews/${currentUsrId}`)
    }

    
    // Copies
    createCopy(payload){
      return http.post('/api/admin/copies', payload)
    }

    // Get all the copies
    getFullCopies() {
      return http.get('/api/admin/copies');
    }

    getPropertyInventory(propertyId){
      return http.get(`/api/inventory/property/${propertyId}`)
    }

    getAllSupplies(){
      return http.get('/api/inventory/supplies')
    }

    updatePropertyInventory(propertyId, supplyId, data){
      return http.put(`/api/inventory/property/${propertyId}/inventory/${supplyId}`, data)
    }

    restockSupply(propertyId, supplyId, quantity){
      return http.post(`/api/inventory/property/${propertyId}/restock`, { supply_id: supplyId, quantity })
    }

    createSupply(supplyData){
      return http.post('/api/inventory/supplies', supplyData)
    }

    recordInventoryConsumption(data){
      return http.post('/api/inventory/consumption', data)
    }

    createRoomConsumptionRule(ruleData){
      return http.post(`/api/inventory/room-consumption`, ruleData)
    }

    getRoomConsumptionRules(propertyId){
      return http.get(`/api/inventory/room-consumption/${propertyId}`)
    }

    deleteRoomConsumptionRule(ruleId){
      return http.delete(`/api/inventory/room-consumption/${ruleId}`)
    }

 
    // getTeamMembers(){
    //   return http.get('/api/')
    // }

    // getTeamMember(id){
    //   return http.get(`/api/${id}`)
    // }
 

    // Add these methods to UserService class

// Team Management
createTeamMember(data) {
  return http.post('/api/team/', data);
}

updateTeamMember(id, data) {
  return http.put(`/api/team/${id}`, data);
}

getTeamMembers() {
  return http.get('/api/team/');
}

getTeamMember(id) {
  return http.get(`/api/team/${id}`);
}

deleteTeamMember(id) {
  return http.delete(`/api/team/${id}`);
}

notifyTeamMembers(data) {
  return http.post('/api/team/notify_team', data);
}



    
  
  }
  
  
  export default new UserService();







