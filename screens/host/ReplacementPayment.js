import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Alert,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  Divider,
} from 'react-native-paper';

import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';

import {
  useNavigation,
  useRoute,
  useFocusEffect,
} from '@react-navigation/native';

import { AuthContext } from '../../context/AuthContext';

import userService from '../../services/connection/userService';

import { tSafe } from '../../utils/tSafe';

import { useTheme } from '../../theme';

import StripeGroupPaymentButton from '../../components/shared/StripeGroupPaymentButton';

import ROUTES from '../../constants/routes';
import CustomCheckbox from '../../components/shared/CustomCheckbox';
import addFriend from '../../utils/createNewChatFriend';

/* -------------------------------------------------------------------------- */
/*                                   Tokens                                   */
/* -------------------------------------------------------------------------- */

const S = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

const R = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
};

/* -------------------------------------------------------------------------- */
/*                              Helper functions                              */
/* -------------------------------------------------------------------------- */

const unwrapResponse = (response) => {
  return response?.data ?? response ?? {};
};

const getIdentifier = (value) => {
  if (value == null) {
    return '';
  }

  if (typeof value === 'object') {
    return String(
      value._id ??
      value.id ??
      value.$oid ??
      ''
    );
  }

  return String(value);
};

const normalizeStatus = (value) => {
  return String(value ?? '')
    .trim()
    .toLowerCase();
};

/**
 * Converts API values into safe display strings.
 *
 * This prevents React Native from attempting to render objects directly
 * inside Text components.
 */
const getDisplayMessage = (value, fallback = '') => {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean'
  ) {
    return fallback;
  }

  if (
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    const result = String(value).trim();

    return result || fallback;
  }

  if (Array.isArray(value)) {
    const messages = value
      .map((item) => getDisplayMessage(item, ''))
      .filter(Boolean);

    return messages.join(', ') || fallback;
  }

  if (typeof value === 'object') {
    const candidates = [
      value.message,
      value.detail,
      value.error?.message,
      typeof value.error === 'string'
        ? value.error
        : null,
      value.data?.message,
      value.data?.detail,
    ];

    for (const candidate of candidates) {
      if (
        typeof candidate === 'string' &&
        candidate.trim()
      ) {
        return candidate.trim();
      }
    }

    const firstName =
      value.firstname ||
      value.firstName ||
      '';

    const lastName =
      value.lastname ||
      value.lastName ||
      '';

    const fullName =
      `${firstName} ${lastName}`.trim();

    if (fullName) {
      return fullName;
    }

    if (
      typeof value.name === 'string' &&
      value.name.trim()
    ) {
      return value.name.trim();
    }

    if (
      typeof value.group === 'string' &&
      value.group.trim()
    ) {
      return value.group.trim();
    }

    if (
      typeof value._id === 'string'
    ) {
      return value._id;
    }

    if (
      typeof value.id === 'string'
    ) {
      return value.id;
    }

    return fallback;
  }

  return fallback;
};

/**
 * Resolves a Stripe customer ID without converting arbitrary objects
 * into strings such as "[object Object]".
 */
const getStripeCustomerId = (value) => {
  if (!value) {
    return '';
  }

  if (typeof value === 'string') {
    return value.trim();
  }

  if (typeof value !== 'object') {
    return '';
  }

  const candidates = [
    value.stripe_customer_id,
    value.stripeCustomerId,
    value.customer_id,
    value.customerId,
  ];

  for (const candidate of candidates) {
    if (
      typeof candidate === 'string' &&
      candidate.trim()
    ) {
      return candidate.trim();
    }
  }

  /*
   * Only accept a generic "id" when it looks like a Stripe customer ID.
   * This avoids accidentally treating a MongoDB user ID as a Stripe ID.
   */
  if (
    typeof value.id === 'string' &&
    value.id.startsWith('cus_')
  ) {
    return value.id.trim();
  }

  return '';
};

const formatGroupName = (value) => {
  const groupName = getDisplayMessage(value, '');

  if (!groupName) {
    return '';
  }

  return groupName
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );
};

const getWorkflowList = (response) => {
  const data = unwrapResponse(response);

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data.workflows)) {
    return data.workflows;
  }

  if (Array.isArray(data.data?.workflows)) {
    return data.data.workflows;
  }

  return [];
};

const isWorkflowCompleted = (workflow) => {
  if (!workflow) {
    return false;
  }

  const status = normalizeStatus(
    workflow.status
  );

  return (
    status === 'completed' ||
    workflow.replacementAssigned === true ||
    workflow.replacement_assigned === true
  );
};

const getPaymentSource = (payment) => {
  return normalizeStatus(
    payment?.source ??
    payment?.replacementSource ??
    payment?.replacement_source ??
    ''
  );
};

const getHostAdditionalCharge = (payment) => {
  const amount =
    payment?.hostAdditionalCharge ??
    payment?.host_additional_charge ??
    payment?.totalDue ??
    payment?.total_due;

  if (
    amount === undefined ||
    amount === null ||
    amount === ''
  ) {
    return null;
  }

  const parsed = Number(amount);

  return Number.isFinite(parsed)
    ? parsed
    : null;
};

/* -------------------------------------------------------------------------- */
/*                             ReplacementPayment                             */
/* -------------------------------------------------------------------------- */

const ReplacementPayment = () => {
  const navigation = useNavigation();

  const route = useRoute();

  const {
    currentUser,
  } = useContext(AuthContext);

  const {
    theme,
    isDark,
  } = useTheme();

  const styles = createStyles(theme);

  /* ------------------------------ route params ----------------------------- */

  const {
    scheduleId,

    // Parent replacement workflow/request ID.
    requestId,

    // Individual replacement request ID.
    replacementRequestId,

    cleanerId,
    cleanerName,

    replacedCleanerId,
    replacedCleanerName,

    oldCleaningDate,
    newCleaningDate,
    cleaningTime,
    propertyName,
    group,
  } = route.params || {};

  /* ------------------------- Stripe customer details ----------------------- */

  /*
   * Resolve the customer ID without throwing during render.
   *
   * A missing customer ID should only prevent a payment from starting.
   * It must not crash the replacement screen when no payment is required.
   */
  const customerId =
    getStripeCustomerId(
      currentUser?.stripeCustomerId
    ) ||
    getStripeCustomerId(
      currentUser?.stripe_customer_id
    ) ||
    getStripeCustomerId(
      currentUser?.stripe_customer
    ) ||
    getStripeCustomerId(
      currentUser?.stripe?.customerId
    ) ||
    getStripeCustomerId(
      currentUser?.customerId
    );

  const receiptEmail =
    getDisplayMessage(
      currentUser?.stripe_customer?.email ||
      currentUser?.email,
      ''
    ) || null;

  /* --------------------------------- state --------------------------------- */

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    paymentLoading,
    setPaymentLoading,
  ] = useState(false);

  const [
    paymentProcessing,
    setPaymentProcessing,
  ] = useState(false);

  const [
    replacementCompleted,
    setReplacementCompleted,
  ] = useState(false);

  const [
    paymentDetails,
    setPaymentDetails,
  ] = useState(null);

  const [
    acceptedPolicy,
    setAcceptedPolicy,
  ] = useState(false);

  const [
    clientSecret,
    setClientSecret,
  ] = useState(null);

  const [
    paymentIntentId,
    setPaymentIntentId,
  ] = useState(null);

  const [
    screenError,
    setScreenError,
  ] = useState(null);

  const [
    workflowCheckFailed,
    setWorkflowCheckFailed,
  ] = useState(false);

  const mountedRef = useRef(true);

  const redirectingRef = useRef(false);

  const pollingRef = useRef(false);

  const paymentStartingRef = useRef(false);

  const conversationCreatingRef = useRef(false);
  const conversationCreatedRef = useRef(false);

  /* ---------------------------- mounted status ----------------------------- */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  /* -------------------------- dashboard navigation ------------------------- */

  const navigateToHostDashboard = useCallback(() => {
    if (redirectingRef.current) {
      return;
    }

    const targetRoutes = [
      ROUTES.host_home_drawer,
      ROUTES.host_dashboard,
    ].filter(Boolean);

    console.log(
      '[Dashboard Redirect] Starting navigation.'
    );

    let currentNavigation = navigation;

    let level = 0;

    while (currentNavigation) {
      const state =
        currentNavigation.getState?.();

      const routeNames =
        state?.routeNames || [];

      console.log(
        `[Dashboard Redirect] Navigator level ${level}:`,
        routeNames
      );

      const dashboardRoute =
        targetRoutes.find((routeName) =>
          routeNames.includes(routeName)
        );

      if (dashboardRoute) {
        console.log(
          '[Dashboard Redirect] Found route:',
          dashboardRoute,
          'at navigator level:',
          level
        );

        try {
          redirectingRef.current = true;

          currentNavigation.reset({
            index: 0,
            routes: [
              {
                name: dashboardRoute,
              },
            ],
          });

          return;
        } catch (error) {
          redirectingRef.current = false;

          console.error(
            '[Dashboard Redirect] Reset failed:',
            error
          );
        }
      }

      currentNavigation =
        currentNavigation.getParent?.();

      level += 1;
    }

    console.error(
      '[Dashboard Redirect] Neither dashboard route was found.'
    );

    Alert.alert(
      tSafe(
        'navigation_error',
        'Navigation Error'
      ),
      tSafe(
        'dashboard_navigation_failed',
        'The replacement is complete, but automatic dashboard navigation failed.'
      )
    );
  }, [navigation]);

  /* -------------------------- workflow verification ------------------------ */

  const getCompletedWorkflow = useCallback(async () => {
    if (!scheduleId || !requestId) {
      return null;
    }

    const response =
      await userService.getReplacementWorkflows(
        String(scheduleId)
      );

    const workflows =
      getWorkflowList(response);

    const targetRequestId =
      getIdentifier(requestId);

    const workflow = workflows.find((item) => {
      const possibleIds = [
        item?.requestId,
        item?.request_id,
        item?.parentRequestId,
        item?.parent_request_id,
        item?.replacementParentId,
        item?.replacement_parent_id,
        item?._id,
        item?.id,
      ].map(getIdentifier);

      return possibleIds.includes(
        targetRequestId
      );
    });

    return workflow || null;
  }, [
    scheduleId,
    requestId,
  ]);

  


/* -------------------------------------------------------------------------- */
/*                   Create replacement cleaner conversation                  */
/* -------------------------------------------------------------------------- */

const createReplacementConversation = useCallback(async () => {
  if (
    conversationCreatingRef.current ||
    conversationCreatedRef.current
  ) {
    return;
  }

  if (!currentUser || !scheduleId || !cleanerId) {
    console.warn(
      '[Replacement Chat] Missing host, schedule, or cleaner information.'
    );
    return;
  }

  conversationCreatingRef.current = true;

  try {
    /*
     * Fetch the latest schedule from the backend.
     * Do not use stale schedule information from route parameters.
     */
    // const scheduleResponse =
    //   await userService.getScheduleById(String(scheduleId));

    // const scheduleData = unwrapResponse(scheduleResponse);

    // const confirmedSchedule =
    //   scheduleData?.schedule ||
    //   scheduleData?.data?.schedule ||
    //   scheduleData;

    const scheduleResponse =
  await userService.getScheduleById(String(scheduleId));

const scheduleData = unwrapResponse(scheduleResponse);

/*
 * IMPORTANT:
 * assignedTo belongs to the outer schedule document.
 * Do not automatically select scheduleData.schedule,
 * because that may only contain the nested schedule details.
 */

const scheduleCandidates = [
  scheduleData,
  scheduleData?.data,
  scheduleData?.schedule,
  scheduleData?.data?.schedule,
];

const confirmedSchedule = scheduleCandidates.find(
  (candidate) =>
    candidate &&
    typeof candidate === 'object' &&
    Array.isArray(candidate.assignedTo)
);

if (!confirmedSchedule) {
  console.error(
    '[Replacement Chat] Could not locate assignedTo in the schedule response:',
    {
      scheduleId,
      responseKeys: Object.keys(scheduleData || {}),
      nestedScheduleKeys: Object.keys(
        scheduleData?.schedule || {}
      ),
    }
  );

  throw new Error(
    'The schedule response does not contain its assigned cleaner information.'
  );
}

    if (!confirmedSchedule) {
      throw new Error(
        'Could not retrieve the confirmed replacement schedule.'
      );
    }

    /*
     * Verify that the replacement cleaner is actually assigned
     * to the schedule before creating the conversation.
     */
    const assignedGroups = Array.isArray(
      confirmedSchedule.assignedTo
    )
      ? confirmedSchedule.assignedTo
      : [];

    console.log(
      '[Replacement Chat] Assignment verification:',
      {
        routeCleanerId: cleanerId,
        normalizedRouteCleanerId: getIdentifier(cleanerId),
        routeGroup: group,
    
        scheduleId: confirmedSchedule._id,
    
        assignedTo: assignedGroups.map((item) => ({
          cleanerId: item?.cleanerId,
          cleaner_id: item?.cleaner_id,
          cleaner: item?.cleaner,
          group: item?.group,
          status: item?.status,
          replacement: item?.replacement,
          replacement_reason: item?.replacement_reason,
        })),
      }
    );

    const assignedGroup = assignedGroups.find((item) => {
      const assignedCleanerId = getIdentifier(
        item?.cleanerId ||
        item?.cleaner_id ||
        item?.cleaner
      );

      const groupMatches =
        !group ||
        String(item?.group || '').toLowerCase() ===
          String(group).toLowerCase();

      return (
        assignedCleanerId === getIdentifier(cleanerId) &&
        groupMatches
      );
    });

    console.log(
      '[Replacement Chat] Assignment match result:',
      {
        found: Boolean(assignedGroup),
        requestedCleanerId: getIdentifier(cleanerId),
        requestedGroup: group,
        matchedAssignment: assignedGroup || null,
      }
    );

    if (!assignedGroup) {
      throw new Error(
        'The replacement cleaner has not yet been confirmed as assigned.'
      );
    }

    const hostId = getIdentifier(
      currentUser._id ||
      currentUser.id ||
      currentUser.userId
    );

    const replacementCleanerId = getIdentifier(cleanerId);

    if (!hostId || !replacementCleanerId) {
      throw new Error(
        'The host or replacement cleaner ID is missing.'
      );
    }

    // const cleaningFee = Number(
    //   confirmedSchedule.total_cleaning_fee ??
    //   confirmedSchedule.totalCleaningFee ??
    //   paymentDetails?.cleaningFee ??
    //   paymentDetails?.cleaning_fee ??
    //   0
    // );

    const cleaningFee = Number(
      confirmedSchedule.total_cleaning_fee ??
      confirmedSchedule.totalCleaningFee ??
      0
    );

    /*
     * The message is supplied here rather than hardcoded
     * inside the reusable addFriend utility.
     */
    const initialMessage = {
      text: tSafe(
        'replacement_chat_initial_message',
        `Your replacement cleaning arrangement has been confirmed for ${propertyName || 'your property'} on ${newCleaningDate || 'the scheduled date'}.`
      ),

      details: {
        selected_schedule: confirmedSchedule,
        selected_scheduleId: String(scheduleId),

        hostId,

        hostFname: currentUser.firstname || '',
        hostLname: currentUser.lastname || '',

        replacement: true,

        replacementCleanerId,

        replacedCleanerId:
          getIdentifier(replacedCleanerId),

        group: group || assignedGroup.group || '',
      },

      cleaning_fee: cleaningFee,

      status: 'replacement_confirmed',

      createdAt: new Date().toISOString(),

      system: true,
    };

    console.log(
      '[Replacement Chat] Creating conversation:',
      {
        scheduleId,
        hostId,
        replacementCleanerId,
        group,
      }
    );

    await addFriend(
      hostId,
      replacementCleanerId,
      currentUser,
      confirmedSchedule,
      String(scheduleId),
      Number(cleaningFee) || 0
    );
    
    conversationCreatedRef.current = true;
    
    console.log(
      '✅ [Replacement Chat] Conversation created successfully.'
    );
    
    return true;

  } catch (error) {
    console.error(
      '❌ [Replacement Chat] Conversation creation failed:',
      error?.response?.data || error
    );
  
    conversationCreatedRef.current = false;
  
    return false;
  
  } finally {
    conversationCreatingRef.current = false;
  }
}, [
  currentUser,
  scheduleId,
  cleanerId,
  group,
  propertyName,
  newCleaningDate,
  replacedCleanerId,

]);

const checkReplacementWorkflow = useCallback(async () => {
  try {
    const workflow =
      await getCompletedWorkflow();

    if (!workflow) {
      return false;
    }

    if (!isWorkflowCompleted(workflow)) {
      return false;
    }

    /*
    * The backend has confirmed the replacement workflow.
    * Create the host/replacement-cleaner conversation now.
    */
    const chatCreated = await createReplacementConversation();

    if (!chatCreated) {
      console.warn(
        '[Replacement Workflow] Chat creation failed. Will not mark workflow complete.'
      );

      return false;
    }

    console.log(
      'Replacement workflow is already completed:',
      {
        scheduleId,
        requestId,
        status: workflow.status,
        replacementAssigned:
          workflow.replacementAssigned ??
          workflow.replacement_assigned,
      }
    );

    if (mountedRef.current) {
      setReplacementCompleted(true);

      setPaymentProcessing(false);

      setPaymentLoading(false);

      setClientSecret(null);

      setPaymentIntentId(null);
    }

    return true;
  } catch (error) {
    console.log(
      'Error checking replacement workflow:',
      error
    );

    throw error;
  }
}, [
  getCompletedWorkflow,
  scheduleId,
  requestId,
  createReplacementConversation
]);

  /* --------------------------- payment details ----------------------------- */

  const fetchPaymentDetails = useCallback(async () => {
    if (!scheduleId || !replacementRequestId) {
      setScreenError(
        tSafe(
          'replacement_payment_missing_ids',
          'The replacement payment information is incomplete. Please return to your schedule and try again.'
        )
      );

      setLoading(false);

      return;
    }

    setLoading(true);

    setScreenError(null);

    setWorkflowCheckFailed(false);

    try {
      /*
       * Check the parent replacement workflow before requesting payment
       * details. A completed replacement must not continue into Stripe.
       */
      if (requestId) {
        try {
          const completed =
            await checkReplacementWorkflow();

          if (completed) {
            setLoading(false);

            setTimeout(() => {
              if (mountedRef.current) {
                navigateToHostDashboard();
              }
            }, 150);

            return;
          }
        } catch (workflowError) {
          console.log(
            'Could not verify replacement workflow before loading payment:',
            workflowError
          );

          setWorkflowCheckFailed(true);
        }
      }

      const response =
        await userService.getReplacementPaymentDetails(
          String(scheduleId),
          String(replacementRequestId)
        );

      const responseData =
        unwrapResponse(response);

      const payment =
        responseData?.payment ??
        responseData?.data?.payment ??
        responseData;

      const source =
        getPaymentSource(payment);

      const hostAdditionalCharge =
        getHostAdditionalCharge(payment);

      const normalizedPayment = {
        ...payment,

        source,

        hostAdditionalCharge,

        propertyName:
          payment?.propertyName ||
          payment?.property_name ||
          propertyName ||
          '',

        cleaningDate:
          payment?.cleaningDate ||
          payment?.cleaning_date ||
          newCleaningDate ||
          '',

        cleaningTime:
          payment?.cleaningTime ||
          payment?.cleaning_time ||
          cleaningTime ||
          '',

        group:
          payment?.group ||
          group ||
          '',

        replacementCleaner:
          payment?.replacementCleaner ||
          payment?.replacement_cleaner ||
          cleanerName ||
          '',

        replacementCleanerId:
          payment?.replacementCleanerId ||
          payment?.replacement_cleaner_id ||
          cleanerId ||
          '',

        originalCleaner:
          payment?.originalCleaner ||
          payment?.original_cleaner ||
          replacedCleanerName ||
          '',

        originalCleanerId:
          payment?.originalCleanerId ||
          payment?.original_cleaner_id ||
          replacedCleanerId ||
          '',

        oldCleaningDate:
          payment?.oldCleaningDate ||
          payment?.old_cleaning_date ||
          oldCleaningDate ||
          '',

        newCleaningDate:
          payment?.newCleaningDate ||
          payment?.new_cleaning_date ||
          newCleaningDate ||
          '',
      };

      /*
       * A cleaner cancellation with a zero host charge must not create
       * a PaymentIntent.
       *
       * The backend must still confirm that the replacement assignment
       * has completed.
       */
      if (
        source === 'cleaner_cancellation' &&
        hostAdditionalCharge === 0
      ) {
        if (requestId) {
          try {
            const completed =
              await checkReplacementWorkflow();

            if (completed) {
              setLoading(false);

              setTimeout(() => {
                if (mountedRef.current) {
                  navigateToHostDashboard();
                }
              }, 150);

              return;
            }
          } catch (workflowError) {
            console.log(
              'Could not verify cleaner-cancellation replacement:',
              workflowError
            );
          }
        }

        if (mountedRef.current) {
          setPaymentDetails(
            normalizedPayment
          );

          setClientSecret(null);

          setPaymentIntentId(null);

          setScreenError(
            tSafe(
              'replacement_assignment_pending',
              'No additional payment is required for this cleaner cancellation. However, the replacement assignment has not yet been confirmed. Please try again shortly.'
            )
          );
        }

        setLoading(false);

        return;
      }

      if (mountedRef.current) {
        setPaymentDetails(
          normalizedPayment
        );

        setClientSecret(null);

        setPaymentIntentId(null);
      }
    } catch (error) {
      console.log(
        'Error fetching replacement payment details:',
        error?.response?.data || error
      );

      if (mountedRef.current) {
        const errorMessage =
          error?.response?.data?.detail ||
          error?.response?.data?.message ||
          error?.message;

        setScreenError(
          getDisplayMessage(
            errorMessage,
            tSafe(
              'replacement_payment_load_error',
              'Unable to load replacement payment details. Please try again.'
            )
          )
        );
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [
    scheduleId,
    replacementRequestId,
    requestId,
    propertyName,
    newCleaningDate,
    cleaningTime,
    group,
    cleanerName,
    cleanerId,
    replacedCleanerName,
    replacedCleanerId,
    oldCleaningDate,
    checkReplacementWorkflow,
    navigateToHostDashboard,
  ]);

  /* --------------------------- refresh on focus ---------------------------- */

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        if (!active) {
          return;
        }

        await fetchPaymentDetails();
      };

      load();

      return () => {
        active = false;
      };
    }, [
      fetchPaymentDetails,
    ])
  );

  /* ---------------------- automatic completion polling --------------------- */

  const waitForReplacementCompletion = useCallback(async () => {
    if (pollingRef.current) {
      return;
    }

    pollingRef.current = true;

    setPaymentProcessing(true);

    const maxAttempts = 12;

    const delayMs = 3000;

    try {
      for (
        let attempt = 1;
        attempt <= maxAttempts;
        attempt += 1
      ) {
        if (!mountedRef.current) {
          return;
        }

        console.log(
          `Checking replacement completion (${attempt}/${maxAttempts})`
        );

        try {
          const completed =
            await checkReplacementWorkflow();

          if (completed) {
            setPaymentProcessing(false);

            setReplacementCompleted(true);

            setTimeout(() => {
              if (mountedRef.current) {
                navigateToHostDashboard();
              }
            }, 700);

            return;
          }
        } catch (error) {
          console.log(
            'Replacement completion check failed:',
            error
          );
        }

        if (attempt < maxAttempts) {
          await new Promise((resolve) => {
            setTimeout(
              resolve,
              delayMs
            );
          });
        }
      }

      if (mountedRef.current) {
        setPaymentProcessing(false);

        Alert.alert(
          tSafe(
            'replacement_processing',
            'Replacement Processing'
          ),
          tSafe(
            'replacement_payment_processing_message',
            'Your payment was submitted, but the replacement confirmation is still processing. Please check your schedule again shortly.'
          ),
          [
            {
              text: tSafe(
                'go_to_dashboard',
                'Go to Dashboard'
              ),
              onPress:
                navigateToHostDashboard,
            },
          ]
        );
      }
    } finally {
      pollingRef.current = false;
    }
  }, [
    checkReplacementWorkflow,
    navigateToHostDashboard,
  ]);

  /* -------------------------- start payment flow --------------------------- */

  const handlePayment = useCallback(async () => {
    if (paymentStartingRef.current) {
      return;
    }

    if (!acceptedPolicy) {
      Alert.alert(
        tSafe(
          'policy_required_title',
          'Confirmation Required'
        ),
        tSafe(
          'policy_required_message',
          'Please review and accept the replacement payment policy before continuing.'
        )
      );

      return;
    }

    if (
      !scheduleId ||
      !replacementRequestId
    ) {
      Alert.alert(
        tSafe(
          'missing_information',
          'Missing Information'
        ),
        tSafe(
          'replacement_payment_missing_ids',
          'The replacement payment information is incomplete. Please return to your schedule and try again.'
        )
      );

      return;
    }

    paymentStartingRef.current = true;

    setPaymentLoading(true);

    setScreenError(null);

    try {
      /*
       * First protection:
       * never initiate payment if the replacement is already completed.
       */
      if (requestId) {
        let completed;

        try {
          completed =
            await checkReplacementWorkflow();
        } catch (workflowError) {
          console.log(
            'Could not verify workflow before payment:',
            workflowError
          );

          throw new Error(
            tSafe(
              'replacement_workflow_verification_failed',
              'We could not verify the replacement assignment. No payment was started. Please try again.'
            )
          );
        }

        if (completed) {
          navigateToHostDashboard();

          return;
        }
      }

      /*
       * Only use the additional host charge supplied by the backend.
       */
      const source =
        getPaymentSource(paymentDetails);

      const amount =
        getHostAdditionalCharge(paymentDetails);

      /*
       * Second protection:
       * a zero-charge cleaner cancellation must never create a PaymentIntent.
       */
      if (
        source === 'cleaner_cancellation' &&
        amount === 0
      ) {
        let completed = false;

        if (requestId) {
          try {
            completed =
              await checkReplacementWorkflow();
          } catch (workflowError) {
            console.log(
              'Workflow check failed for zero-charge replacement:',
              workflowError
            );
          }
        }

        if (completed) {
          navigateToHostDashboard();

          return;
        }

        throw new Error(
          tSafe(
            'replacement_assignment_pending',
            'No additional payment is required for this cleaner cancellation, but the replacement assignment has not yet been confirmed. No payment was started. Please try again shortly.'
          )
        );
      }

      /*
       * Reject missing, invalid, and zero payment amounts.
       */
      if (
        amount === null ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        throw new Error(
          tSafe(
            'invalid_replacement_payment_amount',
            'The additional payment amount is invalid. No payment was started. Please refresh the replacement details.'
          )
        );
      }

      if (!paymentDetails) {
        throw new Error(
          tSafe(
            'replacement_payment_details_missing',
            'Replacement payment details are not available. Please try again.'
          )
        );
      }

      /*
       * Resolve the Stripe customer ID from the payment details first,
       * then fall back to the authenticated user.
       *
       * Never use String(customerId) unless the ID has been validated.
       */
      const stripeCustomerId =
        getStripeCustomerId(
          paymentDetails?.stripeCustomer
        ) ||
        getStripeCustomerId(
          paymentDetails?.stripe_customer
        ) ||
        getStripeCustomerId(
          paymentDetails?.stripe_customer_id
        ) ||
        getStripeCustomerId(
          paymentDetails?.stripeCustomerId
        ) ||
        getStripeCustomerId(
          paymentDetails?.customerId
        ) ||
        getStripeCustomerId(
          paymentDetails?.customer_id
        ) ||
        customerId;

      const paymentReceiptEmail =
        getDisplayMessage(
          paymentDetails?.receiptEmail ||
          paymentDetails?.receipt_email ||
          receiptEmail,
          ''
        ) || undefined;

      if (!stripeCustomerId) {
        console.error(
          'Stripe customer ID could not be resolved.',
          {
            hasCurrentUser: Boolean(currentUser),

            hasStripeCustomer:
              Boolean(currentUser?.stripe_customer),

            availableStripeCustomerKeys:
              currentUser?.stripe_customer &&
              typeof currentUser.stripe_customer === 'object'
                ? Object.keys(currentUser.stripe_customer)
                : [],
          }
        );

        throw new Error(
          tSafe(
            'stripe_customer_missing',
            'Your payment profile could not be found. Please check your payment settings and try again.'
          )
        );
      }

      /*
       * Preserve the existing createReplacementPaymentIntent payload
       * structure, but use the correctly resolved Stripe customer ID.
       */
      const payload = {
        amount,

        currency: String(
          paymentDetails?.currency || 'USD'
        ).toLowerCase(),

        customerId: stripeCustomerId,

        receiptEmail: paymentReceiptEmail,

        metadata: {
          scheduleId: String(scheduleId),

          requestId: String(replacementRequestId),
        },
      };

      console.log(
        'Starting replacement payment:',
        {
          scheduleId,
          replacementRequestId,
          source,
          amount,
          currency: payload.currency,
          hasStripeCustomerId: Boolean(stripeCustomerId),
        }
      );

      const response =
        await userService.createReplacementPaymentIntent(
          payload
        );

      const responseData =
        unwrapResponse(response);

      const secret =
        responseData?.clientSecret ||
        responseData?.client_secret ||
        responseData?.paymentIntent?.client_secret ||
        responseData?.payment_intent?.client_secret ||
        null;

      const intentId =
        responseData?.paymentIntentId ||
        responseData?.payment_intent_id ||
        responseData?.paymentIntent?.id ||
        responseData?.payment_intent?.id ||
        null;

      if (!secret) {
        const serviceError =
          responseData?.detail ||
          responseData?.message;

        throw new Error(
          getDisplayMessage(
            serviceError,
            tSafe(
              'payment_intent_secret_missing',
              'The payment service did not return the information required to continue. Please try again.'
            )
          )
        );
      }

      if (mountedRef.current) {
        setClientSecret(secret);

        setPaymentIntentId(intentId);
      }
    } catch (error) {
      console.log(
        'Replacement payment error:',
        error?.response?.data || error
      );

      const errorMessage =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message;

      const message =
        getDisplayMessage(
          errorMessage,
          tSafe(
            'replacement_payment_error',
            'Unable to start the replacement payment. Please try again.'
          )
        );

      if (mountedRef.current) {
        Alert.alert(
          tSafe(
            'payment_error',
            'Payment Error'
          ),
          message
        );
      }
    } finally {
      paymentStartingRef.current = false;

      if (mountedRef.current) {
        setPaymentLoading(false);
      }
    }
  }, [
    acceptedPolicy,
    scheduleId,
    replacementRequestId,
    requestId,
    paymentDetails,
    currentUser,
    customerId,
    receiptEmail,
    checkReplacementWorkflow,
    navigateToHostDashboard,
  ]);

  /* ----------------------------- retry loading ----------------------------- */

  const handleRetry = useCallback(() => {
    redirectingRef.current = false;

    setScreenError(null);

    setClientSecret(null);

    setPaymentIntentId(null);

    fetchPaymentDetails();
  }, [
    fetchPaymentDetails,
  ]);

  /* ------------------------------ formatting ------------------------------- */

  const formatAmount = useCallback((amount) => {
    const value = Number(amount);

    if (!Number.isFinite(value)) {
      return '0.00';
    }

    return value.toFixed(2);
  }, []);

  const displayDate = getDisplayMessage(
    paymentDetails?.cleaningDate ||
    newCleaningDate ||
    oldCleaningDate,
    tSafe(
      'date_not_available',
      'Not available'
    )
  );

  const displayTime = getDisplayMessage(
    paymentDetails?.cleaningTime ||
    cleaningTime,
    tSafe(
      'time_not_available',
      'Not available'
    )
  );

  const displayProperty = getDisplayMessage(
    paymentDetails?.propertyName ||
    propertyName,
    tSafe(
      'property_not_available',
      'Property not available'
    )
  );

  const displayCleaner = getDisplayMessage(
    paymentDetails?.replacementCleaner ||
    cleanerName,
    tSafe(
      'cleaner_not_available',
      'Replacement cleaner'
    )
  );

  const displayGroup = formatGroupName(
    paymentDetails?.group ||
    group
  );

  const displayOriginalCleaner =
    getDisplayMessage(
      paymentDetails?.originalCleaner ||
      replacedCleanerName,
      ''
    );

  const displayOldCleaningDate =
    getDisplayMessage(
      paymentDetails?.oldCleaningDate ||
      paymentDetails?.old_cleaning_date ||
      oldCleaningDate,
      ''
    );

  const hostAdditionalCharge =
    getHostAdditionalCharge(paymentDetails);

  const paymentSource =
    getPaymentSource(paymentDetails);

  /* ------------------------------- loading UI ------------------------------ */

  if (loading) {
    return (
      <SafeAreaView
        style={styles.container}
      >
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

        <View
          style={styles.centerContainer}
        >
          <ActivityIndicator
            size="large"
            color={theme.brand.primary}
          />

          <AppTextFallback
            theme={theme}
            style={styles.loadingText}
          >
            {tSafe(
              'loading_replacement_payment',
              'Loading replacement details...'
            )}
          </AppTextFallback>
        </View>
      </SafeAreaView>
    );
  }

  /* -------------------------- processing completion ------------------------ */

  if (
    replacementCompleted ||
    paymentProcessing
  ) {
    return (
      <SafeAreaView
        style={styles.container}
      >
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

        <View
          style={styles.centerContainer}
        >
          <View
            style={[
              styles.statusIconContainer,
              {
                backgroundColor:
                  replacementCompleted
                    ? theme.status.success + '18'
                    : theme.brand.primary + '18',
              },
            ]}
          >
            <MaterialCommunityIcons
              name={
                replacementCompleted
                  ? 'check-circle-outline'
                  : 'progress-clock'
              }
              size={56}
              color={
                replacementCompleted
                  ? theme.status.success
                  : theme.brand.primary
              }
            />
          </View>

          <AppTextFallback
            theme={theme}
            style={styles.statusTitle}
          >
            {replacementCompleted
              ? tSafe(
                  'replacement_completed',
                  'Replacement Completed'
                )
              : tSafe(
                  'replacement_processing',
                  'Replacement Processing'
                )}
          </AppTextFallback>

          <AppTextFallback
            theme={theme}
            style={styles.statusDescription}
          >
            {replacementCompleted
              ? tSafe(
                  'replacement_completed_message',
                  'Your replacement cleaner has been assigned successfully.'
                )
              : tSafe(
                  'replacement_processing_message',
                  'Please wait while we confirm the replacement assignment.'
                )}
          </AppTextFallback>

          {paymentProcessing && (
            <ActivityIndicator
              size="large"
              color={theme.brand.primary}
              style={styles.processingIndicator}
            />
          )}

          <Button
            mode="contained"
            onPress={
              navigateToHostDashboard
            }
            style={styles.primaryButton}
            contentStyle={
              styles.buttonContent
            }
            buttonColor={
              theme.brand.primary
            }
            textColor={
              theme.text.inverse
            }
          >
            {tSafe(
              'go_to_dashboard',
              'Go to Dashboard'
            )}
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  /* -------------------------------- main UI -------------------------------- */

  return (
    <SafeAreaView
      style={styles.container}
    >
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

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={
          styles.scrollContent
        }
        showsVerticalScrollIndicator={false}
      >
        {/* -------------------------------- heading ------------------------------- */}

        <View
          style={styles.header}
        >
          <View
            style={styles.headerIcon}
          >
            <MaterialCommunityIcons
              name="account-switch-outline"
              size={28}
              color={theme.brand.primary}
            />
          </View>

          <AppTextFallback
            theme={theme}
            style={styles.title}
          >
            {tSafe(
              'replacement_payment_title',
              'Replacement Cleaner'
            )}
          </AppTextFallback>

          <AppTextFallback
            theme={theme}
            style={styles.subtitle}
          >
            {tSafe(
              'replacement_payment_subtitle',
              'Review the replacement details before continuing.'
            )}
          </AppTextFallback>
        </View>

        {/* ------------------------------- error --------------------------------- */}

        {!!screenError && (
          <Card
            style={styles.errorCard}
            mode="outlined"
          >
            <Card.Content>
              <View
                style={styles.messageRow}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={24}
                  color={theme.status.error}
                />

                <View
                  style={styles.messageContent}
                >
                  <AppTextFallback
                    theme={theme}
                    style={styles.errorTitle}
                  >
                    {tSafe(
                      'attention_required',
                      'Attention Required'
                    )}
                  </AppTextFallback>

                  <AppTextFallback
                    theme={theme}
                    style={styles.errorMessage}
                  >
                    {getDisplayMessage(
                      screenError,
                      ''
                    )}
                  </AppTextFallback>
                </View>
              </View>

              <Button
                mode="outlined"
                onPress={handleRetry}
                style={styles.retryButton}
                textColor={theme.brand.primary}
              >
                {tSafe(
                  'try_again',
                  'Try Again'
                )}
              </Button>
            </Card.Content>
          </Card>
        )}

        {/* ---------------------- Replacement Details ---------------------- */}

        <Card
          style={styles.replacementDetailsCard}
          mode="elevated"
        >
          <Card.Content
            style={styles.replacementDetailsContent}
          >
            {/* Section heading */}

            <View
              style={styles.replacementSectionHeading}
            >
              <View
                style={styles.replacementHeadingIcon}
              >
                <MaterialCommunityIcons
                  name="account-switch-outline"
                  size={24}
                  color={theme.brand.primary}
                />
              </View>

              <View
                style={styles.replacementHeadingText}
              >
                <AppTextFallback
                  theme={theme}
                  style={styles.replacementSectionTitle}
                >
                  {tSafe(
                    'replacement_details',
                    'Replacement Details'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementSectionSubtitle}
                >
                  Your updated cleaning arrangement
                </AppTextFallback>
              </View>
            </View>

            {/* Replacement cleaner profile */}

            <View
              style={styles.replacementCleanerCard}
            >
              <View
                style={styles.replacementCleanerAvatar}
              >
                <MaterialCommunityIcons
                  name="account-check-outline"
                  size={32}
                  color={theme.brand.primary}
                />
              </View>

              <View
                style={styles.replacementCleanerInfo}
              >
                <AppTextFallback
                  theme={theme}
                  style={styles.replacementFieldLabel}
                >
                  {tSafe(
                    'replacement_cleaner',
                    'Replacement Cleaner'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementCleanerName}
                >
                  {displayCleaner}
                </AppTextFallback>

                {!!displayGroup && (
                  <View
                    style={styles.replacementGroupBadge}
                  >
                    <MaterialCommunityIcons
                      name="account-group-outline"
                      size={14}
                      color={theme.brand.primary}
                    />

                    <AppTextFallback
                      theme={theme}
                      style={styles.replacementGroupText}
                    >
                      {displayGroup}
                    </AppTextFallback>
                  </View>
                )}
              </View>

              <MaterialCommunityIcons
                name="check-circle"
                size={22}
                color={theme.status.success}
              />
            </View>

            {/* Property information */}

            <View
              style={styles.replacementPropertyCard}
            >
              <View
                style={styles.replacementPropertyIcon}
              >
                <MaterialCommunityIcons
                  name="home-outline"
                  size={22}
                  color={theme.brand.primary}
                />
              </View>

              <View
                style={styles.replacementPropertyInfo}
              >
                <AppTextFallback
                  theme={theme}
                  style={styles.replacementFieldLabel}
                >
                  {tSafe(
                    'property',
                    'Property'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementPropertyName}
                >
                  {displayProperty}
                </AppTextFallback>
              </View>
            </View>

            {/* Cleaning date and time */}

            <View
              style={styles.replacementScheduleRow}
            >
              <View
                style={styles.replacementScheduleTile}
              >
                <View
                  style={styles.replacementScheduleIcon}
                >
                  <MaterialCommunityIcons
                    name="calendar-month-outline"
                    size={21}
                    color={theme.brand.primary}
                  />
                </View>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementFieldLabel}
                >
                  {tSafe(
                    'cleaning_date',
                    'Cleaning Date'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementScheduleValue}
                >
                  {displayDate}
                </AppTextFallback>
              </View>

              <View
                style={styles.replacementScheduleTile}
              >
                <View
                  style={styles.replacementScheduleIcon}
                >
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={21}
                    color={theme.brand.primary}
                  />
                </View>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementFieldLabel}
                >
                  {tSafe(
                    'cleaning_time',
                    'Cleaning Time'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementScheduleValue}
                >
                  {displayTime}
                </AppTextFallback>
              </View>
            </View>

            {/* Original cleaner */}

            {!!displayOriginalCleaner && (
              <View
                style={styles.replacementOriginalCleaner}
              >
                <MaterialCommunityIcons
                  name="account-arrow-left-outline"
                  size={20}
                  color={theme.text.secondary}
                />

                <View
                  style={styles.replacementOriginalCleanerInfo}
                >
                  <AppTextFallback
                    theme={theme}
                    style={styles.replacementFieldLabel}
                  >
                    {tSafe(
                      'original_cleaner',
                      'Original Cleaner'
                    )}
                  </AppTextFallback>

                  <AppTextFallback
                    theme={theme}
                    style={styles.replacementOriginalCleanerName}
                  >
                    {displayOriginalCleaner}
                  </AppTextFallback>
                </View>
              </View>
            )}

            {/* Previous cleaning date */}

            {!!displayOldCleaningDate && (
              <View
                style={styles.replacementPreviousDate}
              >
                <MaterialCommunityIcons
                  name="calendar-arrow-right"
                  size={19}
                  color={theme.text.secondary}
                />

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementPreviousDateLabel}
                >
                  {tSafe(
                    'previous_cleaning_date',
                    'Previous Cleaning Date'
                  )}
                </AppTextFallback>

                <AppTextFallback
                  theme={theme}
                  style={styles.replacementPreviousDateValue}
                >
                  {displayOldCleaningDate}
                </AppTextFallback>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* ---------------------------- payment details -------------------------- */}

        <Card
          style={styles.card}
          mode="elevated"
        >
          <Card.Content>
            <View
              style={styles.sectionHeading}
            >
              <MaterialCommunityIcons
                name="credit-card-outline"
                size={22}
                color={theme.brand.primary}
              />

              <AppTextFallback
                theme={theme}
                style={styles.sectionTitle}
              >
                {tSafe(
                  'payment_summary',
                  'Payment Summary'
                )}
              </AppTextFallback>
            </View>

            <Divider
              style={styles.divider}
            />

            <View
              style={styles.amountRow}
            >
              <AppTextFallback
                theme={theme}
                style={styles.amountLabel}
              >
                {tSafe(
                  'replacement_additional_charge',
                  'Additional Payment'
                )}
              </AppTextFallback>

              <AppTextFallback
                theme={theme}
                style={styles.amountValue}
              >
                {getDisplayMessage(
                  currentUser?.location?.currency_symbol, '$'
                )}
                {hostAdditionalCharge === null
                  ? '—'
                  : formatAmount(
                      hostAdditionalCharge
                    )}
              </AppTextFallback>
            </View>

            <AppTextFallback
              theme={theme}
              style={styles.paymentHint}
            >
              {hostAdditionalCharge === 0
                ? tSafe(
                    'no_additional_payment',
                    'No additional payment is required.'
                  )
                : tSafe(
                    'payment_amount_notice',
                    'Only the additional payment displayed above will be processed.'
                  )}
            </AppTextFallback>

            {paymentSource ===
              'cleaner_cancellation' && (
              <View
                style={styles.noChargeNotice}
              >
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={21}
                  color={theme.status.success}
                />

                <AppTextFallback
                  theme={theme}
                  style={styles.noChargeText}
                >
                  {tSafe(
                    'cleaner_cancellation_no_charge',
                    'This replacement follows a cleaner cancellation. No additional host payment is required when the calculated charge is zero.'
                  )}
                </AppTextFallback>
              </View>
            )}
          </Card.Content>
        </Card>

        {/* ----------------------------- policy --------------------------------- */}

        {!screenError && (
          <Card
            style={styles.policyCard}
            mode="outlined"
          >
            <Card.Content>
              <View
                style={styles.policyHeader}
              >
                <MaterialCommunityIcons
                  name="shield-check-outline"
                  size={22}
                  color={theme.brand.primary}
                />

                <AppTextFallback
                  theme={theme}
                  style={styles.policyTitle}
                >
                  {tSafe(
                    'replacement_payment_policy',
                    'Payment Confirmation'
                  )}
                </AppTextFallback>
              </View>

              {/* <TouchableOpacity
                activeOpacity={0.8}
                onPress={() =>
                  setAcceptedPolicy(
                    (previous) => !previous
                  )
                }
                style={styles.checkboxRow}
              >
                <Checkbox
                  status={
                    acceptedPolicy
                      ? 'checked'
                      : 'unchecked'
                  }
                  onPress={() =>
                    setAcceptedPolicy(
                      (previous) => !previous
                    )
                  }
                  color={theme.brand.primary}
                  uncheckedColor={
                    theme.text.secondary
                  }
                />
                

                <View
                  style={styles.policyTextContainer}
                >
                  <AppTextFallback
                    theme={theme}
                    style={styles.policyText}
                  >
                    {tSafe(
                      'replacement_payment_acceptance',
                      'I have reviewed the replacement details and authorize the additional payment shown above, if one is required.'
                    )}
                  </AppTextFallback>
                </View>
              </TouchableOpacity> */}
              
             
              <CustomCheckbox
                checked={acceptedPolicy}
                onPress={() =>
                  setAcceptedPolicy((previous) => !previous)
                }
                label={tSafe(
                  'replacement_payment_acceptance',
                  'I have reviewed the replacement details and authorize the additional payment shown above, if one is required.'
                )}
                color={theme.brand.primary}
                uncheckedColor="#666666"
                textColor={theme.text.primary}
                checkboxSize={20}
                fontSize={14}
              />
            </Card.Content>
          </Card>
        )}

        {/* ---------------------------- payment button --------------------------- */}

        {!screenError &&
          !clientSecret &&
          hostAdditionalCharge !== null &&
          hostAdditionalCharge > 0 && (
            <Button
              mode="contained"
              onPress={handlePayment}
              loading={paymentLoading}
              disabled={
                paymentLoading ||
                !acceptedPolicy
              }
              style={styles.primaryButton}
              contentStyle={
                styles.buttonContent
              }
              buttonColor={
                theme.brand.primary
              }
              textColor={
                theme.text.inverse
              }
              icon="lock-outline"
            >
              {paymentLoading
                ? tSafe(
                    'preparing_payment',
                    'Preparing Payment...'
                  )
                : tSafe(
                    'continue_to_payment',
                    'Continue to Payment'
                  )}
            </Button>
          )}

        {/* ------------------------- Stripe payment UI -------------------------- */}

        {!!clientSecret && (
          <Card
            style={styles.stripeCard}
            mode="outlined"
          >
            <Card.Content>
              <View
                style={styles.sectionHeading}
              >
                <MaterialCommunityIcons
                  name="lock-check-outline"
                  size={22}
                  color={theme.status.success}
                />

                <AppTextFallback
                  theme={theme}
                  style={styles.sectionTitle}
                >
                  {tSafe(
                    'secure_payment',
                    'Secure Payment'
                  )}
                </AppTextFallback>
              </View>

              <AppTextFallback
                theme={theme}
                style={styles.paymentHint}
              >
                {tSafe(
                  'stripe_secure_payment_message',
                  'Complete the payment below to continue.'
                )}
              </AppTextFallback>

              <StripeGroupPaymentButton
                clientSecret={clientSecret}
                paymentIntentId={paymentIntentId}
                amount={hostAdditionalCharge}
                onSuccess={
                  waitForReplacementCompletion
                }
              />
            </Card.Content>
          </Card>
        )}

        {/* ---------------------------- footer action --------------------------- */}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={
            navigateToHostDashboard
          }
          style={styles.cancelAction}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={18}
            color={theme.text.secondary}
          />

          <AppTextFallback
            theme={theme}
            style={styles.cancelActionText}
          >
            {tSafe(
              'return_to_dashboard',
              'Return to Dashboard'
            )}
          </AppTextFallback>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

/* -------------------------------------------------------------------------- */
/*                          Shared display components                         */
/* -------------------------------------------------------------------------- */

const AppTextFallback = ({
  children,
  theme,
  style,
  numberOfLines,
}) => {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          color: theme.text.primary,
        },
        style,
      ]}
    >
      {getDisplayMessage(children, '')}
    </Text>
  );
};

const DetailRow = ({
  theme,
  icon,
  label,
  value,
}) => (
  <View
    style={detailRowStyles.row}
  >
    <View
      style={[
        detailRowStyles.iconContainer,
        {
          backgroundColor:
            theme.surface.selected,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={19}
        color={theme.icon.default}
      />
    </View>

    <View
      style={detailRowStyles.content}
    >
      <AppTextFallback
        theme={theme}
        style={[
          detailRowStyles.label,
          {
            color: theme.text.secondary,
          },
        ]}
      >
        {label}
      </AppTextFallback>

      <AppTextFallback
        theme={theme}
        style={detailRowStyles.value}
      >
        {getDisplayMessage(value, '—')}
      </AppTextFallback>
    </View>
  </View>
);

const detailRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },

  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  content: {
    flex: 1,
  },

  label: {
    fontSize: 12,
    marginBottom: 3,
  },

  value: {
    fontSize: 14,
    fontWeight: '600',
  },
});

/* -------------------------------------------------------------------------- */
/*                                    Styles                                  */
/* -------------------------------------------------------------------------- */

const createStyles = (theme) => {
  const cardShadow = {
    shadowColor:
      theme.shadow?.color || '#000000',

    shadowOffset: {
      width: 0,
      height: 4,
    },

    shadowOpacity:
      theme.shadow?.opacity || 0.06,

    shadowRadius: 12,

    elevation: 2,
  };

  return StyleSheet.create({
    /* -------------------------------- container ------------------------------- */

    container: {
      flex: 1,

      backgroundColor:
        theme.background.default,
    },

    scrollView: {
      flex: 1,
    },

    scrollContent: {
      paddingHorizontal: S.lg,
      paddingTop: S.lg,
      paddingBottom: 48,
    },

    centerContainer: {
      flex: 1,

      alignItems: 'center',
      justifyContent: 'center',

      paddingHorizontal: S.xl,

      backgroundColor:
        theme.background.default,
    },

    /* -------------------------------- loading -------------------------------- */

    loadingText: {
      marginTop: S.lg,

      fontSize: 14,

      color:
        theme.text.secondary,

      textAlign: 'center',
    },

    processingIndicator: {
      marginTop: S.xl,
    },

    /* -------------------------------- header --------------------------------- */

    header: {
      alignItems: 'center',

      marginBottom: S.xl,

      paddingHorizontal: S.sm,
    },

    headerIcon: {
      width: 64,
      height: 64,

      borderRadius: R.lg,

      backgroundColor:
        `${theme.brand.primary}15`,

      alignItems: 'center',
      justifyContent: 'center',

      marginBottom: S.md,
    },

    title: {
      color: theme.text.primary,

      fontSize: 25,
      fontWeight: '800',

      textAlign: 'center',

      letterSpacing: -0.5,
    },

    subtitle: {
      color: theme.text.secondary,

      fontSize: 14,
      lineHeight: 21,

      textAlign: 'center',

      marginTop: S.sm,

      maxWidth: 340,
    },

    /* -------------------------------- cards ---------------------------------- */

    card: {
      marginBottom: S.lg,
      backgroundColor: theme.surface.default,
      borderRadius: R.lg,
      overflow: 'hidden',
      ...cardShadow,
    },

    policyCard: {
      marginBottom: S.lg,

      backgroundColor:
        theme.surface.default,

      borderRadius: R.lg,

      borderColor:
        theme.border.default,
    },

    stripeCard: {
      marginTop: S.lg,
      marginBottom: S.lg,

      backgroundColor:
        theme.surface.default,

      borderRadius: R.lg,

      borderColor:
        theme.border.default,
    },

    /* ------------------------------ section heading -------------------------- */

    sectionHeading: {
      flexDirection: 'row',

      alignItems: 'center',

      marginBottom: S.md,

      paddingVertical: S.xs,
    },

    sectionTitle: {
      marginLeft: S.sm,

      color: theme.text.primary,

      fontSize: 16,
      fontWeight: '700',

      letterSpacing: -0.2,
    },

    divider: {
      backgroundColor:
        theme.border.default,

      marginBottom: S.sm,
    },

    /* ----------------------------- payment amount ---------------------------- */

    amountRow: {
      flexDirection: 'row',

      justifyContent: 'space-between',
      alignItems: 'center',

      gap: S.md,

      paddingVertical: S.md,
    },

    amountLabel: {
      flex: 1,

      fontSize: 14,

      color: theme.text.secondary,
    },

    amountValue: {
      fontSize: 24,

      fontWeight: '800',

      letterSpacing: -0.5,

      color: theme.brand.primary,
    },

    paymentHint: {
      fontSize: 13,

      lineHeight: 20,

      color: theme.text.secondary,

      marginTop: S.sm,
    },

    noChargeNotice: {
      flexDirection: 'row',
      alignItems: 'flex-start',

      gap: S.sm,

      marginTop: S.md,

      padding: S.md,

      borderRadius: R.md,

      backgroundColor:
        `${theme.status.success}12`,
    },

    noChargeText: {
      flex: 1,

      fontSize: 13,

      lineHeight: 19,

      color: theme.text.primary,
    },

    /* -------------------------------- policy --------------------------------- */

    policyHeader: {
      flexDirection: 'row',
      alignItems: 'center',

      marginBottom: S.sm,
    },

    policyTitle: {
      marginLeft: S.sm,

      fontSize: 15,
      fontWeight: '700',

      color: theme.text.primary,
    },

    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',

      marginTop: S.sm,

      marginLeft: -S.sm,
    },

    policyTextContainer: {
      flex: 1,

      paddingTop: 10,
      paddingRight: S.xs,
    },

    policyText: {
      fontSize: 13,

      lineHeight: 20,

      color: theme.text.secondary,
    },

    /* -------------------------------- buttons -------------------------------- */

    primaryButton: {
      marginTop: S.md,
      marginBottom: S.md,

      borderRadius: R.md,

      backgroundColor:
        theme.brand.primary,
    },

    buttonContent: {
      minHeight: 50,

      paddingHorizontal: S.md,
    },

    retryButton: {
      marginTop: S.md,

      borderRadius: R.md,

      borderColor:
        theme.border.default,
    },

    cancelAction: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',

      gap: S.sm,

      paddingVertical: S.lg,

      marginTop: S.xs,
    },

    cancelActionText: {
      fontSize: 14,

      fontWeight: '600',

      color: theme.text.secondary,
    },

    /* -------------------------------- errors --------------------------------- */

    errorCard: {
      marginBottom: S.lg,

      backgroundColor:
        theme.surface.default,

      borderRadius: R.md,

      borderColor:
        `${theme.status.error}60`,
    },

    messageRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',

      gap: S.md,
    },

    messageContent: {
      flex: 1,
    },

    errorTitle: {
      fontSize: 15,

      fontWeight: '700',

      color: theme.status.error,

      marginBottom: S.xs,
    },

    errorMessage: {
      fontSize: 13,

      lineHeight: 20,

      color: theme.text.secondary,
    },

    /* ------------------------------ status screen ---------------------------- */

    statusIconContainer: {
      width: 104,
      height: 104,

      borderRadius: R.pill,

      alignItems: 'center',
      justifyContent: 'center',

      marginBottom: S.xl,
    },

    statusTitle: {
      fontSize: 23,

      fontWeight: '800',

      letterSpacing: -0.4,

      color: theme.text.primary,

      textAlign: 'center',
    },

    statusDescription: {
      marginTop: S.md,

      fontSize: 14,

      lineHeight: 22,

      color: theme.text.secondary,

      textAlign: 'center',

      maxWidth: 340,
    },

    /* ---------------------- Replacement Details redesign ---------------------- */

    replacementDetailsCard: {
      marginBottom: S.lg,
      backgroundColor: theme.surface.default,
      borderRadius: R.lg,
      overflow: 'hidden',
      ...cardShadow,
    },

    replacementDetailsContent: {
      paddingVertical: S.lg,
    },

    replacementSectionHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: S.lg,
    },

    replacementHeadingIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${theme.brand.primary}15`,
    },

    replacementHeadingText: {
      flex: 1,
      marginLeft: S.md,
    },

    replacementSectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
      color: theme.text.primary,
    },

    replacementSectionSubtitle: {
      marginTop: 3,
      fontSize: 12,
      lineHeight: 18,
      color: theme.text.secondary,
    },

    /* Replacement cleaner profile */

    replacementCleanerCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: S.md,
      marginBottom: S.md,
      borderRadius: R.md,
      backgroundColor: `${theme.brand.primary}0D`,
      borderWidth: 1,
      borderColor: `${theme.brand.primary}25`,
    },

    replacementCleanerAvatar: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${theme.brand.primary}18`,
      marginRight: S.md,
    },

    replacementCleanerInfo: {
      flex: 1,
      minWidth: 0,
    },

    replacementCleanerName: {
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '800',
      color: theme.text.primary,
    },

    replacementFieldLabel: {
      fontSize: 11,
      fontWeight: '500',
      letterSpacing: 0.3,
      color: theme.text.secondary,
      marginBottom: 5,
    },

    replacementGroupBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: S.sm,
      paddingVertical: S.xs,
      marginTop: S.sm,
      borderRadius: R.pill,
      backgroundColor: `${theme.brand.primary}15`,
      gap: S.xs,
    },

    replacementGroupText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.brand.primary,
    },

    /* Property card */

    replacementPropertyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: S.md,
      marginBottom: S.md,
      borderRadius: R.md,
      backgroundColor: theme.background.default,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    replacementPropertyIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.selected,
      marginRight: S.md,
    },

    replacementPropertyInfo: {
      flex: 1,
      minWidth: 0,
    },

    replacementPropertyName: {
      fontSize: 14,
      lineHeight: 21,
      fontWeight: '700',
      color: theme.text.primary,
    },

    /* Date and time cards */

    replacementScheduleRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: S.md,
      marginBottom: S.md,
    },

    replacementScheduleTile: {
      flex: 1,
      minWidth: 0,
      padding: S.md,
      borderRadius: R.md,
      backgroundColor: theme.background.default,
      borderWidth: 1,
      borderColor: theme.border.default,
    },

    replacementScheduleIcon: {
      width: 36,
      height: 36,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surface.selected,
      marginBottom: S.md,
    },

    replacementScheduleValue: {
      fontSize: 13,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.text.primary,
    },

    /* Original cleaner */

    replacementOriginalCleaner: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: S.md,
      marginTop: S.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
    },

    replacementOriginalCleanerInfo: {
      flex: 1,
      marginLeft: S.md,
    },

    replacementOriginalCleanerName: {
      fontSize: 13,
      lineHeight: 19,
      fontWeight: '600',
      color: theme.text.primary,
    },

    /* Previous cleaning date */

    replacementPreviousDate: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: S.sm,
      marginTop: S.md,
      paddingTop: S.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
    },

    replacementPreviousDateLabel: {
      flex: 1,
      fontSize: 12,
      color: theme.text.secondary,
    },

    replacementPreviousDateValue: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.text.primary,
    },

    policyCheckboxRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      minHeight: 48,
      paddingVertical: 8,
    },
    
    customCheckbox: {
      width: 24,
      height: 24,
      borderWidth: 2,
      borderColor: '#666666',
      borderRadius: 3,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      flexShrink: 0,
    },
    
    customCheckboxChecked: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    
    customCheckboxTick: {
      color: '#FFFFFF',
      fontSize: 17,
      fontWeight: 'bold',
      lineHeight: 20,
    },
    
    policyCheckboxText: {
      flex: 1,
      flexShrink: 1,
      color: theme.text.primary,
      fontSize: 14,
      lineHeight: 21,
    },
  });
};

export default ReplacementPayment;







