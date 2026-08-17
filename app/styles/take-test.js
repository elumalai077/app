import { StyleSheet } from 'react-native';
const COLORS = {
  bg: '#F5F6FA',
  card: '#FFFFFF',
  text: '#1A1D29',
  subtext: '#6B7280',
  border: '#E9EAF0',
  primary: '#4F46E5',
  primaryTint: '#EEF0FF',
  success: '#16A34A',
  danger: '#DC2626',
  warning: '#F59E0B',
};

export default StyleSheet.create({
  // ========== Screen shells ==========
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: COLORS.subtext,
    fontWeight: '500',
  },
  errorDetail: {
    fontSize: 13,
    color: COLORS.subtext,
    textAlign: 'center',
    marginTop: -4,
  },
  submittingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(245,246,250,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    zIndex: 50,
  },

  // ========== Header ==========
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 88,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 88,
    justifyContent: 'flex-end',
  },
  headerIconBtn: {
    padding: 6,
    borderRadius: 8,
  },
  headerIconBtnDisabled: {
    opacity: 0.3,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  headerSubtitleCompact: {
    fontSize: 10.5,
    color: COLORS.subtext,
    marginTop: 1,
  },
  headerButton: {
    padding: 8,
    borderRadius: 8,
  },

  // ========== Timer pill ==========
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: COLORS.primaryTint,
    borderRadius: 12,
  },
  timerTextCompact: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text,
  },

  // ========== Submit pill ==========
  submitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  submitPillBadge: {
    backgroundColor: 'rgba(255,255,255,0.28)',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  submitPillBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },

  // ========== Marks info ==========
  marksBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  marksItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  marksDivider: {
    width: 1,
    height: 22,
    backgroundColor: COLORS.border,
  },
  marksLabel: {
    fontSize: 10,
    color: COLORS.subtext,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  marksValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },

  // ========== Filter chips ==========
  filterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 6,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primaryTint,
  },
  filterText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.subtext,
  },
  filterTextActive: {
    color: COLORS.primary,
  },
  filterCount: {
    marginLeft: 'auto',
    fontSize: 11,
    color: COLORS.subtext,
  },

  // ========== Question list area ==========
  listArea: {
    flex: 1,
    position: 'relative',
  },
  flatlist: {
    flex: 1,
  },
  flatlistContent: {
    flexGrow: 1,
  },
  flatlistItem: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  listItem: {
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  verticalList: {
    flex: 1,
  },
  verticalListContent: {
    paddingBottom: 16,
  },
  reviewListContent: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 24,
  },

  // ========== Swipe arrows & dots ==========
  arrowButton: {
    position: 'absolute',
    top: '46%',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(26,29,41,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 6 },
  arrowRight: { right: 6 },
  dotsContainer: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.border,
  },
  dotActive: {
    backgroundColor: COLORS.primary,
    width: 16,
  },

  // ========== Empty state ==========
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.subtext,
    textAlign: 'center',
  },

  // ========== Question card ==========
  questionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  questionNumberBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionNumberText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  questionMeta: {
    flex: 1,
  },
  questionTopic: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.subtext,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  questionText: {
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.text,
    marginBottom: 14,
  },

  // ========== Options ==========
  optionsContainer: {
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  selectedOption: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  optionCorrect: {
    borderColor: COLORS.success,
    backgroundColor: '#F0FDF4',
  },
  optionWrong: {
    borderColor: COLORS.danger,
    backgroundColor: '#FEF2F2',
  },
  optionText: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 20,
    color: COLORS.text,
  },
  selectedOptionText: {
    color: COLORS.text,
    fontWeight: '600',
  },
  optionTextCorrect: {
    color: COLORS.success,
  },
  optionTextWrong: {
    color: COLORS.danger,
  },
  optionLetter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionLetterText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.subtext,
  },
  optionLetterSelected: {
    borderColor: COLORS.primary,
    color: COLORS.primary,
  },

  // ========== Rich text helpers ==========
  richBold: {
    fontWeight: '700',
  },
  richItalic: {
    fontStyle: 'italic',
  },
  richSub: {
    fontSize: 10,
  },
  richSup: {
    fontSize: 10,
  },

  // ========== Assertion / Reason ==========
  arBlock: {
    backgroundColor: COLORS.bg,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    gap: 2,
  },
  arTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.subtext,
    marginTop: 4,
  },
  arLine: {
    fontSize: 14,
    lineHeight: 19,
    color: COLORS.text,
  },

  // ========== Matching ==========
  matchTable: {
    marginBottom: 10,
    gap: 6,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  matchCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
  },
  matchIndex: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.subtext,
  },
  matchText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.text,
  },

  // ========== Results screen ==========
  resultsScroll: {
    flex: 1,
  },
  resultsContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  resultsHeader: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
  },
  resultsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  resultsSubtitle: {
    fontSize: 13,
    color: COLORS.subtext,
    textAlign: 'center',
    lineHeight: 19,
  },

  scoreCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 24,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  scoreLabel: {
    fontSize: 14,
    color: COLORS.subtext,
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },

  statsGrid: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 16,
    marginBottom: 24,
  },
  statsItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statsValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  statsLabel: {
    fontSize: 11,
    color: COLORS.subtext,
  },

  resultsActions: {
    flexDirection: 'row',
    gap: 10,
  },
  resultButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  resultButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  // ========== Review indicator ==========
  resultIndicator: {
    marginLeft: 'auto',
  },
});