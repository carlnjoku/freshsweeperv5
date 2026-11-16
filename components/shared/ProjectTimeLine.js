// ProjectTimelineBar.js

import React, { useMemo, useState, useEffect } from 'react';

import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import moment from 'moment';

import { useTheme } from '../../theme';

/* ============================================================
   CONSTANTS
============================================================ */

const SCHEDULE_MILESTONES = [
    {
        key: 'published',
        label: 'Published',
        description: 'The job was published and made available for cleaner matching.',
        icon: 'cloud-upload',
        statuses: ['open', 'draft'],
        actions: [
            'created',
            'schedule_created',
            'job_published',
            'publish_schedule',
            'schedule_published',
        ],
    },
    {
        key: 'assigned',
        label: 'Cleaner assigned',
        description: 'A cleaner accepted the cleaning request.',
        icon: 'account-check',
        statuses: ['pending_payment', 'assigned'],
        actions: [
            'cleaner_accepts',
            'cleaner_accepted',
            'cleaner_accepts_request',
        ],
    },
    {
        key: 'payment_confirmed',
        label: 'Payment confirmed',
        description: 'The schedule payment was confirmed.',
        icon: 'credit-card-check',
        statuses: ['payment_confirmed'],
        actions: ['payment_made', 'payment_succeeded'],
    },
    {
        key: 'upcoming',
        label: 'Upcoming',
        description: 'The cleaning is scheduled to take place.',
        icon: 'calendar-clock',
        statuses: ['upcoming'],
        actions: ['schedule_confirmed', 'cleaning_scheduled'],
    },
    {
        key: 'in_progress',
        label: 'Cleaning in progress',
        description: 'The cleaning work is underway.',
        icon: 'broom',
        statuses: ['in_progress'],
        actions: [
            'clock_in',
            'cleaner_clocked_in',
            'start_cleaning',
            'cleaning_started',
        ],
    },
    {
        key: 'pending_review',
        label: 'Work submitted for review',
        description: 'The cleaner submitted the completed work for host review.',
        icon: 'clipboard-check-outline',
        statuses: ['pending_review'],
        actions: ['work_submitted', 'cleaning_completed'],
    },
    {
        key: 'completed',
        label: 'Schedule completed',
        description: 'The schedule reached its explicit completed state.',
        icon: 'check-circle',
        statuses: ['completed'],
        actions: ['schedule_completed'],
    },
];

const STAGES = [
    {
        id: 0,
        title: 'Step 1: Publish Job',
        icon: 'cloud-upload',
        milestoneKeys: ['published'],
    },
    {
        id: 1,
        title: 'Step 2: Assignment & Cleaning',
        icon: 'broom',
        milestoneKeys: [
            'assigned',
            'payment_confirmed',
            'upcoming',
            'in_progress',
        ],
    },
    {
        id: 2,
        title: 'Step 3: Work Review',
        icon: 'clipboard-check-outline',
        milestoneKeys: ['pending_review', 'completed'],
    },
];

const TERMINAL_SCHEDULE_STATUSES = [
    'cancelled',
    'canceled',
    'host_cancelled',
    'host_canceled',
];

const REPLACEMENT_STATUSES = [
    'replacement_required',
    'waiting_for_cleaners',
    'cleaner_available',
    'payment_required',
];

const REPLACEMENT_ACTIONS = [
    'cleaner_cancels',
    'cleaner_cancelled',
    'cleaner_canceled',
    'host_removes_cleaner',
    'replacement_required',
];

const EXCLUDED_ASSIGNMENT_STATUSES = [
    'cancelled',
    'declined',
    'missed',
    'replacement_required',
];

/* ============================================================
   HELPERS
============================================================ */

const normalize = (value) =>
    String(value || '')
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_');

const getTimestamp = (entry) =>
    entry?.timestamp ||
    entry?.created_at ||
    entry?.createdAt ||
    entry?.updated_at ||
    entry?.date ||
    null;

const parseTimestamp = (value) => {
    if (!value) return null;

    const parsed = moment(value);

    return parsed.isValid() ? parsed : null;
};

const formatTimestamp = (value) => {
    const parsed = parseTimestamp(value);

    return parsed
        ? parsed.format('MMM D, YYYY [at] h:mm A')
        : null;
};

const getHistoryAction = (entry) =>
    normalize(
        entry?.action ||
        entry?.event ||
        entry?.type
    );

const getHistoryStatus = (entry) =>
    normalize(
        entry?.status ||
        entry?.new_status ||
        entry?.to_status
    );

const getHistoryNote = (entry) =>
    entry?.note ||
    entry?.message ||
    entry?.description ||
    null;

const getCleanerName = (assignment) => {
    const firstName =
        assignment?.firstname ||
        assignment?.firstName ||
        assignment?.cleaner?.firstname ||
        assignment?.cleaner?.firstName ||
        '';

    const lastName =
        assignment?.lastname ||
        assignment?.lastName ||
        assignment?.cleaner?.lastname ||
        assignment?.cleaner?.lastName ||
        '';

    const fullName = `${firstName} ${lastName}`.trim();

    return fullName || 'Assigned cleaner';
};

const getCleanerId = (assignment) =>
    String(
        assignment?.cleanerId ||
        assignment?.cleaner_id ||
        assignment?.userId ||
        assignment?._id ||
        ''
    );

const getAssignmentStatus = (assignment) =>
    normalize(assignment?.status);

const getAssignmentTimestamp = (assignment, ...keys) => {
    for (const key of keys) {
        if (assignment?.[key]) {
            return assignment[key];
        }
    }

    return null;
};

const isParticipatingAssignment = (assignment) => {
    if (assignment?.participated === false) {
        return false;
    }

    if (assignment?.participated === true) {
        return true;
    }

    const status = getAssignmentStatus(assignment);

    return !EXCLUDED_ASSIGNMENT_STATUSES.includes(status);
};

const getScheduleMilestoneForHistory = (entry) => {
    const action = getHistoryAction(entry);
    const status = getHistoryStatus(entry);

    // Assignment approval is deliberately not a schedule milestone.
    if (
        [
            'host_approved',
            'host_final_approves',
            'automatic_approval',
            'automatic_approved',
            'payment_released',
            'cleaner_approved',
        ].includes(action) ||
        [
            'approved',
            'payment_released',
        ].includes(status)
    ) {
        return null;
    }

    if (action) {
        return (
            SCHEDULE_MILESTONES.find((milestone) =>
                milestone.actions.includes(action)
            ) || null
        );
    }

    return (
        SCHEDULE_MILESTONES.find((milestone) =>
            milestone.statuses.includes(status)
        ) || null
    );
};

const getCurrentScheduleMilestone = (status) => {
    const normalizedStatus = normalize(status);

    return (
        SCHEDULE_MILESTONES.find((milestone) =>
            milestone.key === normalizedStatus ||
            milestone.statuses.includes(normalizedStatus)
        ) || null
    );
};

/* ============================================================
   COMPONENT
============================================================ */

const ProjectTimelineBar = ({
    schedule,

    // Backwards-compatible props.
    currentStatus: currentStatusProp,
    scheduledDate: scheduledDateProp,
    history: historyProp,

    onReviewPress,
    onContactCleaner,
}) => {
    const { theme } = useTheme();

    const currentStatus = normalize(
        schedule?.status || currentStatusProp || ''
    );

    const scheduledDate =
        schedule?.schedule?.cleaning_date ||
        schedule?.cleaning_date ||
        scheduledDateProp ||
        null;

    const history = Array.isArray(schedule?.history)
        ? schedule.history
        : Array.isArray(historyProp)
            ? historyProp
            : [];

    const assignedTo = Array.isArray(schedule?.assignedTo)
        ? schedule.assignedTo
        : [];

    const [expandedStages, setExpandedStages] = useState({
        0: true,
        1: true,
        2: true,
    });

    const [showAllAssignments, setShowAllAssignments] = useState(true);

    /* ========================================================
       THEME
    ======================================================== */

    const colors = useMemo(() => ({
        background: theme.background.default,

        surface: theme.surface.default,
        elevated: theme.surface.elevated,
        selected: theme.surface.selected,

        primary: theme.brand.primary,

        text: theme.text.primary,
        secondaryText: theme.text.secondary,
        mutedText: theme.text.muted,

        border: theme.border.default,

        success: theme.status.success,
        warning: theme.status.warning,
        error: theme.status.error,

        icon: theme.icon.default,
        mutedIcon: theme.icon.muted,

        shadow: theme.shadow.color,
        shadowOpacity: theme.shadow.opacity,
    }), [theme]);

    const styles = useMemo(
        () => createStyles(colors),
        [colors]
    );

    /* ========================================================
       SCHEDULE STATE
    ======================================================== */

    const isCancelled =
        TERMINAL_SCHEDULE_STATUSES.includes(currentStatus);

    const currentMilestone =
        getCurrentScheduleMilestone(currentStatus);

    const currentMilestoneKey =
        currentMilestone?.key || null;

    const normalizedHistory = useMemo(() => {
        return history
            .map((entry, index) => ({
                ...entry,
                originalIndex: index,
                parsedTimestamp: parseTimestamp(
                    getTimestamp(entry)
                ),
            }))
            .sort((a, b) => {
                if (
                    a.parsedTimestamp &&
                    b.parsedTimestamp
                ) {
                    return (
                        a.parsedTimestamp.valueOf() -
                        b.parsedTimestamp.valueOf()
                    );
                }

                return a.originalIndex - b.originalIndex;
            });
    }, [history]);

    const milestoneRecords = useMemo(() => {
        const records = {};

        normalizedHistory.forEach((entry) => {
            const milestone =
                getScheduleMilestoneForHistory(entry);

            if (!milestone) return;

            const timestamp = getTimestamp(entry);
            const existing = records[milestone.key];

            const newDate = parseTimestamp(timestamp);
            const oldDate = parseTimestamp(existing?.timestamp);

            if (
                !existing ||
                (
                    newDate &&
                    (
                        !oldDate ||
                        newDate.isAfter(oldDate)
                    )
                )
            ) {
                records[milestone.key] = {
                    timestamp,
                    note: getHistoryNote(entry),
                    action: getHistoryAction(entry),
                    status: getHistoryStatus(entry),
                };
            }
        });

        return records;
    }, [normalizedHistory]);

    /*
     * Only schedule.status === completed, or an explicit
     * schedule-level completed history entry, can complete
     * the schedule timeline.
     *
     * An assignment being approved does not complete this schedule.
     */

    const explicitlyCompleted =
        currentStatus === 'completed' ||
        currentStatus === 'reviewed';

    const completedHistoryRecord =
        milestoneRecords.completed;

    const scheduleCompleted =
        explicitlyCompleted ||
        Boolean(completedHistoryRecord);

    const milestoneStates = useMemo(() => {
        const states = {};

        const currentIndex = SCHEDULE_MILESTONES.findIndex(
            (item) => item.key === currentMilestoneKey
        );

        const historyIndexes = normalizedHistory
            .map((entry) => {
                const milestone =
                    getScheduleMilestoneForHistory(entry);

                return milestone
                    ? SCHEDULE_MILESTONES.findIndex(
                        (item) => item.key === milestone.key
                    )
                    : -1;
            })
            .filter((index) => index >= 0);

        const furthestHistoryIndex =
            historyIndexes.length
                ? Math.max(...historyIndexes)
                : -1;

        const furthestReachedIndex = Math.max(
            currentIndex,
            furthestHistoryIndex
        );

        SCHEDULE_MILESTONES.forEach((milestone, index) => {
            const record = milestoneRecords[milestone.key];

            let state = 'upcoming';

            if (isCancelled) {
                state = record ? 'completed' : 'upcoming';
            } else if (milestone.key === 'completed') {
                state = scheduleCompleted
                    ? 'completed'
                    : 'upcoming';
            } else if (record) {
                state = 'completed';
            } else if (
                milestone.key === currentMilestoneKey
            ) {
                state = 'active';
            } else if (
                index < furthestReachedIndex
            ) {
                state = 'completed';
            }

            if (
                milestone.key === currentMilestoneKey &&
                !isCancelled &&
                !scheduleCompleted
            ) {
                state = 'active';
            }

            states[milestone.key] = {
                state,
                record,
                inferred: (
                    state === 'completed' &&
                    !record
                ),
            };
        });

        return states;
    }, [
        currentMilestoneKey,
        milestoneRecords,
        normalizedHistory,
        isCancelled,
        scheduleCompleted,
    ]);

    /* ========================================================
       SCHEDULE PROGRESS
    ======================================================== */

    const progressPercent = useMemo(() => {
        if (isCancelled) return 0;

        if (scheduleCompleted) return 100;

        const progress = {
            published: 10,
            assigned: 25,
            payment_confirmed: 35,
            upcoming: 45,
            in_progress: 65,
            pending_review: 80,
        };

        return progress[currentMilestoneKey] || 0;
    }, [
        isCancelled,
        scheduleCompleted,
        currentMilestoneKey,
    ]);

    /* ========================================================
       ASSIGNMENT LIFECYCLE
    ======================================================== */

    const assignmentSummaries = useMemo(() => {
        return assignedTo.map((assignment, index) => {
            const status = getAssignmentStatus(assignment);

            const participating =
                isParticipatingAssignment(assignment);

            const approvalSource = normalize(
                assignment?.approval_source ||
                assignment?.approvalSource ||
                ''
            );

            const approvedAt = getAssignmentTimestamp(
                assignment,
                'approved_at',
                'approvedAt'
            );

            const rejectedAt = getAssignmentTimestamp(
                assignment,
                'rejected_at',
                'rejectedAt',
                'uncompleted_at',
                'uncompletedAt'
            );

            const rejectedBy = getAssignmentTimestamp(
                assignment,
                'rejected_by',
                'rejectedBy'
            );

            const rejectionReason =
                assignment?.uncompleted_reason ||
                assignment?.uncompletedReason ||
                assignment?.rejection_reason ||
                assignment?.rejectionReason ||
                assignment?.reason ||
                null;

            const paymentReleasedAt = getAssignmentTimestamp(
                assignment,
                'payment_released_at',
                'paymentReleasedAt',
                'payout_released_at',
                'payoutReleasedAt'
            );

            const completedAt = getAssignmentTimestamp(
                assignment,
                'completed_at',
                'completedAt'
            );

            const isRejected =
                status === 'uncompleted' &&
                (
                    normalize(assignment?.rejection_type) === 'host' ||
                    Boolean(rejectedBy) ||
                    Boolean(rejectionReason)
                );

            const isApproved = [
                'approved',
                'payment_released',
                'completed',
            ].includes(status);

            const isPaymentReleased = [
                'payment_released',
                'completed',
            ].includes(status);

            const isCompleted =
                status === 'completed';

            let displayStatus = 'Waiting for work';

            if (!participating) {
                displayStatus = 'Not participating';
            } else if (isRejected) {
                displayStatus = 'Work rejected';
            } else if (isCompleted) {
                displayStatus = 'Completed';
            } else if (status === 'payment_released') {
                displayStatus = 'Payment released';
            } else if (status === 'approved') {
                displayStatus = 'Approved';
            } else if (status === 'pending_review') {
                displayStatus = 'Pending host review';
            } else if (status === 'in_progress') {
                displayStatus = 'Cleaning in progress';
            } else if (status === 'assigned') {
                displayStatus = 'Assigned';
            } else if (status === 'accepted') {
                displayStatus = 'Accepted';
            } else if (status === 'replacement_required') {
                displayStatus = 'Replacement required';
            } else if (status === 'missed') {
                displayStatus = 'Missed';
            } else if (status === 'cancelled') {
                displayStatus = 'Cancelled';
            } else if (status === 'declined') {
                displayStatus = 'Declined';
            }

            return {
                key: `${getCleanerId(assignment) || 'assignment'}-${index}`,
                assignment,
                index,
                cleanerId: getCleanerId(assignment),
                cleanerName: getCleanerName(assignment),
                status,
                participating,
                approvalSource,
                approvedAt,
                rejectedAt,
                rejectedBy,
                rejectionReason,
                paymentReleasedAt,
                completedAt,
                isRejected,
                isApproved,
                isPaymentReleased,
                isCompleted,
                displayStatus,
            };
        });
    }, [assignedTo]);

    const participatingAssignments =
        assignmentSummaries.filter(
            (item) => item.participating
        );

    const assignmentCounts = useMemo(() => {
        return {
            total: assignmentSummaries.length,

            participating: participatingAssignments.length,

            pendingReview: participatingAssignments.filter(
                (item) => item.status === 'pending_review'
            ).length,

            approved: participatingAssignments.filter(
                (item) => item.isApproved
            ).length,

            rejected: participatingAssignments.filter(
                (item) => item.isRejected
            ).length,

            paymentReleased: participatingAssignments.filter(
                (item) => item.isPaymentReleased
            ).length,

            completed: participatingAssignments.filter(
                (item) => item.isCompleted
            ).length,
        };
    }, [
        assignmentSummaries,
        participatingAssignments,
    ]);

    /* ========================================================
       REPLACEMENT LIFECYCLE
    ======================================================== */

    const replacementAssignment = assignedTo.find((item) => (
        Boolean(item?.replacementAssignedAt) ||
        Boolean(item?.replacement_assigned_at) ||
        Boolean(item?.replacementPaymentStatus) ||
        Boolean(item?.replacement_payment_status) ||
        Boolean(item?.replacementSource) ||
        Boolean(item?.replacement_source)
    ));

    const replacementAssignedAt =
        schedule?.replacementAssignedAt ||
        schedule?.replacement_assigned_at ||
        replacementAssignment?.replacementAssignedAt ||
        replacementAssignment?.replacement_assigned_at ||
        null;

    const replacedCleanerId =
        schedule?.replacedCleanerId ||
        schedule?.replaced_cleaner_id ||
        replacementAssignment?.replacedCleanerId ||
        replacementAssignment?.replaced_cleaner_id ||
        null;

    const replacementCleanerId =
        replacementAssignment?.cleanerId ||
        schedule?.replacementCleanerId ||
        schedule?.replacement_cleaner_id ||
        null;

    const replacementPaymentRequired =
        schedule?.replacementPaymentRequired ??
        schedule?.replacement_payment_required ??
        replacementAssignment?.replacementPaymentRequired ??
        replacementAssignment?.replacement_payment_required ??
        null;

    const replacementPaymentStatus = normalize(
        schedule?.replacementPaymentStatus ||
        schedule?.replacement_payment_status ||
        replacementAssignment?.replacementPaymentStatus ||
        replacementAssignment?.replacement_payment_status ||
        ''
    );

    const replacementSource =
        schedule?.replacementSource ||
        schedule?.replacement_source ||
        replacementAssignment?.replacementSource ||
        replacementAssignment?.replacement_source ||
        null;

    const hasReplacementHistory = normalizedHistory.some((entry) => {
        const action = getHistoryAction(entry);
        const status = getHistoryStatus(entry);

        return (
            REPLACEMENT_ACTIONS.includes(action) ||
            REPLACEMENT_STATUSES.includes(status)
        );
    });

    const hasReplacementEvidence =
        Boolean(schedule?.replacement) ||
        Boolean(replacedCleanerId) ||
        Boolean(replacementAssignedAt) ||
        Boolean(schedule?.replacementRequestId) ||
        Boolean(schedule?.replacement_request_id) ||
        hasReplacementHistory ||
        assignedTo.some((item) => (
            Boolean(item?.replacement_required_at) ||
            Boolean(item?.replacementRequiredAt) ||
            REPLACEMENT_STATUSES.includes(
                getAssignmentStatus(item)
            )
        ));

    const isReplacementPaymentPending =
        replacementPaymentRequired === true &&
        ![
            'succeeded',
            'paid',
            'payment_confirmed',
            'not_required',
        ].includes(replacementPaymentStatus);

    const isReplacementAssigned =
        Boolean(replacementAssignedAt) ||
        Boolean(replacedCleanerId) ||
        replacementPaymentStatus === 'not_required' ||
        [
            'succeeded',
            'paid',
            'payment_confirmed',
        ].includes(replacementPaymentStatus);

    const isReplacementCompleted =
        hasReplacementEvidence &&
        isReplacementAssigned &&
        !isCancelled;

    /* ========================================================
       STAGE HELPERS
    ======================================================== */

    const getMilestoneColor = (state) => {
        if (state === 'completed') return colors.success;
        if (state === 'active') return colors.primary;

        return colors.border;
    };

    const getStageState = (stage) => {
        const states = stage.milestoneKeys.map(
            (key) => milestoneStates[key]?.state || 'upcoming'
        );

        if (states.includes('active')) {
            return 'active';
        }

        if (
            states.length > 0 &&
            states.every((state) => state === 'completed')
        ) {
            return 'completed';
        }

        if (states.some((state) => state === 'completed')) {
            return 'active';
        }

        return 'upcoming';
    };

    const toggleStage = (stageIndex) => {
        setExpandedStages((previous) => ({
            ...previous,
            [stageIndex]: !previous[stageIndex],
        }));
    };

    useEffect(() => {
        const activeStage = STAGES.find((stage) =>
            stage.milestoneKeys.includes(currentMilestoneKey)
        );

        if (activeStage) {
            setExpandedStages((previous) => ({
                ...previous,
                [activeStage.id]: true,
            }));
        }
    }, [currentMilestoneKey]);

    /* ========================================================
       SUMMARY
    ======================================================== */

    const getSummaryMessage = () => {
        if (isCancelled) {
            return 'This schedule was cancelled. Check its history for the recorded cancellation details.';
        }

        if (scheduleCompleted) {
            return 'The schedule has reached its explicitly recorded completed state.';
        }

        if (assignmentCounts.pendingReview > 0) {
            return `${assignmentCounts.pendingReview} cleaner assignment(s) are waiting for host review. Review each assignment individually.`;
        }

        if (
            assignmentCounts.approved > 0 &&
            assignmentCounts.completed < assignmentCounts.participating
        ) {
            return 'One or more cleaner assignments have been approved. Payment release and final schedule completion are tracked separately.';
        }

        switch (currentStatus) {
            case 'open':
                return 'The job is open and available for cleaner matching.';

            case 'pending_payment':
                return 'A cleaner has accepted the request. Payment is still pending.';

            case 'payment_confirmed':
                return 'Payment has been confirmed. Check the scheduled cleaning details.';

            case 'upcoming':
                return 'Your cleaner is expected on the scheduled date.';

            case 'in_progress':
                return 'Cleaning is in progress.';

            case 'pending_review':
                return 'Work has been submitted. Review the cleaner assignments and approve or reject each one individually.';

            case 'uncompleted':
                return 'The schedule is marked uncompleted. Check the individual cleaner assignments for their outcomes.';

            default:
                return 'Follow the recorded schedule history and individual cleaner assignments to track this job.';
        }
    };

    /* ========================================================
       BANNERS
    ======================================================== */

    const renderCancellationBanner = () => {
        if (!isCancelled) return null;

        return (
            <View style={styles.cancellationBanner}>
                <MaterialCommunityIcons
                    name="cancel"
                    size={22}
                    color={colors.error}
                />

                <View style={styles.bannerContent}>
                    <Text style={styles.cancellationTitle}>
                        Schedule cancelled
                    </Text>

                    <Text style={styles.cancellationDescription}>
                        This schedule ended through cancellation.
                        Later cleaning and review milestones are not
                        treated as completed.
                    </Text>
                </View>
            </View>
        );
    };

    const renderReplacementBanner = () => {
        if (!hasReplacementEvidence || isCancelled) {
            return null;
        }

        let title = 'Cleaner replacement required';
        let description =
            'The original cleaner is no longer assigned. A replacement cleaner is being arranged.';
        let icon = 'account-switch-outline';
        let bannerColor = colors.warning;

        if (isReplacementPaymentPending) {
            title = 'Replacement payment pending';
            description =
                'A replacement cleaner has been selected. The additional payment must be completed before the replacement process is finalized.';
            icon = 'credit-card-clock-outline';
        } else if (isReplacementCompleted) {
            title = 'Replacement successfully assigned';
            description =
                replacementPaymentRequired === false ||
                replacementPaymentStatus === 'not_required'
                    ? 'The replacement cleaner has been assigned successfully. No additional payment was required.'
                    : 'The replacement cleaner has been assigned successfully and the replacement payment process has been completed.';

            icon = 'account-check';
            bannerColor = colors.success;
        }

        return (
            <View
                style={[
                    styles.replacementBanner,
                    { borderColor: bannerColor },
                ]}
            >
                <MaterialCommunityIcons
                    name={icon}
                    size={22}
                    color={bannerColor}
                />

                <View style={styles.bannerContent}>
                    <Text
                        style={[
                            styles.replacementTitle,
                            { color: bannerColor },
                        ]}
                    >
                        {title}
                    </Text>

                    <Text style={styles.replacementDescription}>
                        {description}
                    </Text>

                    {replacementCleanerId && (
                        <Text style={styles.replacementDescription}>
                            Replacement cleaner ID: {replacementCleanerId}
                        </Text>
                    )}

                    {replacementAssignedAt && (
                        <Text style={styles.replacementDescription}>
                            Assigned: {formatTimestamp(replacementAssignedAt)}
                        </Text>
                    )}

                    {replacementSource && (
                        <Text style={styles.replacementDescription}>
                            Source: {String(replacementSource).replace(/_/g, ' ')}
                        </Text>
                    )}
                </View>
            </View>
        );
    };

    /* ========================================================
       SCHEDULE MILESTONE RENDERER
    ======================================================== */

    const renderMilestone = (milestone, index, stage) => {
        const milestoneState =
            milestoneStates[milestone.key] || {};

        const state = milestoneState.state || 'upcoming';

        const isActive = state === 'active';
        const isCompleted = state === 'completed';

        const milestoneColor = getMilestoneColor(state);

        const eventTimestamp = milestoneState.record?.timestamp
            ? formatTimestamp(milestoneState.record.timestamp)
            : null;

        const displayNote = milestoneState.record?.note;

        return (
            <View
                key={milestone.key}
                style={styles.milestoneRow}
            >
                <View style={styles.milestoneIndicator}>
                    <View
                        style={[
                            styles.milestoneCircle,
                            {
                                borderColor: milestoneColor,
                                backgroundColor: isCompleted
                                    ? milestoneColor
                                    : isActive
                                        ? colors.selected
                                        : colors.surface,
                            },
                        ]}
                    >
                        {isCompleted ? (
                            <MaterialCommunityIcons
                                name="check"
                                size={13}
                                color="#FFFFFF"
                            />
                        ) : (
                            <MaterialCommunityIcons
                                name={milestone.icon}
                                size={12}
                                color={milestoneColor}
                            />
                        )}
                    </View>

                    {index < stage.milestoneKeys.length - 1 && (
                        <View
                            style={[
                                styles.milestoneLine,
                                {
                                    backgroundColor: isCompleted
                                        ? colors.success
                                        : colors.border,
                                },
                            ]}
                        />
                    )}
                </View>

                <View style={styles.milestoneContent}>
                    <View style={styles.milestoneTitleRow}>
                        <Text
                            style={[
                                styles.milestoneTitle,
                                {
                                    color: isActive
                                        ? colors.primary
                                        : isCompleted
                                            ? colors.text
                                            : colors.mutedText,
                                    fontWeight:
                                        isActive || isCompleted
                                            ? '600'
                                            : '400',
                                },
                            ]}
                        >
                            {milestone.label}
                        </Text>

                        {isActive && !isCancelled && (
                            <View
                                style={[
                                    styles.stateBadge,
                                    styles.activeStateBadge,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.stateBadgeText,
                                        { color: colors.primary },
                                    ]}
                                >
                                    Current
                                </Text>
                            </View>
                        )}

                        {isCompleted && (
                            <View
                                style={[
                                    styles.stateBadge,
                                    styles.completedStateBadge,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.stateBadgeText,
                                        { color: colors.success },
                                    ]}
                                >
                                    Recorded
                                </Text>
                            </View>
                        )}
                    </View>

                    <Text style={styles.milestoneDescription}>
                        {milestone.description}
                    </Text>

                    {milestone.key === 'upcoming' && scheduledDate && (
                        <View style={styles.timestampRow}>
                            <MaterialCommunityIcons
                                name="calendar"
                                size={13}
                                color={colors.secondaryText}
                            />

                            <Text style={styles.timestampText}>
                                {moment(
                                    scheduledDate,
                                    'YYYY-MM-DD',
                                    true
                                ).isValid()
                                    ? moment(
                                        scheduledDate,
                                        'YYYY-MM-DD'
                                    ).format('MMM D, YYYY')
                                    : scheduledDate}
                            </Text>
                        </View>
                    )}

                    {eventTimestamp && (
                        <View style={styles.timestampRow}>
                            <MaterialCommunityIcons
                                name="clock-outline"
                                size={13}
                                color={colors.secondaryText}
                            />

                            <Text style={styles.timestampText}>
                                {eventTimestamp}
                            </Text>
                        </View>
                    )}

                    {milestoneState.inferred && (
                        <Text style={styles.inferredText}>
                            Reached according to the current schedule status;
                            no matching timestamp was found in history.
                        </Text>
                    )}

                    {displayNote && (
                        <View style={styles.noteContainer}>
                            <Text style={styles.noteText}>
                                {displayNote}
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        );
    };

    /* ========================================================
       ASSIGNMENT STATUS COLORS
    ======================================================== */

    const getAssignmentColor = (item) => {
        if (item.isRejected) return colors.error;
        if (item.isCompleted || item.isPaymentReleased) {
            return colors.success;
        }
        if (item.isApproved) return colors.success;

        if (
            item.status === 'pending_review' ||
            item.status === 'in_progress'
        ) {
            return colors.primary;
        }

        if (
            item.status === 'replacement_required' ||
            item.status === 'missed'
        ) {
            return colors.warning;
        }

        return colors.mutedText;
    };

    const getAssignmentIcon = (item) => {
        if (item.isRejected) return 'close-circle';
        if (item.isCompleted) return 'check-circle';
        if (item.isPaymentReleased) return 'cash-check';
        if (item.isApproved) return 'check-decagram';

        if (item.status === 'pending_review') {
            return 'clipboard-check-outline';
        }

        if (item.status === 'in_progress') return 'broom';

        if (item.status === 'replacement_required') {
            return 'account-switch-outline';
        }

        return 'account-circle-outline';
    };

    /* ========================================================
       ASSIGNMENT TIMELINE RENDERER
    ======================================================== */

    const renderAssignment = (item) => {
        const color = getAssignmentColor(item);

        return (
            <View
                key={item.key}
                style={styles.assignmentCard}
            >
                <View style={styles.assignmentHeader}>
                    <View
                        style={[
                            styles.assignmentIcon,
                            { backgroundColor: colors.elevated },
                        ]}
                    >
                        <MaterialCommunityIcons
                            name={getAssignmentIcon(item)}
                            size={21}
                            color={color}
                        />
                    </View>

                    <View style={styles.assignmentHeaderContent}>
                        <Text style={styles.assignmentName}>
                            {item.cleanerName}
                        </Text>

                        <Text
                            style={[
                                styles.assignmentStatus,
                                { color },
                            ]}
                        >
                            {item.displayStatus}
                        </Text>

                        {item.cleanerId ? (
                            <Text style={styles.assignmentId}>
                                Cleaner ID: {item.cleanerId}
                            </Text>
                        ) : null}
                    </View>
                </View>

                {!item.participating && (
                    <View style={styles.assignmentNotice}>
                        <Text style={styles.assignmentNoticeText}>
                            This assignment is excluded from the work approval
                            and completion lifecycle.
                        </Text>
                    </View>
                )}

                {item.participating && (
                    <View style={styles.assignmentLifecycle}>
                        <View style={styles.assignmentLifecycleRow}>
                            <MaterialCommunityIcons
                                name="clipboard-check-outline"
                                size={16}
                                color={
                                    item.status === 'pending_review' ||
                                    item.isApproved ||
                                    item.isRejected
                                        ? color
                                        : colors.mutedIcon
                                }
                            />

                            <View style={styles.assignmentLifecycleContent}>
                                <Text style={styles.assignmentLifecycleTitle}>
                                    Work review
                                </Text>

                                <Text style={styles.assignmentLifecycleText}>
                                    {item.isRejected
                                        ? 'The host rejected this cleaner’s submitted work.'
                                        : item.isApproved
                                            ? 'This cleaner’s work was approved.'
                                            : item.status === 'pending_review'
                                                ? 'Work was submitted and is awaiting host review.'
                                                : 'Work has not yet been submitted for review.'}
                                </Text>

                                {item.isApproved && item.approvalSource && (
                                    <Text style={styles.assignmentMetadata}>
                                        Approval: {
                                            item.approvalSource === 'automatic'
                                                ? 'Automatic approval (72-hour rule)'
                                                : item.approvalSource === 'manual'
                                                    ? 'Host manual approval'
                                                    : item.approvalSource.replace(/_/g, ' ')
                                        }
                                    </Text>
                                )}

                                {item.approvedAt && (
                                    <Text style={styles.assignmentMetadata}>
                                        Approved: {formatTimestamp(item.approvedAt)}
                                    </Text>
                                )}

                                {item.isRejected && item.rejectedAt && (
                                    <Text style={styles.assignmentMetadata}>
                                        Rejected: {formatTimestamp(item.rejectedAt)}
                                    </Text>
                                )}

                                {item.isRejected && item.rejectedBy && (
                                    <Text style={styles.assignmentMetadata}>
                                        Rejected by: {String(item.rejectedBy)}
                                    </Text>
                                )}

                                {item.isRejected && item.rejectionReason && (
                                    <View style={styles.rejectionReason}>
                                        <Text style={styles.rejectionReasonTitle}>
                                            Rejection reason
                                        </Text>

                                        <Text style={styles.rejectionReasonText}>
                                            {String(item.rejectionReason)}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>

                        <View style={styles.assignmentLifecycleRow}>
                            <MaterialCommunityIcons
                                name="cash-check"
                                size={16}
                                color={
                                    item.isPaymentReleased
                                        ? colors.success
                                        : colors.mutedIcon
                                }
                            />

                            <View style={styles.assignmentLifecycleContent}>
                                <Text style={styles.assignmentLifecycleTitle}>
                                    Payment release
                                </Text>

                                <Text style={styles.assignmentLifecycleText}>
                                    {item.isCompleted || item.isPaymentReleased
                                        ? 'Payment release is recorded for this assignment.'
                                        : item.isApproved
                                            ? 'Work is approved. Payment release is tracked separately.'
                                            : 'Payment has not reached the release stage.'}
                                </Text>

                                {item.paymentReleasedAt && (
                                    <Text style={styles.assignmentMetadata}>
                                        Released: {formatTimestamp(item.paymentReleasedAt)}
                                    </Text>
                                )}
                            </View>
                        </View>

                        <View style={styles.assignmentLifecycleRow}>
                            <MaterialCommunityIcons
                                name="check-circle-outline"
                                size={16}
                                color={
                                    item.isCompleted
                                        ? colors.success
                                        : colors.mutedIcon
                                }
                            />

                            <View style={styles.assignmentLifecycleContent}>
                                <Text style={styles.assignmentLifecycleTitle}>
                                    Assignment completion
                                </Text>

                                <Text style={styles.assignmentLifecycleText}>
                                    {item.isCompleted
                                        ? 'This cleaner assignment is completed.'
                                        : item.isRejected
                                            ? 'This assignment was rejected and remains uncompleted.'
                                            : 'This assignment has not yet reached completed.'}
                                </Text>

                                {item.completedAt && (
                                    <Text style={styles.assignmentMetadata}>
                                        Completed: {formatTimestamp(item.completedAt)}
                                    </Text>
                                )}
                            </View>
                        </View>
                    </View>
                )}
            </View>
        );
    };

    /* ========================================================
       ACTION BUTTONS
    ======================================================== */

    const renderActionButton = () => {
        /*
         * Review is offered when the schedule is awaiting review
         * OR at least one individual assignment is pending_review.
         */
        const hasPendingReview =
            currentStatus === 'pending_review' ||
            assignmentCounts.pendingReview > 0;

        if (hasPendingReview && onReviewPress) {
            return (
                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={onReviewPress}
                    activeOpacity={0.8}
                >
                    <Text style={styles.actionButtonText}>
                        Review Cleaning
                    </Text>

                    <MaterialCommunityIcons
                        name="arrow-right"
                        size={18}
                        color="#FFFFFF"
                    />
                </TouchableOpacity>
            );
        }

        if (
            [
                'disapproved',
                'revision_needed',
            ].includes(currentStatus) &&
            onContactCleaner
        ) {
            return (
                <TouchableOpacity
                    style={styles.outlineButton}
                    onPress={onContactCleaner}
                    activeOpacity={0.8}
                >
                    <Text style={styles.outlineButtonText}>
                        Contact Cleaner
                    </Text>

                    <MaterialCommunityIcons
                        name="chat"
                        size={18}
                        color={colors.primary}
                    />
                </TouchableOpacity>
            );
        }

        return null;
    };

    /* ========================================================
       MAIN RENDER
    ======================================================== */

    return (
        <View style={styles.container}>
            {/* SCHEDULE PROGRESS */}

            <View style={styles.progressSection}>
                <View style={styles.progressLabels}>
                    <Text style={styles.progressLabel}>
                        Schedule Progress
                    </Text>

                    <Text
                        style={[
                            styles.progressPercent,
                            isCancelled && { color: colors.error },
                        ]}
                    >
                        {isCancelled
                            ? 'Cancelled'
                            : `${progressPercent}%`}
                    </Text>
                </View>

                <View style={styles.progressTrack}>
                    <View
                        style={[
                            styles.progressFill,
                            {
                                width: `${progressPercent}%`,
                                backgroundColor: isCancelled
                                    ? colors.error
                                    : colors.primary,
                            },
                        ]}
                    />
                </View>
            </View>

            {renderCancellationBanner()}
            {renderReplacementBanner()}

            {/* SCHEDULE LIFECYCLE */}

            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                    Schedule Lifecycle
                </Text>

                <Text style={styles.sectionSubtitle}>
                    Overall booking progress
                </Text>
            </View>

            {STAGES.map((stage) => {
                const stageState = getStageState(stage);
                const isExpanded = expandedStages[stage.id];
                const canCollapse = stage.id !== 0;

                return (
                    <View
                        key={stage.id}
                        style={[
                            styles.stageCard,
                            stageState === 'active' &&
                                styles.activeStageCard,
                        ]}
                    >
                        <TouchableOpacity
                            activeOpacity={canCollapse ? 0.7 : 1}
                            onPress={() => {
                                if (canCollapse) {
                                    toggleStage(stage.id);
                                }
                            }}
                            disabled={!canCollapse}
                            accessibilityRole={
                                canCollapse ? 'button' : undefined
                            }
                            accessibilityState={
                                canCollapse
                                    ? { expanded: isExpanded }
                                    : undefined
                            }
                        >
                            <View style={styles.stageHeader}>
                                <View
                                    style={[
                                        styles.stageIcon,
                                        {
                                            backgroundColor:
                                                getMilestoneColor(stageState),
                                        },
                                    ]}
                                >
                                    <MaterialCommunityIcons
                                        name={stage.icon}
                                        size={21}
                                        color="#FFFFFF"
                                    />
                                </View>

                                <View style={styles.stageTitleContainer}>
                                    <Text style={styles.stageTitle}>
                                        {stage.title}
                                    </Text>

                                    <View style={styles.stageHeaderRight}>
                                        {stageState === 'completed' && (
                                            <MaterialCommunityIcons
                                                name="check-circle"
                                                size={18}
                                                color={colors.success}
                                            />
                                        )}

                                        {stageState === 'active' && (
                                            <Text
                                                style={[
                                                    styles.stageStateText,
                                                    { color: colors.primary },
                                                ]}
                                            >
                                                Active
                                            </Text>
                                        )}

                                        {canCollapse && (
                                            <MaterialCommunityIcons
                                                name={
                                                    isExpanded
                                                        ? 'chevron-up'
                                                        : 'chevron-down'
                                                }
                                                size={22}
                                                color={colors.mutedIcon}
                                            />
                                        )}
                                    </View>
                                </View>
                            </View>
                        </TouchableOpacity>

                        {isExpanded && (
                            <View style={styles.milestonesContainer}>
                                {stage.milestoneKeys.map(
                                    (milestoneKey, index) => {
                                        const milestone =
                                            SCHEDULE_MILESTONES.find(
                                                (item) =>
                                                    item.key === milestoneKey
                                            );

                                        if (!milestone) return null;

                                        return renderMilestone(
                                            milestone,
                                            index,
                                            stage
                                        );
                                    }
                                )}
                            </View>
                        )}
                    </View>
                );
            })}

            {/* CLEANER ASSIGNMENT LIFECYCLES */}

            {assignmentSummaries.length > 0 && (
                <View style={styles.assignmentSection}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>
                            Cleaner Assignment Lifecycle
                        </Text>

                        <Text style={styles.sectionSubtitle}>
                            Each cleaner is tracked independently
                        </Text>
                    </View>

                    <View style={styles.assignmentSummary}>
                        <View style={styles.assignmentSummaryItem}>
                            <Text style={styles.assignmentSummaryValue}>
                                {assignmentCounts.participating}
                            </Text>

                            <Text style={styles.assignmentSummaryLabel}>
                                Participating
                            </Text>
                        </View>

                        <View style={styles.assignmentSummaryItem}>
                            <Text
                                style={[
                                    styles.assignmentSummaryValue,
                                    { color: colors.primary },
                                ]}
                            >
                                {assignmentCounts.pendingReview}
                            </Text>

                            <Text style={styles.assignmentSummaryLabel}>
                                Pending review
                            </Text>
                        </View>

                        <View style={styles.assignmentSummaryItem}>
                            <Text
                                style={[
                                    styles.assignmentSummaryValue,
                                    { color: colors.success },
                                ]}
                            >
                                {assignmentCounts.approved}
                            </Text>

                            <Text style={styles.assignmentSummaryLabel}>
                                Approved
                            </Text>
                        </View>

                        <View style={styles.assignmentSummaryItem}>
                            <Text
                                style={[
                                    styles.assignmentSummaryValue,
                                    { color: colors.error },
                                ]}
                            >
                                {assignmentCounts.rejected}
                            </Text>

                            <Text style={styles.assignmentSummaryLabel}>
                                Rejected
                            </Text>
                        </View>
                    </View>

                    {assignmentSummaries.length > 1 && (
                        <TouchableOpacity
                            style={styles.assignmentToggle}
                            onPress={() =>
                                setShowAllAssignments((previous) => !previous)
                            }
                            activeOpacity={0.7}
                        >
                            <Text style={styles.assignmentToggleText}>
                                {showAllAssignments
                                    ? 'Collapse cleaner assignments'
                                    : `Show ${assignmentSummaries.length} cleaner assignments`}
                            </Text>

                            <MaterialCommunityIcons
                                name={
                                    showAllAssignments
                                        ? 'chevron-up'
                                        : 'chevron-down'
                                }
                                size={20}
                                color={colors.primary}
                            />
                        </TouchableOpacity>
                    )}

                    {(showAllAssignments || assignmentSummaries.length === 1) &&
                        assignmentSummaries.map(renderAssignment)}
                </View>
            )}

            {renderActionButton()}

            {/* SUMMARY */}

            <View style={styles.summaryCard}>
                <MaterialCommunityIcons
                    name="information-outline"
                    size={21}
                    color={colors.primary}
                />

                <Text style={styles.summaryText}>
                    {getSummaryMessage()}
                </Text>
            </View>

            {/* HISTORY DIAGNOSTIC */}

            {normalizedHistory.length === 0 && (
                <View style={styles.historyNotice}>
                    <MaterialCommunityIcons
                        name="history"
                        size={18}
                        color={colors.mutedText}
                    />

                    <Text style={styles.historyNoticeText}>
                        No schedule history entries were provided.
                        The active schedule milestone is based on the
                        current schedule status. Assignment timestamps
                        are displayed when available.
                    </Text>
                </View>
            )}
        </View>
    );
};

/* ============================================================
   STYLES
============================================================ */

const createStyles = (colors) =>
    StyleSheet.create({
        container: {
            padding: 16,
            backgroundColor: colors.background,
        },

        progressSection: {
            marginBottom: 20,
        },

        progressLabels: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
        },

        progressLabel: {
            fontSize: 14,
            fontWeight: '600',
            color: colors.text,
        },

        progressPercent: {
            fontSize: 14,
            fontWeight: '700',
            color: colors.primary,
        },

        progressTrack: {
            height: 8,
            backgroundColor: colors.border,
            borderRadius: 4,
            overflow: 'hidden',
        },

        progressFill: {
            height: '100%',
            borderRadius: 4,
        },

        sectionHeader: {
            marginBottom: 12,
        },

        sectionTitle: {
            color: colors.text,
            fontSize: 15,
            fontWeight: '700',
        },

        sectionSubtitle: {
            color: colors.secondaryText,
            fontSize: 12,
            marginTop: 3,
        },

        stageCard: {
            backgroundColor: colors.surface,
            borderRadius: 16,
            padding: 15,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: colors.border,

            shadowColor: colors.shadow,
            shadowOffset: {
                width: 0,
                height: 2,
            },
            shadowOpacity: colors.shadowOpacity,
            shadowRadius: 6,
            elevation: 2,
        },

        activeStageCard: {
            borderColor: colors.primary,
        },

        stageHeader: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        stageIcon: {
            width: 40,
            height: 40,
            borderRadius: 20,
            justifyContent: 'center',
            alignItems: 'center',
            marginRight: 12,
        },

        stageTitleContainer: {
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minWidth: 0,
        },

        stageTitle: {
            color: colors.text,
            fontSize: 15,
            fontWeight: '600',
            flex: 1,
        },

        stageHeaderRight: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginLeft: 8,
        },

        stageStateText: {
            fontSize: 12,
            fontWeight: '600',
        },

        milestonesContainer: {
            marginTop: 18,
            marginLeft: 4,
        },

        milestoneRow: {
            flexDirection: 'row',
            alignItems: 'stretch',
            minHeight: 68,
        },

        milestoneIndicator: {
            width: 28,
            alignItems: 'center',
            marginRight: 12,
        },

        milestoneCircle: {
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 1.5,
            justifyContent: 'center',
            alignItems: 'center',
        },

        milestoneLine: {
            width: 2,
            flex: 1,
            minHeight: 32,
            marginVertical: 3,
        },

        milestoneContent: {
            flex: 1,
            paddingBottom: 20,
            minWidth: 0,
        },

        milestoneTitleRow: {
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 6,
        },

        milestoneTitle: {
            fontSize: 14,
            flexShrink: 1,
        },

        milestoneDescription: {
            fontSize: 12,
            lineHeight: 18,
            color: colors.secondaryText,
            marginTop: 3,
        },

        stateBadge: {
            paddingHorizontal: 7,
            paddingVertical: 3,
            borderRadius: 10,
        },

        activeStateBadge: {
            backgroundColor: colors.selected,
        },

        completedStateBadge: {
            backgroundColor: colors.elevated,
        },

        stateBadgeText: {
            fontSize: 10,
            fontWeight: '700',
        },

        timestampRow: {
            flexDirection: 'row',
            alignItems: 'center',
            marginTop: 6,
            gap: 5,
        },

        timestampText: {
            fontSize: 11,
            color: colors.secondaryText,
        },

        inferredText: {
            fontSize: 11,
            lineHeight: 16,
            color: colors.mutedText,
            marginTop: 5,
            fontStyle: 'italic',
        },

        noteContainer: {
            backgroundColor: colors.elevated,
            borderLeftWidth: 2,
            borderLeftColor: colors.border,
            padding: 8,
            marginTop: 7,
            borderRadius: 5,
        },

        noteText: {
            fontSize: 12,
            lineHeight: 17,
            color: colors.secondaryText,
        },

        replacementBanner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            backgroundColor: colors.elevated,
            borderWidth: 1,
            borderRadius: 12,
            padding: 12,
            marginBottom: 14,
            gap: 10,
        },

        bannerContent: {
            flex: 1,
        },

        replacementTitle: {
            fontSize: 14,
            fontWeight: '700',
            marginBottom: 4,
        },

        replacementDescription: {
            color: colors.secondaryText,
            fontSize: 12,
            lineHeight: 18,
        },

        cancellationBanner: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            backgroundColor: colors.elevated,
            borderWidth: 1,
            borderColor: colors.error,
            borderRadius: 12,
            padding: 12,
            marginBottom: 14,
            gap: 10,
        },

        cancellationTitle: {
            color: colors.error,
            fontSize: 14,
            fontWeight: '700',
            marginBottom: 4,
        },

        cancellationDescription: {
            color: colors.secondaryText,
            fontSize: 12,
            lineHeight: 18,
        },

        assignmentSection: {
            marginTop: 8,
            marginBottom: 12,
        },

        assignmentSummary: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            paddingVertical: 12,
            paddingHorizontal: 8,
            marginBottom: 12,
        },

        assignmentSummaryItem: {
            alignItems: 'center',
            flex: 1,
        },

        assignmentSummaryValue: {
            color: colors.text,
            fontSize: 18,
            fontWeight: '700',
        },

        assignmentSummaryLabel: {
            color: colors.secondaryText,
            fontSize: 10,
            marginTop: 3,
            textAlign: 'center',
        },

        assignmentToggle: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 10,
            paddingHorizontal: 4,
        },

        assignmentToggleText: {
            color: colors.primary,
            fontSize: 13,
            fontWeight: '600',
        },

        assignmentCard: {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 13,
            marginBottom: 12,
        },

        assignmentHeader: {
            flexDirection: 'row',
            alignItems: 'center',
        },

        assignmentIcon: {
            width: 42,
            height: 42,
            borderRadius: 21,
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 11,
        },

        assignmentHeaderContent: {
            flex: 1,
        },

        assignmentName: {
            color: colors.text,
            fontSize: 14,
            fontWeight: '700',
        },

        assignmentStatus: {
            fontSize: 12,
            fontWeight: '600',
            marginTop: 3,
        },

        assignmentId: {
            color: colors.mutedText,
            fontSize: 10,
            marginTop: 3,
        },

        assignmentLifecycle: {
            marginTop: 15,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
        },

        assignmentLifecycleRow: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            marginBottom: 15,
        },

        assignmentLifecycleContent: {
            flex: 1,
            marginLeft: 9,
        },

        assignmentLifecycleTitle: {
            color: colors.text,
            fontSize: 12,
            fontWeight: '700',
        },

        assignmentLifecycleText: {
            color: colors.secondaryText,
            fontSize: 11,
            lineHeight: 17,
            marginTop: 3,
        },

        assignmentMetadata: {
            color: colors.mutedText,
            fontSize: 10,
            lineHeight: 15,
            marginTop: 4,
        },

        rejectionReason: {
            backgroundColor: colors.elevated,
            borderLeftWidth: 2,
            borderLeftColor: colors.error,
            borderRadius: 5,
            padding: 8,
            marginTop: 7,
        },

        rejectionReasonTitle: {
            color: colors.error,
            fontSize: 11,
            fontWeight: '700',
            marginBottom: 3,
        },

        rejectionReasonText: {
            color: colors.secondaryText,
            fontSize: 11,
            lineHeight: 16,
        },

        assignmentNotice: {
            marginTop: 12,
            backgroundColor: colors.elevated,
            padding: 9,
            borderRadius: 7,
        },

        assignmentNoticeText: {
            color: colors.mutedText,
            fontSize: 11,
            lineHeight: 16,
        },

        actionButton: {
            backgroundColor: colors.primary,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 14,
            paddingHorizontal: 20,
            borderRadius: 28,
            marginBottom: 14,
        },

        actionButtonText: {
            color: '#FFFFFF',
            fontSize: 15,
            fontWeight: '600',
        },

        outlineButton: {
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.primary,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingVertical: 14,
            paddingHorizontal: 20,
            borderRadius: 28,
            marginBottom: 14,
        },

        outlineButtonText: {
            color: colors.primary,
            fontSize: 15,
            fontWeight: '600',
        },

        summaryCard: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            backgroundColor: colors.surface,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
            gap: 10,
        },

        summaryText: {
            flex: 1,
            fontSize: 13,
            lineHeight: 19,
            color: colors.secondaryText,
        },

        historyNotice: {
            flexDirection: 'row',
            alignItems: 'flex-start',
            marginTop: 12,
            padding: 10,
            gap: 8,
        },

        historyNoticeText: {
            flex: 1,
            color: colors.mutedText,
            fontSize: 11,
            lineHeight: 17,
        },
    });

export default ProjectTimelineBar;












// import React, { useMemo, useState, useEffect } from 'react';

// import {
//     View,
//     Text,
//     StyleSheet,
//     TouchableOpacity,
// } from 'react-native';

// import { MaterialCommunityIcons } from '@expo/vector-icons';
// import moment from 'moment';

// import { useTheme } from '../../theme';

// const MILESTONES = [
//     {
//         key: 'published',
//         stage: 0,
//         step: 0,
//         label: 'Published',
//         description: 'Job published and available for cleaner matching.',
//         icon: 'cloud-upload',
//         statuses: ['open'],
//         actions: [
//             'schedule_created',
//             'job_published',
//             'publish_schedule',
//             'schedule_published',
//         ],
//     },
//     {
//         key: 'assigned',
//         stage: 1,
//         step: 0,
//         label: 'Cleaner accepted',
//         description: 'A cleaner accepted the cleaning request.',
//         icon: 'account-check',
//         statuses: ['pending_payment'],
//         actions: [
//             'cleaner_accepts',
//             'cleaner_accepted',
//             'cleaner_accepts_request',
//         ],
//     },
//     {
//         key: 'payment_confirmed',
//         stage: 1,
//         step: 1,
//         label: 'Payment confirmed',
//         description: 'Payment was confirmed by the backend.',
//         icon: 'credit-card-check',
//         statuses: ['payment_confirmed'],
//         actions: [
//             'payment_made',
//             'payment_confirmed',
//             'payment_succeeded',
//         ],
//     },
//     {
//         key: 'upcoming',
//         stage: 1,
//         step: 2,
//         label: 'Upcoming',
//         description: 'The cleaning is scheduled to take place.',
//         icon: 'calendar-clock',
//         statuses: ['upcoming'],
//         actions: [
//             'schedule_confirmed',
//             'cleaning_scheduled',
//         ],
//     },
//     {
//         key: 'clocked_in',
//         stage: 1,
//         step: 3,
//         label: 'Clocked in',
//         description: 'The cleaner recorded their arrival.',
//         icon: 'map-marker-check',
//         statuses: ['clocked_in'],
//         actions: ['clock_in', 'cleaner_clocked_in'],
//     },
//     {
//         key: 'in_progress',
//         stage: 1,
//         step: 4,
//         label: 'Cleaning in progress',
//         description: 'Cleaning work is underway.',
//         icon: 'broom',
//         statuses: ['in_progress'],
//         actions: [
//             'start_cleaning',
//             'cleaning_started',
//         ],
//     },
//     {
//         key: 'pending_review',
//         stage: 2,
//         step: 0,
//         label: 'Pending review',
//         description: 'The cleaning is awaiting host review.',
//         icon: 'clipboard-check-outline',
//         statuses: ['pending_review'],
//         actions: [
//             'cleaning_completed',
//             'submit_for_review',
//             'pending_review',
//         ],
//     },
//     {
//         key: 'approved',
//         stage: 2,
//         step: 1,
//         label: 'Host approved',
//         description: 'The host approved the cleaning.',
//         icon: 'check-decagram',
//         statuses: ['approved'],
//         actions: ['host_approves', 'host_approved'],
//     },
//     {
//         key: 'completed',
//         stage: 2,
//         step: 2,
//         label: 'Completed',
//         description: 'The schedule reached its final completed state.',
//         icon: 'check-circle',
//         statuses: ['completed', 'reviewed'],
//         actions: [
//             'host_final_approves',
//             'schedule_completed',
//             'cleaning_finalized',
//         ],
//     },
// ];

// const STAGES = [
//     {
//         id: 0,
//         title: 'Step 1: Publish Job',
//         icon: 'cloud-upload',
//         milestoneKeys: ['published'],
//     },
//     {
//         id: 1,
//         title: 'Step 2: Cleaning & Assignment',
//         icon: 'broom',
//         milestoneKeys: [
//             'assigned',
//             'payment_confirmed',
//             'upcoming',
//             'clocked_in',
//             'in_progress',
//         ],
//     },
//     {
//         id: 2,
//         title: 'Step 3: Review & Close',
//         icon: 'clipboard-check-outline',
//         milestoneKeys: [
//             'pending_review',
//             'approved',
//             'completed',
//         ],
//     },
// ];

// const STATUS_ALIASES = {
//     created: 'published',
//     published: 'published',
//     open: 'published',

//     accepted: 'assigned',
//     pending_payment: 'assigned',
//     cleaner_accepted: 'assigned',

//     payment_made: 'payment_confirmed',
//     payment_succeeded: 'payment_confirmed',

//     upcoming: 'upcoming',

//     clock_in: 'clocked_in',

//     cleaning_started: 'in_progress',

//     cleaning_completed: 'pending_review',

//     host_approved: 'approved',

//     host_final_approves: 'completed',
//     reviewed: 'completed',
//     completed: 'completed',
// };

// const TERMINAL_STATUSES = [
//     'cancelled',
//     'canceled',
//     'host_cancelled',
//     'host_canceled',
// ];

// const REPLACEMENT_ACTIONS = [
//     'cleaner_cancels',
//     'cleaner_cancelled',
//     'cleaner_canceled',
//     'host_removes_cleaner',
//     'replacement_required',
// ];

// const REPLACEMENT_STATUSES = [
//     'replacement_required',
//     'waiting_for_cleaners',
//     'cleaner_available',
//     'payment_required',
// ];

// const normalize = (value) =>
//     String(value || '')
//         .trim()
//         .toLowerCase()
//         .replace(/[\s-]+/g, '_');

// const getHistoryAction = (entry) =>
//     normalize(
//         entry?.action ||
//         entry?.event ||
//         entry?.type
//     );

// const getHistoryStatus = (entry) =>
//     normalize(
//         entry?.status ||
//         entry?.new_status ||
//         entry?.to_status
//     );

// const getHistoryTimestamp = (entry) =>
//     entry?.timestamp ||
//     entry?.created_at ||
//     entry?.createdAt ||
//     entry?.updated_at ||
//     entry?.date ||
//     null;

// const getHistoryNote = (entry) =>
//     entry?.note ||
//     entry?.message ||
//     entry?.description ||
//     null;

// const parseTimestamp = (value) => {
//     if (!value) {
//         return null;
//     }

//     const parsed = moment(value);

//     return parsed.isValid() ? parsed : null;
// };

// const formatTimestamp = (value) => {
//     const parsed = parseTimestamp(value);

//     if (!parsed) {
//         return null;
//     }

//     return parsed.format('MMM D, YYYY [at] h:mm A');
// };

// const findMilestoneForHistoryEntry = (entry) => {
//     const action = getHistoryAction(entry);
//     const status = getHistoryStatus(entry);

//     // Prefer an explicit transition action because history entries
//     // may contain a status representing the state before a transition.
//     for (const milestone of MILESTONES) {
//         if (milestone.actions.includes(action)) {
//             return milestone;
//         }
//     }

//     // Fall back to the status recorded in the history entry.
//     for (const milestone of MILESTONES) {
//         if (milestone.statuses.includes(status)) {
//             return milestone;
//         }
//     }

//     return null;
// };

// const getCurrentMilestoneKey = (status) => {
//     const normalizedStatus = normalize(status);

//     return STATUS_ALIASES[normalizedStatus] || null;
// };

// const ProjectTimelineBar = ({
//     currentStatus,
//     scheduledDate,
//     history = [],
//     onReviewPress,
//     onContactCleaner,
// }) => {
//     const { theme } = useTheme();

//     const [expandedStages, setExpandedStages] = useState({
//         0: true,
//         1: true,
//         2: true,
//     });

//     useEffect(() => {
//         const activeKey = getCurrentMilestoneKey(currentStatus);

//         const activeMilestone = MILESTONES.find(
//             (milestone) => milestone.key === activeKey
//         );

//         if (activeMilestone) {
//             setExpandedStages((previous) => ({
//                 ...previous,
//                 [activeMilestone.stage]: true,
//             }));
//         }
//     }, [currentStatus]);

//     const colors = useMemo(() => ({
//         background: theme.background.default,

//         surface: theme.surface.default,
//         elevated: theme.surface.elevated,
//         selected: theme.surface.selected,

//         primary: theme.brand.primary,

//         text: theme.text.primary,
//         secondaryText: theme.text.secondary,
//         mutedText: theme.text.muted,

//         border: theme.border.default,

//         success: theme.status.success,
//         warning: theme.status.warning,
//         error: theme.status.error,

//         icon: theme.icon.default,
//         mutedIcon: theme.icon.muted,

//         shadow: theme.shadow.color,
//         shadowOpacity: theme.shadow.opacity,
//     }), [theme]);

//     const styles = useMemo(
//         () => createStyles(colors),
//         [colors]
//     );

//     const normalizedHistory = useMemo(() => {
//         if (!Array.isArray(history)) {
//             return [];
//         }

//         return history
//             .map((entry, originalIndex) => ({
//                 ...entry,
//                 originalIndex,
//                 parsedTimestamp: parseTimestamp(
//                     getHistoryTimestamp(entry)
//                 ),
//             }))
//             .sort((a, b) => {
//                 if (
//                     a.parsedTimestamp &&
//                     b.parsedTimestamp
//                 ) {
//                     return (
//                         a.parsedTimestamp.valueOf() -
//                         b.parsedTimestamp.valueOf()
//                     );
//                 }

//                 // Preserve original order when timestamps are absent.
//                 return a.originalIndex - b.originalIndex;
//             });
//     }, [history]);

//     const currentStatusNormalized = normalize(currentStatus);

//     const currentMilestoneKey =
//         getCurrentMilestoneKey(currentStatus);

//     const currentMilestone = MILESTONES.find(
//         (milestone) =>
//             milestone.key === currentMilestoneKey
//     );

//     const isCancelled = TERMINAL_STATUSES.includes(
//         currentStatusNormalized
//     );

//     const isReplacementRequired =
//         currentStatusNormalized === 'replacement_required' ||
//         normalizedHistory.some((entry) => {
//             const action = getHistoryAction(entry);
//             const status = getHistoryStatus(entry);

//             return (
//                 REPLACEMENT_ACTIONS.includes(action) ||
//                 REPLACEMENT_STATUSES.includes(status)
//             );
//         });

//     /*
//      * Build a history-backed record for each milestone.
//      *
//      * The history entry is the source for timestamps and notes.
//      * The current status can establish that a milestone has been
//      * reached even if that particular transition lacks a history entry.
//      */
//     const milestoneRecords = useMemo(() => {
//         const records = {};

//         normalizedHistory.forEach((entry) => {
//             const milestone =
//                 findMilestoneForHistoryEntry(entry);

//             if (!milestone) {
//                 return;
//             }

//             const existing = records[milestone.key];

//             const timestamp = getHistoryTimestamp(entry);

//             if (
//                 !existing ||
//                 (
//                     timestamp &&
//                     (
//                         !existing.timestamp ||
//                         (
//                             parseTimestamp(timestamp) &&
//                             parseTimestamp(existing.timestamp) &&
//                             parseTimestamp(timestamp).isAfter(
//                                 parseTimestamp(existing.timestamp)
//                             )
//                         )
//                     )
//                 )
//             ) {
//                 records[milestone.key] = {
//                     key: milestone.key,
//                     timestamp,
//                     note: getHistoryNote(entry),
//                     action: getHistoryAction(entry),
//                     status: getHistoryStatus(entry),
//                     source: 'history',
//                 };
//             }
//         });

//         return records;
//     }, [normalizedHistory]);

//     /*
//      * Determine the furthest known milestone from the current backend
//      * status. This helps keep the active indicator accurate even when
//      * older history entries are missing.
//      */
//     const furthestReachedIndex = useMemo(() => {
//         let furthest = -1;

//         MILESTONES.forEach((milestone, index) => {
//             if (milestoneRecords[milestone.key]) {
//                 furthest = Math.max(furthest, index);
//             }
//         });

//         if (currentMilestone) {
//             const currentIndex = MILESTONES.findIndex(
//                 (milestone) =>
//                     milestone.key === currentMilestone.key
//             );

//             furthest = Math.max(furthest, currentIndex);
//         }

//         return furthest;
//     }, [milestoneRecords, currentMilestone]);

//     const milestoneStates = useMemo(() => {
//         const result = {};

//         MILESTONES.forEach((milestone, index) => {
//             const record = milestoneRecords[milestone.key];

//             const isCurrent =
//                 milestone.key === currentMilestoneKey;

//             const hasHistoryRecord = Boolean(record);

//             let state = 'upcoming';

//             if (isCancelled) {
//                 // Cancellation is a terminal exception, not successful
//                 // completion of all the later milestones.
//                 if (hasHistoryRecord) {
//                     state = 'completed';
//                 }
//             } else if (hasHistoryRecord) {
//                 state = 'completed';
//             } else if (isCurrent) {
//                 state = 'active';
//             } else if (
//                 index < furthestReachedIndex
//             ) {
//                 /*
//                  * The backend's current status or a later recorded
//                  * milestone proves this milestone was passed, but its
//                  * individual history event was not found.
//                  */
//                 state = 'completed';
//             } else if (
//                 index === furthestReachedIndex &&
//                 !hasHistoryRecord &&
//                 currentMilestone
//             ) {
//                 state = isCurrent ? 'active' : 'upcoming';
//             }

//             if (isCurrent && !isCancelled) {
//                 state = 'active';
//             }

//             result[milestone.key] = {
//                 state,
//                 record,
//                 hasHistoryRecord,
//                 inferred:
//                     state === 'completed' &&
//                     !hasHistoryRecord,
//             };
//         });

//         return result;
//     }, [
//         milestoneRecords,
//         currentMilestoneKey,
//         furthestReachedIndex,
//         currentMilestone,
//         isCancelled,
//     ]);

//     const getMilestoneColor = (state) => {
//         switch (state) {
//             case 'completed':
//                 return colors.success;

//             case 'active':
//                 return colors.primary;

//             default:
//                 return colors.border;
//         }
//     };

//     const getStageState = (stage) => {
//         const states = stage.milestoneKeys.map(
//             (key) => milestoneStates[key]?.state || 'upcoming'
//         );

//         if (states.includes('active')) {
//             return 'active';
//         }

//         if (
//             states.length > 0 &&
//             states.every((state) => state === 'completed')
//         ) {
//             return 'completed';
//         }

//         if (states.some((state) => state === 'completed')) {
//             return 'active';
//         }

//         return 'upcoming';
//     };

//     const getStageColor = (state) =>
//         getMilestoneColor(state);

//     const toggleStage = (stageIndex) => {
//         setExpandedStages((previous) => ({
//             ...previous,
//             [stageIndex]: !previous[stageIndex],
//         }));
//     };

//     const getProgress = () => {
//         if (isCancelled) {
//             return 0;
//         }

//         if (
//             currentMilestoneKey === 'completed' ||
//             currentStatusNormalized === 'reviewed'
//         ) {
//             return 100;
//         }

//         if (currentMilestoneKey === 'approved') {
//             return 90;
//         }

//         if (currentMilestoneKey === 'pending_review') {
//             return 80;
//         }

//         if (currentMilestoneKey === 'in_progress') {
//             return 65;
//         }

//         if (currentMilestoneKey === 'clocked_in') {
//             return 55;
//         }

//         if (currentMilestoneKey === 'upcoming') {
//             return 45;
//         }

//         if (currentMilestoneKey === 'payment_confirmed') {
//             return 35;
//         }

//         if (currentMilestoneKey === 'assigned') {
//             return 25;
//         }

//         if (currentMilestoneKey === 'published') {
//             return 10;
//         }

//         return 0;
//     };

//     const progressPercent = getProgress();

//     const renderMilestone = (milestone, index, stage) => {
//         const milestoneState =
//             milestoneStates[milestone.key] || {
//                 state: 'upcoming',
//                 record: null,
//                 hasHistoryRecord: false,
//                 inferred: false,
//             };

//         const state = milestoneState.state;
//         const record = milestoneState.record;

//         const isActive = state === 'active';
//         const isCompleted = state === 'completed';

//         const milestoneColor =
//             getMilestoneColor(state);

//         const eventTimestamp = record?.timestamp
//             ? formatTimestamp(record.timestamp)
//             : null;

//         const displayNote = record?.note;

//         return (
//             <View
//                 key={milestone.key}
//                 style={styles.milestoneRow}
//             >
//                 <View style={styles.milestoneIndicator}>
//                     <View
//                         style={[
//                             styles.milestoneCircle,
//                             {
//                                 borderColor: milestoneColor,
//                                 backgroundColor: isCompleted
//                                     ? milestoneColor
//                                     : isActive
//                                         ? colors.selected
//                                         : colors.surface,
//                             },
//                         ]}
//                     >
//                         {isCompleted ? (
//                             <MaterialCommunityIcons
//                                 name="check"
//                                 size={13}
//                                 color="#FFFFFF"
//                             />
//                         ) : (
//                             <MaterialCommunityIcons
//                                 name={milestone.icon}
//                                 size={12}
//                                 color={milestoneColor}
//                             />
//                         )}
//                     </View>

//                     {index < stage.milestoneKeys.length - 1 && (
//                         <View
//                             style={[
//                                 styles.milestoneLine,
//                                 {
//                                     backgroundColor:
//                                         isCompleted
//                                             ? colors.success
//                                             : colors.border,
//                                 },
//                             ]}
//                         />
//                     )}
//                 </View>

//                 <View style={styles.milestoneContent}>
//                     <View style={styles.milestoneTitleRow}>
//                         <Text
//                             style={[
//                                 styles.milestoneTitle,
//                                 {
//                                     color: isActive
//                                         ? colors.primary
//                                         : isCompleted
//                                             ? colors.text
//                                             : colors.mutedText,
//                                     fontWeight:
//                                         isActive || isCompleted
//                                             ? '600'
//                                             : '400',
//                                 },
//                             ]}
//                         >
//                             {milestone.label}
//                         </Text>

//                         {isActive && !isCancelled && (
//                             <View
//                                 style={[
//                                     styles.stateBadge,
//                                     styles.activeStateBadge,
//                                 ]}
//                             >
//                                 <Text
//                                     style={[
//                                         styles.stateBadgeText,
//                                         {
//                                             color: colors.primary,
//                                         },
//                                     ]}
//                                 >
//                                     Current
//                                 </Text>
//                             </View>
//                         )}

//                         {isCompleted && (
//                             <View
//                                 style={[
//                                     styles.stateBadge,
//                                     styles.completedStateBadge,
//                                 ]}
//                             >
//                                 <Text
//                                     style={[
//                                         styles.stateBadgeText,
//                                         {
//                                             color: colors.success,
//                                         },
//                                     ]}
//                                 >
//                                     {milestoneState.hasHistoryRecord
//                                         ? 'Recorded'
//                                         : 'Reached'}
//                                 </Text>
//                             </View>
//                         )}
//                     </View>

//                     <Text style={styles.milestoneDescription}>
//                         {milestone.description}
//                     </Text>

//                     {eventTimestamp && (
//                         <View style={styles.timestampRow}>
//                             <MaterialCommunityIcons
//                                 name="clock-outline"
//                                 size={13}
//                                 color={colors.secondaryText}
//                             />

//                             <Text style={styles.timestampText}>
//                                 {eventTimestamp}
//                             </Text>
//                         </View>
//                     )}

//                     {milestoneState.inferred && (
//                         <Text style={styles.inferredText}>
//                             Reached according to the current schedule
//                             status; no matching timestamp was found
//                             in history.
//                         </Text>
//                     )}

//                     {displayNote && (
//                         <View style={styles.noteContainer}>
//                             <Text style={styles.noteText}>
//                                 {displayNote}
//                             </Text>
//                         </View>
//                     )}
//                 </View>
//             </View>
//         );
//     };

//     const renderReplacementBanner = () => {
//         if (!isReplacementRequired) {
//             return null;
//         }

//         return (
//             <View style={styles.replacementBanner}>
//                 <MaterialCommunityIcons
//                     name="account-switch-outline"
//                     size={22}
//                     color={colors.warning}
//                 />

//                 <View style={styles.bannerContent}>
//                     <Text style={styles.replacementTitle}>
//                         Cleaner replacement required
//                     </Text>

//                     <Text style={styles.replacementDescription}>
//                         The schedule history indicates that a cleaner
//                         cancellation or replacement workflow needs
//                         attention. This is separate from successful
//                         cleaning completion.
//                     </Text>
//                 </View>
//             </View>
//         );
//     };

//     const renderCancellationBanner = () => {
//         if (!isCancelled) {
//             return null;
//         }

//         return (
//             <View style={styles.cancellationBanner}>
//                 <MaterialCommunityIcons
//                     name="cancel"
//                     size={22}
//                     color={colors.error}
//                 />

//                 <View style={styles.bannerContent}>
//                     <Text style={styles.cancellationTitle}>
//                         Schedule cancelled
//                     </Text>

//                     <Text style={styles.cancellationDescription}>
//                         This schedule ended through cancellation.
//                         Later cleaning and review milestones are not
//                         treated as completed.
//                     </Text>
//                 </View>
//             </View>
//         );
//     };

//     const renderActionButton = () => {
//         if (
//             currentStatusNormalized === 'pending_review' &&
//             onReviewPress
//         ) {
//             return (
//                 <TouchableOpacity
//                     style={styles.actionButton}
//                     onPress={onReviewPress}
//                     activeOpacity={0.8}
//                 >
//                     <Text style={styles.actionButtonText}>
//                         Review Cleaning
//                     </Text>

//                     <MaterialCommunityIcons
//                         name="arrow-right"
//                         size={18}
//                         color="#FFFFFF"
//                     />
//                 </TouchableOpacity>
//             );
//         }

//         if (
//             [
//                 'disapproved',
//                 'revision_needed',
//             ].includes(currentStatusNormalized) &&
//             onContactCleaner
//         ) {
//             return (
//                 <TouchableOpacity
//                     style={styles.outlineButton}
//                     onPress={onContactCleaner}
//                     activeOpacity={0.8}
//                 >
//                     <Text style={styles.outlineButtonText}>
//                         Contact Cleaner
//                     </Text>

//                     <MaterialCommunityIcons
//                         name="chat"
//                         size={18}
//                         color={colors.primary}
//                     />
//                 </TouchableOpacity>
//             );
//         }

//         return null;
//     };

//     const getSummaryMessage = () => {
//         if (isCancelled) {
//             return 'This schedule was cancelled. Check its history for the recorded cancellation details.';
//         }

//         if (isReplacementRequired) {
//             return 'A cleaner replacement event was detected. Follow the replacement workflow before treating the assignment as settled.';
//         }

//         switch (currentStatusNormalized) {
//             case 'open':
//                 return 'The job is open and available for cleaner matching.';

//             case 'pending_payment':
//                 return 'A cleaner has accepted the request. Payment is still pending.';

//             case 'payment_confirmed':
//                 return 'Payment has been confirmed. Check the scheduled cleaning details.';

//             case 'upcoming':
//                 return 'Your cleaner is expected on the scheduled date.';

//             case 'clocked_in':
//                 return 'The cleaner has recorded their arrival.';

//             case 'in_progress':
//                 return 'Cleaning is in progress.';

//             case 'pending_review':
//                 return 'Review the cleaning quality and approve the work or request changes.';

//             case 'approved':
//                 return 'The host approved the cleaning.';

//             case 'completed':
//             case 'reviewed':
//                 return 'The schedule has reached its completed state.';

//             case 'payment_failed':
//                 return 'Payment failed. Check the payment status before proceeding.';

//             default:
//                 return 'Follow the recorded schedule history to track the job lifecycle.';
//         }
//     };

//     return (
//         <View style={styles.container}>
//             {/* Progress */}

//             <View style={styles.progressSection}>
//                 <View style={styles.progressLabels}>
//                     <Text style={styles.progressLabel}>
//                         Schedule Progress
//                     </Text>

//                     <Text style={styles.progressPercent}>
//                         {isCancelled
//                             ? 'Cancelled'
//                             : `${progressPercent}%`}
//                     </Text>
//                 </View>

//                 <View style={styles.progressTrack}>
//                     <View
//                         style={[
//                             styles.progressFill,
//                             {
//                                 width: `${progressPercent}%`,
//                                 backgroundColor: isCancelled
//                                     ? colors.error
//                                     : colors.primary,
//                             },
//                         ]}
//                     />
//                 </View>
//             </View>

//             {renderCancellationBanner()}
//             {renderReplacementBanner()}

//             {/* Timeline stages */}

//             {STAGES.map((stage) => {
//                 const stageState = getStageState(stage);
//                 const isExpanded = expandedStages[stage.id];
//                 const canCollapse = stage.id !== 0;

//                 return (
//                     <View
//                         key={stage.id}
//                         style={[
//                             styles.stageCard,
//                             stageState === 'active' &&
//                                 styles.activeStageCard,
//                         ]}
//                     >
//                         <TouchableOpacity
//                             activeOpacity={canCollapse ? 0.7 : 1}
//                             onPress={() => {
//                                 if (canCollapse) {
//                                     toggleStage(stage.id);
//                                 }
//                             }}
//                             disabled={!canCollapse}
//                             accessibilityRole={
//                                 canCollapse ? 'button' : undefined
//                             }
//                             accessibilityState={
//                                 canCollapse
//                                     ? { expanded: isExpanded }
//                                     : undefined
//                             }
//                         >
//                             <View style={styles.stageHeader}>
//                                 <View
//                                     style={[
//                                         styles.stageIcon,
//                                         {
//                                             backgroundColor:
//                                                 getStageColor(stageState),
//                                         },
//                                     ]}
//                                 >
//                                     <MaterialCommunityIcons
//                                         name={stage.icon}
//                                         size={21}
//                                         color="#FFFFFF"
//                                     />
//                                 </View>

//                                 <View style={styles.stageTitleContainer}>
//                                     <Text style={styles.stageTitle}>
//                                         {stage.title}
//                                     </Text>

//                                     <View style={styles.stageHeaderRight}>
//                                         {stageState === 'completed' && (
//                                             <MaterialCommunityIcons
//                                                 name="check-circle"
//                                                 size={18}
//                                                 color={colors.success}
//                                             />
//                                         )}

//                                         {stageState === 'active' && (
//                                             <Text
//                                                 style={[
//                                                     styles.stageStateText,
//                                                     {
//                                                         color: colors.primary,
//                                                     },
//                                                 ]}
//                                             >
//                                                 Active
//                                             </Text>
//                                         )}

//                                         {canCollapse && (
//                                             <MaterialCommunityIcons
//                                                 name={
//                                                     isExpanded
//                                                         ? 'chevron-up'
//                                                         : 'chevron-down'
//                                                 }
//                                                 size={22}
//                                                 color={colors.mutedIcon}
//                                             />
//                                         )}
//                                     </View>
//                                 </View>
//                             </View>
//                         </TouchableOpacity>

//                         {isExpanded && (
//                             <View style={styles.milestonesContainer}>
//                                 {stage.milestoneKeys.map(
//                                     (milestoneKey, index) => {
//                                         const milestone =
//                                             MILESTONES.find(
//                                                 (item) =>
//                                                     item.key === milestoneKey
//                                             );

//                                         if (!milestone) {
//                                             return null;
//                                         }

//                                         return renderMilestone(
//                                             milestone,
//                                             index,
//                                             stage
//                                         );
//                                     }
//                                 )}
//                             </View>
//                         )}
//                     </View>
//                 );
//             })}

//             {/* Actions */}

//             {renderActionButton()}

//             {/* Summary */}

//             <View style={styles.summaryCard}>
//                 <MaterialCommunityIcons
//                     name="information-outline"
//                     size={21}
//                     color={colors.primary}
//                 />

//                 <Text style={styles.summaryText}>
//                     {getSummaryMessage()}
//                 </Text>
//             </View>

//             {/* History diagnostic */}

//             {normalizedHistory.length === 0 && (
//                 <View style={styles.historyNotice}>
//                     <MaterialCommunityIcons
//                         name="history"
//                         size={18}
//                         color={colors.mutedText}
//                     />

//                     <Text style={styles.historyNoticeText}>
//                         No schedule history entries were provided.
//                         The active milestone is based on the current
//                         schedule status; historical timestamps cannot
//                         be displayed.
//                     </Text>
//                 </View>
//             )}
//         </View>
//     );
// };

// const createStyles = (colors) =>
//     StyleSheet.create({
//         container: {
//             padding: 16,
//             backgroundColor: colors.background,
//         },

//         progressSection: {
//             marginBottom: 20,
//         },

//         progressLabels: {
//             flexDirection: 'row',
//             justifyContent: 'space-between',
//             alignItems: 'center',
//             marginBottom: 8,
//         },

//         progressLabel: {
//             fontSize: 14,
//             fontWeight: '600',
//             color: colors.text,
//         },

//         progressPercent: {
//             fontSize: 14,
//             fontWeight: '700',
//             color: colors.primary,
//         },

//         progressTrack: {
//             height: 8,
//             backgroundColor: colors.border,
//             borderRadius: 4,
//             overflow: 'hidden',
//         },

//         progressFill: {
//             height: '100%',
//             borderRadius: 4,
//         },

//         stageCard: {
//             backgroundColor: colors.surface,
//             borderRadius: 16,
//             padding: 15,
//             marginBottom: 14,
//             borderWidth: 1,
//             borderColor: colors.border,

//             shadowColor: colors.shadow,
//             shadowOffset: {
//                 width: 0,
//                 height: 2,
//             },
//             shadowOpacity: colors.shadowOpacity,
//             shadowRadius: 6,
//             elevation: 2,
//         },

//         activeStageCard: {
//             borderColor: colors.primary,
//         },

//         stageHeader: {
//             flexDirection: 'row',
//             alignItems: 'center',
//         },

//         stageIcon: {
//             width: 40,
//             height: 40,
//             borderRadius: 20,
//             justifyContent: 'center',
//             alignItems: 'center',
//             marginRight: 12,
//         },

//         stageTitleContainer: {
//             flex: 1,
//             flexDirection: 'row',
//             alignItems: 'center',
//             justifyContent: 'space-between',
//             minWidth: 0,
//         },

//         stageTitle: {
//             color: colors.text,
//             fontSize: 15,
//             fontWeight: '600',
//             flex: 1,
//         },

//         stageHeaderRight: {
//             flexDirection: 'row',
//             alignItems: 'center',
//             gap: 8,
//             marginLeft: 8,
//         },

//         stageStateText: {
//             fontSize: 12,
//             fontWeight: '600',
//         },

//         milestonesContainer: {
//             marginTop: 18,
//             marginLeft: 4,
//         },

//         milestoneRow: {
//             flexDirection: 'row',
//             alignItems: 'stretch',
//             minHeight: 68,
//         },

//         milestoneIndicator: {
//             width: 28,
//             alignItems: 'center',
//             marginRight: 12,
//         },

//         milestoneCircle: {
//             width: 24,
//             height: 24,
//             borderRadius: 12,
//             borderWidth: 1.5,
//             justifyContent: 'center',
//             alignItems: 'center',
//         },

//         milestoneLine: {
//             width: 2,
//             flex: 1,
//             minHeight: 32,
//             marginVertical: 3,
//         },

//         milestoneContent: {
//             flex: 1,
//             paddingBottom: 20,
//             minWidth: 0,
//         },

//         milestoneTitleRow: {
//             flexDirection: 'row',
//             alignItems: 'center',
//             flexWrap: 'wrap',
//             gap: 6,
//         },

//         milestoneTitle: {
//             fontSize: 14,
//             flexShrink: 1,
//         },

//         milestoneDescription: {
//             fontSize: 12,
//             lineHeight: 18,
//             color: colors.secondaryText,
//             marginTop: 3,
//         },

//         stateBadge: {
//             paddingHorizontal: 7,
//             paddingVertical: 3,
//             borderRadius: 10,
//         },

//         activeStateBadge: {
//             backgroundColor: colors.selected,
//         },

//         completedStateBadge: {
//             backgroundColor: colors.elevated,
//         },

//         stateBadgeText: {
//             fontSize: 10,
//             fontWeight: '700',
//         },

//         timestampRow: {
//             flexDirection: 'row',
//             alignItems: 'center',
//             marginTop: 6,
//             gap: 5,
//         },

//         timestampText: {
//             fontSize: 11,
//             color: colors.secondaryText,
//         },

//         inferredText: {
//             fontSize: 11,
//             lineHeight: 16,
//             color: colors.mutedText,
//             marginTop: 5,
//             fontStyle: 'italic',
//         },

//         noteContainer: {
//             backgroundColor: colors.elevated,
//             borderLeftWidth: 2,
//             borderLeftColor: colors.border,
//             padding: 8,
//             marginTop: 7,
//             borderRadius: 5,
//         },

//         noteText: {
//             fontSize: 12,
//             lineHeight: 17,
//             color: colors.secondaryText,
//         },

//         replacementBanner: {
//             flexDirection: 'row',
//             alignItems: 'flex-start',
//             backgroundColor: colors.elevated,
//             borderWidth: 1,
//             borderColor: colors.warning,
//             borderRadius: 12,
//             padding: 12,
//             marginBottom: 14,
//             gap: 10,
//         },

//         bannerContent: {
//             flex: 1,
//         },

//         replacementTitle: {
//             color: colors.warning,
//             fontSize: 14,
//             fontWeight: '700',
//             marginBottom: 4,
//         },

//         replacementDescription: {
//             color: colors.secondaryText,
//             fontSize: 12,
//             lineHeight: 18,
//         },

//         cancellationBanner: {
//             flexDirection: 'row',
//             alignItems: 'flex-start',
//             backgroundColor: colors.elevated,
//             borderWidth: 1,
//             borderColor: colors.error,
//             borderRadius: 12,
//             padding: 12,
//             marginBottom: 14,
//             gap: 10,
//         },

//         cancellationTitle: {
//             color: colors.error,
//             fontSize: 14,
//             fontWeight: '700',
//             marginBottom: 4,
//         },

//         cancellationDescription: {
//             color: colors.secondaryText,
//             fontSize: 12,
//             lineHeight: 18,
//         },

//         actionButton: {
//             backgroundColor: colors.primary,
//             flexDirection: 'row',
//             alignItems: 'center',
//             justifyContent: 'space-between',
//             paddingVertical: 14,
//             paddingHorizontal: 20,
//             borderRadius: 28,
//             marginBottom: 14,
//         },

//         actionButtonText: {
//             color: '#FFFFFF',
//             fontSize: 15,
//             fontWeight: '600',
//         },

//         outlineButton: {
//             backgroundColor: colors.surface,
//             borderWidth: 1,
//             borderColor: colors.primary,
//             flexDirection: 'row',
//             alignItems: 'center',
//             justifyContent: 'space-between',
//             paddingVertical: 14,
//             paddingHorizontal: 20,
//             borderRadius: 28,
//             marginBottom: 14,
//         },

//         outlineButtonText: {
//             color: colors.primary,
//             fontSize: 15,
//             fontWeight: '600',
//         },

//         summaryCard: {
//             flexDirection: 'row',
//             alignItems: 'flex-start',
//             backgroundColor: colors.surface,
//             borderRadius: 14,
//             borderWidth: 1,
//             borderColor: colors.border,
//             padding: 14,
//             gap: 10,
//         },

//         summaryText: {
//             flex: 1,
//             fontSize: 13,
//             lineHeight: 19,
//             color: colors.secondaryText,
//         },

//         historyNotice: {
//             flexDirection: 'row',
//             alignItems: 'flex-start',
//             marginTop: 12,
//             padding: 10,
//             gap: 8,
//         },

//         historyNoticeText: {
//             flex: 1,
//             color: colors.mutedText,
//             fontSize: 11,
//             lineHeight: 17,
//         },
//     });

// export default ProjectTimelineBar;