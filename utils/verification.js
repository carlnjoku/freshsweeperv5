// =============================================================================
// src/utils/verification.js
// -----------------------------------------------------------------------------
// Single source of truth for "is this user verified?".
//
// Used by:
//   • context/AuthContext.js          (sets `isVerified` → drives MainCleanerStack)
//   • screens/cleaner/AccountVerification/AccountVerificationGate.js
//
// Accepts BOTH cohorts of users so legacy accounts aren't stranded on the gate:
//
//   Legacy (Jola-type):
//     identity_verified === 'verified'  AND  onboarding_completed === true
//
//   New (John-type):
//     email_verified === true  AND  service_area_verified === true
//
// Both cohorts additionally require an avatar.
//
// TODO: Once all legacy cleaners have been backfilled with
//       email_verified / service_area_verified in the DB, drop the
//       legacy fallbacks below.
// =============================================================================











// export const PHONE_VERIFICATION_ENABLED = false;

// export const isFullyVerified = (user) => {
//   if (!user) return false;

//   const hasAvatar = !!user.avatar;

//   // Legacy path: verified via ID + Stripe onboarding.
//   // New path:    verified via email + service area.
//   const hasEmailOrIdentityVerified =
//     user.email_verified === true ||
//     user.identity_verified === 'verified';

//   const hasServiceAreaOrOnboarding =
//     user.service_area_verified === true ||
//     user.onboarding_completed === true;

//   if (
//     !hasAvatar ||
//     !hasEmailOrIdentityVerified ||
//     !hasServiceAreaOrOnboarding
//   ) {
//     return false;
//   }

//   if (PHONE_VERIFICATION_ENABLED) {
//     return user.phone_verified === true;
//   }

//   return true;
// };




export const PHONE_VERIFICATION_ENABLED = true;

export const isFullyVerified = (user) => {
  if (!user) return false;

  const hasAvatar = !!user.avatar;
  const hasEmailVerified = user.email_verified === true;
  const hasServiceAreaVerified = user.service_area_verified === true;
  // const hasPhoneVerified = user.phone_verified === true;

  return (
    hasAvatar &&
    hasEmailVerified &&
    hasServiceAreaVerified 
    // (!PHONE_VERIFICATION_ENABLED || hasPhoneVerified)
  );
};