import React, { useMemo, createContext, useContext } from 'react';
import { StyleSheet, useWindowDimensions, Platform } from 'react-native';

/* =========================================================================
   RESPONSIVE SCALING UTILITIES
   ========================================================================= */

const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

const scale = (size, width) => (width / BASE_WIDTH) * size;

const verticalScale = (size, height) =>
  (height / BASE_HEIGHT) * size;

const moderateScale = (size, width, factor = 0.35) =>
  size + (scale(size, width) - size) * factor;

const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, value));

/* =========================================================================
   BREAKPOINTS / DEVICE CLASSIFICATION
   ========================================================================= */

export const BREAKPOINTS = {
  phone: 0,
  phoneLg: 400,
  tablet: 600,
  tabletLg: 900,
};

export const getDeviceType = (width) => {
  if (width >= BREAKPOINTS.tabletLg) return 'tabletLg';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  if (width >= BREAKPOINTS.phoneLg) return 'phoneLg';
  return 'phone';
};

export const getOrientation = (width, height) =>
  width >= height ? 'landscape' : 'portrait';

export const getNumColumns = (width) => {
  if (width >= BREAKPOINTS.tabletLg) return 3;
  if (width >= BREAKPOINTS.tablet) return 2;
  return 1;
};

/* =========================================================================
   STYLE FACTORY
   ========================================================================= */

export function createStyles(width, height) {
  const deviceType = getDeviceType(width);
  const orientation = getOrientation(width, height);

  const isTablet =
    deviceType === 'tablet' ||
    deviceType === 'tabletLg';

  const isLandscape = orientation === 'landscape';

  const ms = (size, factor) =>
    moderateScale(size, width, factor);

  /* =========================================================================
     COLORS
     ========================================================================= */

  const COLORS = {
    background: '#F5F6FA',
    card: '#FFFFFF',

    textPrimary: '#1A1D29',
    textSecondary: '#6B7280',

    border: '#E9EAF0',

    primary: '#4F46E5',
    primaryDark: '#3730A3',

    success: '#16A34A',
    warning: '#F59E0B',
    danger: '#DC2626',
    info: '#2563EB',
    gold: '#F59E0B',

    revision1: '#2563EB',
    revision2: '#F59E0B',
    revision3: '#8B5CF6',

    revision1Bg: '#E8EFFE',
    revision2Bg: '#FEF3E2',
    revision3Bg: '#EDE9FE',

    successBg: '#E7F8ED',
    dangerBg: '#FDE9E9',

    practiceBg: '#FEF3E2',
    practice: '#F59E0B',
  };

  /* =========================================================================
     BALANCED COMPACT SPACING
     ========================================================================= */

  const SPACING = {
    xs: clamp(ms(4, 0.2), 4, 5),
    sm: clamp(ms(7, 0.2), 7, 9),
    md: clamp(ms(10, 0.25), 10, 13),
    lg: clamp(ms(13, 0.25), 13, 16),
    xl: clamp(ms(17, 0.25), 17, 21),
    xxl: clamp(ms(21, 0.25), 21, 25),
  };

  /* =========================================================================
     TYPOGRAPHY
     ========================================================================= */

  const TYPOGRAPHY = {
    h1: {
      fontSize: clamp(ms(22, 0.3), 20, 30),
      fontWeight: '700',
    },

    h2: {
      fontSize: clamp(ms(18, 0.3), 17, 24),
      fontWeight: '600',
    },

    h3: {
      fontSize: clamp(ms(16, 0.3), 15, 20),
      fontWeight: '600',
    },

    body: {
      fontSize: clamp(ms(14, 0.3), 13, 17),
      fontWeight: '400',
    },

    small: {
      fontSize: clamp(ms(12, 0.25), 11, 15),
      fontWeight: '400',
    },

    tiny: {
      fontSize: clamp(ms(10, 0.25), 10, 13),
      fontWeight: '400',
    },
  };

  /* =========================================================================
     BORDER RADIUS
     ========================================================================= */

  const BORDER_RADIUS = {
    sm: clamp(ms(8, 0.25), 8, 10),
    md: clamp(ms(12, 0.25), 12, 14),
    lg: clamp(ms(16, 0.25), 16, 20),
    pill: clamp(ms(20, 0.25), 20, 24),
  };

  /* =========================================================================
     SHADOW
     ========================================================================= */

  const SHADOW = {
    light: {
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
  };

  /* =========================================================================
     CONTENT WIDTH
     ========================================================================= */

  // KEEPING YOUR ORIGINAL CARD WIDTH
  const MAX_CONTENT_WIDTH = isTablet
    ? isLandscape
      ? 760
      : 640
    : undefined;

  const CARD_MIN_HEIGHT_TOUCH = 44;

  const cardWidthStyle = MAX_CONTENT_WIDTH
    ? {
        maxWidth: MAX_CONTENT_WIDTH,
        width: '100%',
        alignSelf: 'center',
      }
    : {};

  // Keep grid width/gutters unchanged
  const gridGutter = SPACING.md;

  /* =========================================================================
     STYLES
     ========================================================================= */

  const styles = StyleSheet.create({

    /* -----------------------------------------------------------------------
       SCREEN & LAYOUT
       ----------------------------------------------------------------------- */

    screen: {
      flex: 1,
      backgroundColor: COLORS.background,
    },

    centerWrap: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: SPACING.xl,
    },

    centerText: {
      ...TYPOGRAPHY.body,
      color: COLORS.textSecondary,
      textAlign: 'center',
      marginTop: SPACING.md,
    },

    centerTitle: {
      ...TYPOGRAPHY.h2,
      color: COLORS.textPrimary,
      marginTop: SPACING.md,
      textAlign: 'center',
    },

    retryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',

      backgroundColor: COLORS.primary,

      paddingVertical: SPACING.sm,
      paddingHorizontal: SPACING.xl,

      borderRadius: BORDER_RADIUS.sm,

      marginTop: SPACING.xl,

      minHeight: CARD_MIN_HEIGHT_TOUCH,
    },

    retryBtnText: {
      color: '#fff',
      fontWeight: '600',
      marginLeft: SPACING.xs,
      fontSize: TYPOGRAPHY.body.fontSize,
    },

    /* -----------------------------------------------------------------------
       HEADER
       ----------------------------------------------------------------------- */

    headerWrap: {
      paddingHorizontal: isTablet
        ? SPACING.xxl
        : SPACING.lg,

      paddingTop: SPACING.md,
      paddingBottom: SPACING.sm,

      backgroundColor: COLORS.background,

      ...cardWidthStyle,
    },

    headerTitle: {
      ...TYPOGRAPHY.h1,
      color: COLORS.textPrimary,

      flexShrink: 1,
      flexWrap: 'wrap',
    },

    headerSubtitle: {
      ...TYPOGRAPHY.small,
      color: COLORS.textSecondary,
      marginTop: SPACING.xs,
    },

    /* -----------------------------------------------------------------------
       SUMMARY CARD
       ----------------------------------------------------------------------- */

    summaryCard: {
      backgroundColor: COLORS.card,

      // Width unchanged
      marginHorizontal: isTablet
        ? SPACING.xxl
        : SPACING.lg,

      borderRadius: BORDER_RADIUS.lg,

      // Reduced internal padding
      padding: SPACING.md,

      ...SHADOW.light,
      ...cardWidthStyle,
    },

    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
    },

    summaryStat: {
      alignItems: 'center',

      minWidth: clamp(
        ms(70, 0.3),
        70,
        100
      ),

      marginBottom: SPACING.xs,
    },

    summaryValue: {
      ...TYPOGRAPHY.h2,
      color: COLORS.textPrimary,
    },

    summaryLabel: {
      ...TYPOGRAPHY.tiny,
      color: COLORS.textSecondary,

      marginTop: SPACING.xs,

      textAlign: 'center',
    },

    summaryRevisionRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      flexWrap: 'wrap',

      marginTop: SPACING.md,

      borderTopWidth: 1,
      borderTopColor: COLORS.border,

      paddingTop: SPACING.md,
    },

    revisionPill: {
      paddingVertical: SPACING.xs,
      paddingHorizontal: SPACING.sm,

      borderRadius: BORDER_RADIUS.pill,

      backgroundColor: COLORS.background,

      marginBottom: SPACING.xs,
    },

    revisionPillText: {
      ...TYPOGRAPHY.small,
      fontWeight: '600',
    },

    /* -----------------------------------------------------------------------
       PROGRESS
       ----------------------------------------------------------------------- */

    progressContainer: {
      marginTop: SPACING.md,

      paddingTop: SPACING.sm,

      borderTopWidth: 1,
      borderTopColor: COLORS.border,
    },

    progressRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
    },

    progressLabel: {
      ...TYPOGRAPHY.small,

      fontWeight: '500',

      color: COLORS.textPrimary,

      flexShrink: 1,
    },

    progressPercent: {
      ...TYPOGRAPHY.small,

      fontWeight: '700',

      color: COLORS.primary,
    },

    progressTrack: {
      height: clamp(ms(6, 0.2), 6, 8),

      backgroundColor: COLORS.border,

      borderRadius: 4,

      marginTop: SPACING.xs,

      overflow: 'hidden',

      width: '100%',
    },

    progressFill: {
      height: '100%',
      backgroundColor: COLORS.primary,
      borderRadius: 4,
    },

    progressDetail: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,

      marginTop: SPACING.xs,
    },

    /* -----------------------------------------------------------------------
       FILTER BAR
       ----------------------------------------------------------------------- */

    filterBar: {
      backgroundColor: COLORS.background,

      borderBottomWidth: 1,
      borderBottomColor: COLORS.border,

      marginBottom: SPACING.sm,
    },

    filterScrollContent: {
      paddingHorizontal: isTablet
        ? SPACING.xxl
        : SPACING.lg,

      paddingVertical: SPACING.sm,
    },

    filterPill: {
      flexDirection: 'row',
      alignItems: 'center',

      backgroundColor: COLORS.card,

      paddingVertical: SPACING.xs,
      paddingHorizontal: SPACING.sm,

      borderRadius: BORDER_RADIUS.pill,

      marginRight: SPACING.sm,

      borderWidth: 1,
      borderColor: COLORS.border,

      flexShrink: 0,

      minHeight: clamp(
        ms(36, 0.2),
        36,
        44
      ),
    },

    filterPillActive: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },

    filterLabel: {
      ...TYPOGRAPHY.small,

      fontWeight: '500',

      color: COLORS.textSecondary,

      marginRight: SPACING.xs,
    },

    filterLabelActive: {
      color: '#fff',
    },

    filterBadge: {
      minWidth: clamp(
        ms(20, 0.2),
        20,
        24
      ),

      height: clamp(
        ms(20, 0.2),
        20,
        24
      ),

      alignItems: 'center',
      justifyContent: 'center',

      backgroundColor: COLORS.background,

      borderRadius: 10,

      paddingHorizontal: SPACING.xs,
    },

    filterBadgeActive: {
      backgroundColor: 'rgba(255,255,255,0.2)',
    },

    filterBadgeText: {
      ...TYPOGRAPHY.tiny,

      fontWeight: '600',

      color: COLORS.textSecondary,
    },

    filterBadgeTextActive: {
      color: '#fff',
    },

    /* -----------------------------------------------------------------------
       LIST
       ----------------------------------------------------------------------- */

    listContent: {
      // WIDTH UNCHANGED
      paddingHorizontal: isTablet
        ? SPACING.xxl - gridGutter / 2
        : SPACING.lg,

      paddingBottom: SPACING.xl,

      ...(isTablet
        ? {
            alignSelf: 'center',
            width: '100%',
            maxWidth: 1100,
          }
        : {}),
    },

    /* -----------------------------------------------------------------------
       TEST CARD
       ----------------------------------------------------------------------- */

    card: {
      backgroundColor: COLORS.card,

      borderRadius: BORDER_RADIUS.lg,

      /*
       * COMPACT BUT NOT TOO SMALL
       *
       * This is the main change.
       * Card width remains exactly the same.
       */
      paddingVertical: SPACING.md,
      paddingHorizontal: SPACING.md,

      marginBottom: SPACING.md,

      ...SHADOW.light,

      flex: isTablet
        ? 1
        : undefined,

      marginHorizontal: isTablet
        ? gridGutter / 2
        : 0,

      minWidth: 0,
    },

    cardTopRow: {
      flexDirection: 'row',

      justifyContent: 'space-between',

      alignItems: 'center',

      marginBottom: SPACING.sm,

      flexWrap: 'wrap',
    },

    cardTitle: {
      ...TYPOGRAPHY.h3,

      color: COLORS.textPrimary,

      marginBottom: SPACING.xs,

      flexShrink: 1,

      flexWrap: 'wrap',
    },

    /* -----------------------------------------------------------------------
       SUBJECT
       ----------------------------------------------------------------------- */

    subjectRow: {
      flexDirection: 'row',

      flexWrap: 'wrap',

      marginBottom: SPACING.sm,
    },

    subjectChip: {
      backgroundColor: COLORS.background,

      borderRadius: BORDER_RADIUS.md,

      paddingVertical: SPACING.xs,

      paddingHorizontal: SPACING.sm,

      marginRight: SPACING.xs,

      marginBottom: SPACING.xs,
    },

    subjectChipText: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,
    },

    /* -----------------------------------------------------------------------
       META
       ----------------------------------------------------------------------- */

    metaGrid: {
      flexDirection: 'row',

      flexWrap: 'wrap',

      marginBottom: SPACING.sm,
    },

    metaItem: {
      flexDirection: 'row',

      alignItems: 'center',

      marginRight: SPACING.md,

      marginBottom: SPACING.xs,
    },

    metaValue: {
      ...TYPOGRAPHY.small,

      fontWeight: '500',

      color: COLORS.textPrimary,

      marginLeft: SPACING.xs,

      marginRight: SPACING.xs,
    },

    metaLabel: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,
    },

    /* -----------------------------------------------------------------------
       QUICK GLANCE
       ----------------------------------------------------------------------- */

    quickGlanceRow: {
      flexDirection: 'row',

      alignItems: 'center',

      backgroundColor: COLORS.background,

      borderRadius: BORDER_RADIUS.md,

      paddingVertical: SPACING.sm,

      paddingHorizontal: SPACING.sm,

      marginTop: SPACING.xs,

      flexWrap: 'wrap',
    },

    quickGlanceItem: {
      flexDirection: 'column',

      alignItems: 'center',

      paddingHorizontal: SPACING.sm,

      marginVertical: SPACING.xs,
    },

    quickGlanceValue: {
      ...TYPOGRAPHY.small,

      fontWeight: '600',

      color: COLORS.textPrimary,
    },

    quickGlanceLabel: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,
    },

    quickGlanceDivider: {
      width: 1,

      height: 24,

      backgroundColor: COLORS.border,

      marginHorizontal: SPACING.xs,
    },

    divider: {
      height: 1,

      backgroundColor: COLORS.border,

      marginVertical: SPACING.sm,
    },

    /* -----------------------------------------------------------------------
       PREVIOUS ATTEMPTS
       ----------------------------------------------------------------------- */

    prevAttemptRow: {
      flexDirection: 'row',

      justifyContent: 'space-around',

      marginBottom: SPACING.sm,

      flexWrap: 'wrap',
    },

    prevStat: {
      alignItems: 'center',

      marginVertical: SPACING.xs,

      minWidth: 60,
    },

    prevStatValue: {
      ...TYPOGRAPHY.h3,

      color: COLORS.textPrimary,
    },

    prevStatLabel: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,
    },

    practiceNotice: {
      flexDirection: 'row',

      alignItems: 'center',

      backgroundColor: COLORS.practiceBg,

      padding: SPACING.sm,

      borderRadius: BORDER_RADIUS.sm,

      marginVertical: SPACING.xs,
    },

    practiceNoticeText: {
      ...TYPOGRAPHY.small,

      color: COLORS.practice,

      marginLeft: SPACING.xs,

      flex: 1,

      flexWrap: 'wrap',
    },

    /* -----------------------------------------------------------------------
       BUTTONS
       ----------------------------------------------------------------------- */

    actionsRow: {
      flexDirection: 'row',

      justifyContent: 'space-between',

      alignItems: 'center',

      marginTop: SPACING.md,

      flexWrap: 'wrap',

      rowGap: SPACING.sm,

      columnGap: SPACING.sm,
    },

    primaryBtn: {
      flexDirection: 'row',

      alignItems: 'center',

      justifyContent: 'center',

      paddingVertical: SPACING.sm,

      paddingHorizontal: SPACING.md,

      borderRadius: BORDER_RADIUS.sm,

      backgroundColor: COLORS.primary,

      minHeight: CARD_MIN_HEIGHT_TOUCH,

      flexShrink: 1,
    },

    primaryBtnCompact: {
      paddingVertical: SPACING.xs,

      paddingHorizontal: SPACING.sm,

      minHeight: undefined,
    },

    primaryBtnText: {
      color: '#fff',

      fontWeight: '600',

      fontSize: TYPOGRAPHY.body.fontSize,

      marginLeft: SPACING.xs,

      flexShrink: 1,
    },

    secondaryBtn: {
      flexDirection: 'row',

      alignItems: 'center',

      justifyContent: 'center',

      paddingVertical: SPACING.sm,

      paddingHorizontal: SPACING.md,

      borderRadius: BORDER_RADIUS.sm,

      borderWidth: 1,

      borderColor: COLORS.primary,

      backgroundColor: 'transparent',

      minHeight: CARD_MIN_HEIGHT_TOUCH,

      flexShrink: 1,
    },

    secondaryBtnText: {
      color: COLORS.primary,

      fontWeight: '500',

      fontSize: TYPOGRAPHY.small.fontSize,

      marginLeft: SPACING.xs,

      flexShrink: 1,
    },

    /* -----------------------------------------------------------------------
       STATUS BADGE
       ----------------------------------------------------------------------- */

    statusPill: {
      flexDirection: 'row',

      alignItems: 'center',

      paddingVertical: SPACING.xs,

      paddingHorizontal: SPACING.sm,

      borderRadius: BORDER_RADIUS.md,

      alignSelf: 'flex-start',
    },

    statusPillText: {
      ...TYPOGRAPHY.tiny,

      fontWeight: '600',

      marginLeft: SPACING.xs,
    },

    /* -----------------------------------------------------------------------
       ATTEMPT HISTORY
       ----------------------------------------------------------------------- */

    sectionLabel: {
      ...TYPOGRAPHY.small,

      fontWeight: '600',

      color: COLORS.textPrimary,

      marginBottom: SPACING.xs,
    },

    historyRow: {
      flexDirection: 'row',

      alignItems: 'center',

      paddingVertical: SPACING.xs,

      borderBottomWidth: 1,

      borderBottomColor: COLORS.border,

      flexWrap: isTablet
        ? 'nowrap'
        : 'wrap',
    },

    historyRevisionBadge: {
      backgroundColor: COLORS.primary,

      borderRadius: BORDER_RADIUS.md,

      paddingVertical: SPACING.xs,

      paddingHorizontal: SPACING.xs,

      marginRight: SPACING.sm,
    },

    historyRevisionText: {
      color: '#fff',

      ...TYPOGRAPHY.tiny,

      fontWeight: '700',
    },

    historyScore: {
      ...TYPOGRAPHY.small,

      fontWeight: '500',

      color: COLORS.textPrimary,

      width: clamp(
        ms(60, 0.2),
        60,
        72
      ),
    },

    historyRank: {
      ...TYPOGRAPHY.small,

      color: COLORS.textSecondary,

      flex: 1,

      flexShrink: 1,
    },

    historyDate: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,

      marginLeft: SPACING.sm,
    },

    /* -----------------------------------------------------------------------
       SCORE DISTRIBUTION
       ----------------------------------------------------------------------- */

    chartHeaderRow: {
      flexDirection: 'row',

      justifyContent: 'space-between',

      alignItems: 'center',

      marginBottom: SPACING.xs,

      flexWrap: 'wrap',
    },

    chartSubtitle: {
      ...TYPOGRAPHY.small,

      color: COLORS.textSecondary,
    },

    chartCard: {
      backgroundColor: COLORS.background,

      borderRadius: BORDER_RADIUS.md,

      padding: SPACING.sm,
    },

    chartScrollContent: {
      flexDirection: 'row',

      alignItems: 'flex-end',

      paddingVertical: SPACING.xs,
    },

    chartBarCol: {
      flexDirection: 'column',

      alignItems: 'center',

      marginRight: isTablet
        ? SPACING.md
        : SPACING.xs,
    },

    chartBarValue: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,

      marginBottom: SPACING.xs,
    },

    chartBarValueActive: {
      fontWeight: '700',

      color: COLORS.gold,
    },

    chartBarTrack: {
      justifyContent: 'flex-end',
    },

    chartBar: {
      borderRadius: 4,

      borderWidth: 1,

      borderColor: COLORS.border,

      width: clamp(
        ms(28, 0.3),
        24,
        40
      ),
    },

    chartBarLabel: {
      ...TYPOGRAPHY.tiny,

      color: COLORS.textSecondary,

      marginTop: SPACING.xs,

      textAlign: 'center',
    },

    chartBarLabelActive: {
      fontWeight: '600',

      color: COLORS.gold,
    },

    chartYouBadge: {
      backgroundColor: COLORS.gold,

      borderRadius: BORDER_RADIUS.sm,

      paddingVertical: SPACING.xs,

      paddingHorizontal: SPACING.xs,

      marginTop: SPACING.xs,
    },

    chartYouBadgeText: {
      ...TYPOGRAPHY.tiny,

      fontWeight: '700',

      color: '#fff',
    },

    chartFootnote: {
      flexDirection: 'row',

      alignItems: 'center',

      marginTop: SPACING.sm,

      paddingTop: SPACING.xs,

      borderTopWidth: 1,

      borderTopColor: COLORS.border,

      flexWrap: 'wrap',
    },

    legendDot: {
      width: 8,

      height: 8,

      borderRadius: 4,

      marginRight: SPACING.xs,
    },

    chartFootnoteText: {
      ...TYPOGRAPHY.small,

      color: COLORS.textSecondary,

      flexShrink: 1,
    },

    /* -----------------------------------------------------------------------
       EMPTY STATE
       ----------------------------------------------------------------------- */

    emptyContainer: {
      flexDirection: 'column',

      alignItems: 'center',

      justifyContent: 'center',

      paddingVertical: SPACING.xxl,
    },

    emptyText: {
      ...TYPOGRAPHY.body,

      color: COLORS.textSecondary,

      marginTop: SPACING.sm,

      textAlign: 'center',

      paddingHorizontal: SPACING.xl,
    },
  });

  return {
    styles,
    COLORS,
    SPACING,
    TYPOGRAPHY,
    BORDER_RADIUS,
    SHADOW,

    deviceType,
    orientation,

    isTablet,
    isLandscape,

    numColumns: getNumColumns(width),
  };
}

/* =========================================================================
   HOOK
   ========================================================================= */

export function useResponsiveStyles() {
  const { width, height } = useWindowDimensions();

  return useMemo(
    () => createStyles(width, height),
    [width, height]
  );
}

/* =========================================================================
   CONVENIENCE RE-EXPORTS
   ========================================================================= */

export {
  scale,
  verticalScale,
  moderateScale,
  clamp,
};

/* =========================================================================
   CONTEXT
   ========================================================================= */

const ResponsiveStylesContext =
  createContext(null);

export function ResponsiveStylesProvider({
  children,
}) {
  const value = useResponsiveStyles();

  return React.createElement(
    ResponsiveStylesContext.Provider,
    { value },
    children
  );
}

export function useStyles() {
  const ctx = useContext(
    ResponsiveStylesContext
  );

  const fallback = useResponsiveStyles();

  return ctx || fallback;
}