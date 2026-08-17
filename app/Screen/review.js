import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Platform,
  ToastAndroid,
  Alert,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { apiCall } from '../../services/api';

const API_BASE = "https://vwto9mh9h9.execute-api.ap-south-1.amazonaws.com/dev";

const REVIEW_API = `${API_BASE}/App_MockTest_GetTestReview`;

// ============================================================
// RICH TEXT HELPERS
// ============================================================
function parseRichText(text = "") {
  const segments = [];
  const regex = /\*\*(.+?)\*\*|_(.+?)_|~(.+?)~|\^(.+?)\^/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: "text",
        content: text.slice(lastIndex, match.index),
      });
    }

    if (match[1] !== undefined) {
      segments.push({ type: "bold", content: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ type: "italic", content: match[2] });
    } else if (match[3] !== undefined) {
      segments.push({ type: "sub", content: match[3] });
    } else if (match[4] !== undefined) {
      segments.push({ type: "sup", content: match[4] });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ type: "text", content: text.slice(lastIndex) });
  }

  return segments;
}

function RichText({ text, style, numberOfLines }) {
  const segments = useMemo(() => parseRichText(text || ""), [text]);

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {segments.map((seg, i) => {
        switch (seg.type) {
          case "bold":
            return (
              <Text key={i} style={styles.richBold}>
                {seg.content}
              </Text>
            );
          case "italic":
            return (
              <Text key={i} style={styles.richItalic}>
                {seg.content}
              </Text>
            );
          case "sub":
            return (
              <Text key={i} style={styles.richSub}>
                {seg.content}
              </Text>
            );
          case "sup":
            return (
              <Text key={i} style={styles.richSup}>
                {seg.content}
              </Text>
            );
          default:
            return <Text key={i}>{seg.content}</Text>;
        }
      })}
    </Text>
  );
}

// ============================================================
// RICH TEXT -> HTML (for PDF export)
// ============================================================
function richTextToHTML(text = "") {
  const escaped = String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/~(.+?)~/g, "<sub>$1</sub>")
    .replace(/\^(.+?)\^/g, "<sup>$1</sup>");
}

// ============================================================
// MAIN REVIEW SCREEN
// ============================================================

function Review() {
  const { Testid } = useLocalSearchParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRevision, setSelectedRevision] = useState(null);
  const [filter, setFilter] = useState("all");
  const [expandedExplanations, setExpandedExplanations] = useState({});

  // PDF export state
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  // ============================================================
  // FETCH REVIEW
  // ============================================================



const fetchReview = useCallback(
  async ({ silent = false } = {}) => {
    try {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const result = await apiCall(
        `${REVIEW_API}/${encodeURIComponent(String(Testid))}`,
        {
          method: "GET",
        }
      );

      if (!result?.success) {
        throw new Error(
          result?.message || "Failed to load review"
        );
      }

      setData(result);

      if (
        Array.isArray(result.userResult) &&
        result.userResult.length > 0
      ) {
        const latest = [...result.userResult].sort(
          (a, b) => Number(b.revision) - Number(a.revision)
        )[0];

        setSelectedRevision(latest);
      } else {
        setSelectedRevision(null);
      }
    } catch (error) {
      console.log("Review API Error:", error);

      // Optionally:
      // setError(error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  },
  [Testid]
);

  useEffect(() => {
    fetchReview();
  }, [fetchReview]);

  const onRefresh = useCallback(() => {
    fetchReview({ silent: true });
  }, [fetchReview]);

  // ============================================================
  // DERIVED DATA
  // ============================================================
  const testDetails = data?.testDetails || {};
  const questions = data?.questions || [];
  const revisions = useMemo(
    () => [...(data?.userResult || [])].sort((a, b) => b.revision - a.revision),
    [data],
  );

  // Build a map: questionNumber -> correctAnswer (from testDetails.answers)
  const answerMap = useMemo(() => {
    const map = {};
    testDetails.answers?.forEach((ans, idx) => {
      const q = questions[idx];
      if (q) {
        const qNum = q.questionNumber;
        if (qNum !== undefined) {
          map[qNum] = ans;
        }
      }
    });
    return map;
  }, [testDetails.answers, questions]);

  // Normalize answer to uppercase letter (e.g., "B" or 1 -> "B")
  const normalizeAnswer = useCallback((ans) => {
    if (ans === null || ans === undefined) return null;
    const str = String(ans).trim();
    if (/^[A-Z]$/i.test(str)) return str.toUpperCase();
    const num = Number(str);
    if (!isNaN(num) && num >= 0 && num < 26) {
      return String.fromCharCode(65 + num);
    }
    return str.toUpperCase();
  }, []);

  // Helper to get correct answer for a given question object
  const getCorrectAnswer = useCallback(
    (question) => {
      if (
        question?.questionNumber !== undefined &&
        answerMap[question.questionNumber] !== undefined
      ) {
        return answerMap[question.questionNumber];
      }
      if (question?.correctAnswer !== undefined) {
        return normalizeAnswer(question.correctAnswer);
      }
      return null;
    },
    [answerMap, normalizeAnswer],
  );

  // Get answer for a question from selected revision
  const getUserAnswer = useCallback(
    (question) => {
      const answers = selectedRevision?.answers || [];
      const idx = questions.findIndex(
        (q) => q.questionNumber === question.questionNumber,
      );
      if (idx === -1) return null;
      const raw = answers[idx];
      if (raw === null || raw === undefined || raw === "") return null;
      return normalizeAnswer(raw);
    },
    [selectedRevision, questions, normalizeAnswer],
  );

  // Determine if user's answer is correct
  const isCorrect = useCallback(
    (question) => {
      const userAns = getUserAnswer(question);
      if (userAns === null) return null; // unanswered
      const correctAns = getCorrectAnswer(question);
      if (correctAns === null) return null;
      return userAns === correctAns;
    },
    [getUserAnswer, getCorrectAnswer],
  );

  // ============================================================
  // FILTERED QUESTIONS
  // ============================================================
  const filteredQuestions = useMemo(() => {
    return questions
      .map((question, index) => ({ question, index }))
      .filter(({ question }) => {
        if (filter === "all") return true;

        const userAns = getUserAnswer(question);
        if (filter === "unanswered") {
          return userAns === null;
        }

        const correct = isCorrect(question);
        if (filter === "correct") return correct === true;
        if (filter === "wrong") return correct === false;

        return true;
      });
  }, [questions, selectedRevision, filter, getUserAnswer, isCorrect]);

  // ============================================================
  // KEYBOARD SUPPORT (Arrow Up/Down to toggle explanation)
  // ============================================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      const firstWithExplanation = questions.findIndex((q) => q.explanation);
      if (firstWithExplanation === -1) return;

      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        setExpandedExplanations((prev) => ({
          ...prev,
          [firstWithExplanation]: !prev[firstWithExplanation],
        }));
        e.preventDefault();
      }
    };

    if (
      typeof window !== "undefined" &&
      typeof window.addEventListener === "function"
    ) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [questions]);

  // ============================================================
  // TOGGLE EXPLANATION
  // ============================================================
  const toggleExplanation = (index) => {
    setExpandedExplanations((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // ============================================================
  // PDF EXPORT - UPDATED VERSION
  // ============================================================
  const buildExportHTML = useCallback(
    (mode) => {
      const showAnswers = mode === "answers_inline";
      const showAnswerKey = mode === "answers_end";
      const questionsHTML = filteredQuestions
        .map(({ question }, i) => {
          const correctAns = getCorrectAnswer(question);
          const optionsHTML = (question.options || [])
            .map((option, index) => {
              const letter = String.fromCharCode(65 + index);
              const isCorrect = showAnswers && letter === correctAns;
              return ` <div class="option ${isCorrect ? "correct" : ""}"> <b>${letter}.</b> <span>${richTextToHTML(option)}</span> ${isCorrect ? '<b class="correct-text"> ✓ Correct</b>' : ""} </div> `;
            })
            .join("");
          const explanationHTML =
            showAnswers && question.explanation
              ? ` <div class="explanation"> <b>Explanation:</b> ${richTextToHTML(question.explanation)} </div> `
              : "";
          return ` <div class="question"> <div class="question-title"> Q${question.questionNumber ?? i + 1}. ${richTextToHTML(question.question)} </div> <div class="options"> ${optionsHTML} </div> ${explanationHTML} </div> `;
        })
        .join("");
      const answerKeyHTML = showAnswerKey
        ? ` <div class="answer-key"> <h2>Answer Key</h2> ${filteredQuestions
            .map(({ question }, i) => {
              const answer = getCorrectAnswer(question);
              return ` <span> Q${question.questionNumber ?? i + 1}: <b>${answer || "-"}</b> </span> `;
            })
            .join(" &nbsp;&nbsp; ")} </div> `
        : "";
      return ` <html> <head> <meta charset="UTF-8" /> <style> body { font-family: Arial, sans-serif; padding: 35px 25px; color: #222; font-size: 14px; line-height: 1.6; } h1 { font-size: 22px; margin-bottom: 35px; } /* Question */ .question { margin-bottom: 35px; padding-top: 20px; page-break-inside: avoid; } .question-title { font-weight: bold; font-size: 15px; margin-bottom: 12px; } /* Options - NO BOX */ .option { padding: 4px 0; margin: 3px 0; } .option b:first-child { display: inline-block; width: 22px; } .correct { color: #16803c; font-weight: 600; } .correct-text { margin-left: 6px; } /* Explanation */ .explanation { margin-top: 12px; padding: 8px 0; color: #444; } /* Answer Key */ .answer-key { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ccc; page-break-before: always; } .answer-key span { display: inline-block; margin: 5px 8px 5px 0; } @page { margin: 20px; } </style> </head> <body> <h1>${testDetails.title || "Test Review"}</h1> ${questionsHTML} ${answerKeyHTML} </body> </html> `;
    },
    [filteredQuestions, getCorrectAnswer, testDetails],
  );

  const handleExportPDF = async (mode) => {
    try {
      setExporting(true);
      setExportMessage("Preparing PDF...");

      const html = buildExportHTML(mode);
      const { uri } = await Print.printToFileAsync({
        html,
        base64: false,
      });

      if (!uri) {
        throw new Error("Failed to generate PDF");
      }

      const safeTitle = (testDetails?.title || "Test_Review")
        .replace(/[^a-z0-9]+/gi, "_")
        .substring(0, 50);

      const modeSuffix =
        mode === "answers_inline"
          ? "with_answers_and_explanations"
          : mode === "answers_end"
            ? "with_answer_key"
            : "questions_only";

      const fileName = `${safeTitle}_${modeSuffix}.pdf`;

      console.log("PDF generated:", uri);

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        throw new Error("Sharing is not available on this device");
      }

      setExportMessage("Opening save/share options...");

      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `Save ${fileName}`,
        UTI: "com.adobe.pdf",
      });

      setExportMessage("✅ PDF ready");

      if (Platform.OS === "android") {
        ToastAndroid.show("PDF ready to save/share", ToastAndroid.SHORT);
      }

      setTimeout(() => {
        setExportModalVisible(false);
        setExportMessage("");
      }, 1200);
    } catch (error) {
      console.error("PDF Export Error:", error);
      setExportMessage(`❌ ${error?.message || "Failed to export PDF"}`);
      setTimeout(() => {
        setExportMessage("");
        setExportModalVisible(false);
      }, 4000);
    } finally {
      setExporting(false);
    }
  };

  // ============================================================
  // LOADING / EMPTY / ERROR
  // ============================================================
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Loading review...</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={50} color="#999" />
        <Text style={styles.emptyText}>Unable to load review</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => fetchReview()}
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ============================================================
  // RENDER QUESTION
  // ============================================================
  const renderQuestion = ({ question, index }) => {
    const userAns = getUserAnswer(question);
    const correctAns = getCorrectAnswer(question);
    const isExpanded = expandedExplanations[index] || false;
    const status = isCorrect(question); // true/false/null

    const getOptionLetter = (idx) => String.fromCharCode(65 + idx);

    const getOptionStyle = (optionLetter) => {
      const isCorrectOption = correctAns && optionLetter === correctAns;
      const isUserOption = userAns && optionLetter === userAns;

      if (isCorrectOption) {
        return styles.optionCorrect;
      } else if (isUserOption && status === false) {
        return styles.optionWrong;
      } else {
        return styles.optionDefault;
      }
    };

    return (
      <View
        key={`${selectedRevision?.revision}-${question.questionNumber}`}
        style={styles.questionCard}
      >
        <View style={styles.questionHeader}>
          <Text style={styles.questionNumber}>Q{question.questionNumber}</Text>
          <View style={styles.topicBadge}>
            <Text style={styles.topicText}>{question.topic || "General"}</Text>
          </View>
        </View>

        <RichText text={question.question} style={styles.questionText} />

        {question.options?.map((option, optIndex) => {
          const optionLetter = getOptionLetter(optIndex);
          const optionStyle = getOptionStyle(optionLetter);

          return (
            <View key={optIndex} style={[styles.option, optionStyle]}>
              <View style={[styles.optionCircle, optionStyle]}>
                <Text
                  style={[
                    styles.optionLetter,
                    optionStyle === styles.optionCorrect &&
                      styles.optionLetterCorrect,
                    optionStyle === styles.optionWrong &&
                      styles.optionLetterWrong,
                  ]}
                >
                  {optionLetter}
                </Text>
              </View>
              <RichText
                text={option}
                style={[
                  styles.optionText,
                  optionStyle === styles.optionCorrect &&
                    styles.optionTextCorrect,
                  optionStyle === styles.optionWrong && styles.optionTextWrong,
                ]}
              />
            </View>
          );
        })}

        {question.explanation && (
          <View style={styles.explanationContainer}>
            <TouchableOpacity
              style={styles.explanationToggle}
              onPress={() => toggleExplanation(index)}
            >
              <Text style={styles.explanationToggleText}>
                {isExpanded ? "Hide Explanation" : "Show Explanation"}
              </Text>
              <Ionicons
                name={isExpanded ? "arrow-up" : "arrow-down"}
                size={20}
                color="#6366F1"
              />
            </TouchableOpacity>
            {isExpanded && (
              <View style={styles.explanationBox}>
                <RichText
                  text={question.explanation}
                  style={styles.explanationText}
                />
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  // ============================================================
  // MAIN RENDER
  // ============================================================
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Review</Text>
          <Text style={styles.headerSubtitle}>{testDetails.title}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setExportModalVisible(true)}
          style={styles.downloadButton}
        >
          <Ionicons name="download-outline" size={20} color="#6366F1" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Test Summary */}
        <View style={styles.testCard}>
          <Text style={styles.testTitle}>{testDetails.title}</Text>
          <View style={styles.testInfoRow}>
            <InfoItem
              icon="help-circle-outline"
              value={testDetails.totalQuestions}
              label="Questions"
            />
            <InfoItem
              icon="trophy-outline"
              value={testDetails.totalMarks}
              label="Marks"
            />
            <InfoItem
              icon="time-outline"
              value={`${testDetails.maxDuration}m`}
              label="Duration"
            />
          </View>
        </View>

        {/* Revision History */}
        {revisions.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Revision History</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.revisionScroll}
            >
              {revisions.map((revision) => {
                const active = selectedRevision?.revision === revision.revision;
                return (
                  <TouchableOpacity
                    key={revision.revision}
                    onPress={() => {
                      setSelectedRevision(revision);
                      setFilter("all");
                      setExpandedExplanations({});
                    }}
                    style={[
                      styles.revisionCard,
                      active && styles.activeRevisionCard,
                    ]}
                  >
                    <View style={styles.revisionTop}>
                      <Text
                        style={[
                          styles.revisionTitle,
                          active && styles.activeRevisionText,
                        ]}
                      >
                        Revision {revision.revision}
                      </Text>
                      {active && (
                        <Ionicons
                          name="checkmark-circle"
                          size={19}
                          color="#6366F1"
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.revisionMarks,
                        active && styles.activeRevisionText,
                      ]}
                    >
                      {revision.markGet} / {revision.totalMark}
                    </Text>
                    <Text
                      style={[
                        styles.revisionPercentage,
                        {
                          color: active
                            ? "#4F46E5"
                            : getScoreColor(revision.percentage),
                        },
                      ]}
                    >
                      {revision.percentage}%
                    </Text>
                    <View style={styles.statsRow}>
                      <Stat label="✓" value={revision.correctCount} />
                      <Stat label="✗" value={revision.wrongCount} />
                      <Stat label="—" value={revision.unansweredCount} />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        ) : (
          <View style={styles.noRevisionsBox}>
            <Ionicons name="document-text-outline" size={40} color="#9CA3AF" />
            <Text style={styles.noRevisionsText}>No attempts yet</Text>
          </View>
        )}

        {/* Selected Revision Summary */}
        {selectedRevision && (
          <>
            <View style={styles.selectedSummary}>
              <View>
                <Text style={styles.selectedRevisionTitle}>
                  Revision {selectedRevision.revision}
                </Text>
                <Text style={styles.dateText}>
                  {new Date(selectedRevision.createdAt).toLocaleString()}
                </Text>
              </View>
              <Text style={styles.bigPercentage}>
                {selectedRevision.percentage}%
              </Text>
            </View>
            <View style={styles.summaryGrid}>
              <SummaryItem
                icon="checkmark-circle"
                label="Correct"
                value={selectedRevision.correctCount}
                type="correct"
              />
              <SummaryItem
                icon="close-circle"
                label="Wrong"
                value={selectedRevision.wrongCount}
                type="wrong"
              />
              <SummaryItem
                icon="remove-circle"
                label="Unanswered"
                value={selectedRevision.unansweredCount}
                type="unanswered"
              />
              <SummaryItem
                icon="trophy"
                label="Marks"
                value={selectedRevision.markGet}
                type="marks"
              />
            </View>
          </>
        )}

        {/* Questions Section */}
        <View style={styles.questionSectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedRevision
              ? `Revision ${selectedRevision.revision} Questions`
              : "Questions"}
          </Text>
          <Text style={styles.questionCount}>
            {filteredQuestions.length} / {questions.length}
          </Text>
        </View>

        {/* Filter chips */}
        <View style={styles.filterRow}>
          {[
            { key: "all", label: "All" },
            { key: "correct", label: "Correct" },
            { key: "wrong", label: "Wrong" },
            { key: "unanswered", label: "Unanswered" },
          ].map((item) => {
            const active = filter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {filteredQuestions.length === 0 ? (
          <View style={styles.noResultsBox}>
            <Ionicons name="search-outline" size={28} color="#9CA3AF" />
            <Text style={styles.noResultsText}>
              No questions match this filter
            </Text>
          </View>
        ) : (
          filteredQuestions.map(renderQuestion)
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Export Options Modal */}
      <Modal
        visible={exportModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!exporting) {
            setExportModalVisible(false);
            setExportMessage("");
          }
        }}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => {
            if (!exporting) {
              setExportModalVisible(false);
              setExportMessage("");
            }
          }}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalCard}>
            <Text style={styles.modalTitle}>Download PDF</Text>
            <Text style={styles.modalSubtitle}>Choose what to include</Text>

            {[
              {
                mode: "questions",
                icon: "document-text-outline",
                title: "Questions Only",
                desc: "Question text and options — no answers",
              },
              {
                mode: "answers_inline",
                icon: "checkmark-done-outline",
                title: "Questions + Answers (Inline) + Explanations",
                desc: "Correct option marked inline, with explanation for each question",
              },
              {
                mode: "answers_end",
                icon: "school-outline",
                title: "Questions + Answer Key (At End)",
                desc: "No answers inline, only answer key at the end (no explanations)",
              },
            ].map((item) => (
              <TouchableOpacity
                key={item.mode}
                style={[
                  styles.exportOption,
                  exporting && styles.exportOptionDisabled,
                ]}
                disabled={exporting}
                onPress={() => handleExportPDF(item.mode)}
              >
                <View style={styles.exportOptionIcon}>
                  <Ionicons name={item.icon} size={20} color="#6366F1" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exportOptionTitle}>{item.title}</Text>
                  <Text style={styles.exportOptionDesc}>{item.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#C7CBD1" />
              </TouchableOpacity>
            ))}

            {exporting ? (
              <View style={styles.exportingRow}>
                <ActivityIndicator size="small" color="#6366F1" />
                <Text style={styles.exportingText}>{exportMessage}</Text>
              </View>
            ) : exportMessage ? (
              <View style={styles.exportMessageRow}>
                <Text style={styles.exportMessageText}>{exportMessage}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => {
                if (!exporting) {
                  setExportModalVisible(false);
                  setExportMessage("");
                }
              }}
              disabled={exporting}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

// ============================================================
// HELPER COMPONENTS
// ============================================================

function InfoItem({ icon, value, label }) {
  return (
    <View style={styles.infoItem}>
      <Ionicons name={icon} size={21} color="#6366F1" />
      <Text style={styles.infoValue}>{value}</Text>
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
  );
}

function Stat({ label, value }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function SummaryItem({ icon, label, value, type }) {
  return (
    <View style={styles.summaryItem}>
      <Ionicons
        name={icon}
        size={22}
        color={
          type === "correct"
            ? "#16A34A"
            : type === "wrong"
              ? "#DC2626"
              : type === "unanswered"
                ? "#6B7280"
                : "#6366F1"
        }
      />
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================
const getScoreColor = (percentage) => {
  const value = Number(percentage) || 0;
  if (value >= 75) return "#16A34A";
  if (value >= 40) return "#D97706";
  return "#DC2626";
};

// ============================================================
// STYLES
// ============================================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7FB",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7F7FB",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#6B7280",
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#6366F1",
  },
  retryText: {
    color: "#fff",
    fontWeight: "700",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingTop: 55,
    paddingBottom: 16,
    backgroundColor: "#fff",
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    backgroundColor: "#F3F4F6",
  },
  downloadButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
    backgroundColor: "#EEF2FF",
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#111827",
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: "#6B7280",
  },
  content: {
    padding: 16,
  },
  testCard: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: "#fff",
    marginBottom: 22,
  },
  testTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 18,
  },
  testInfoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  infoItem: {
    alignItems: "center",
    flex: 1,
  },
  infoValue: {
    marginTop: 5,
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  infoLabel: {
    marginTop: 2,
    fontSize: 11,
    color: "#6B7280",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 12,
  },
  revisionScroll: {
    paddingBottom: 8,
  },
  revisionCard: {
    width: 165,
    padding: 15,
    marginRight: 12,
    borderRadius: 18,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  activeRevisionCard: {
    borderColor: "#6366F1",
    backgroundColor: "#EEF2FF",
  },
  revisionTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  revisionTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#374151",
  },
  activeRevisionText: {
    color: "#4F46E5",
  },
  revisionMarks: {
    marginTop: 12,
    fontSize: 22,
    fontWeight: "900",
    color: "#111827",
  },
  revisionPercentage: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "700",
  },
  statsRow: {
    flexDirection: "row",
    marginTop: 12,
    justifyContent: "space-between",
  },
  stat: {
    alignItems: "center",
  },
  statLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#6B7280",
  },
  statValue: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
  },
  selectedSummary: {
    marginTop: 18,
    padding: 18,
    borderRadius: 18,
    backgroundColor: "#6366F1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectedRevisionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#fff",
  },
  dateText: {
    marginTop: 5,
    fontSize: 11,
    color: "#E0E7FF",
  },
  bigPercentage: {
    fontSize: 28,
    fontWeight: "900",
    color: "#fff",
  },
  summaryGrid: {
    flexDirection: "row",
    marginTop: 12,
    marginBottom: 24,
    backgroundColor: "#fff",
    borderRadius: 18,
    paddingVertical: 16,
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#F0F0F0",
  },
  summaryValue: {
    marginTop: 5,
    fontSize: 18,
    fontWeight: "900",
    color: "#111827",
  },
  summaryLabel: {
    marginTop: 2,
    fontSize: 10,
    color: "#6B7280",
  },
  questionSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  questionCount: {
    fontSize: 12,
    color: "#6B7280",
  },
  filterRow: {
    flexDirection: "row",
    marginTop: 12,
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: "#6366F1",
    borderColor: "#6366F1",
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6B7280",
  },
  filterChipTextActive: {
    color: "#fff",
  },
  noResultsBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    backgroundColor: "#fff",
    borderRadius: 18,
  },
  noResultsText: {
    marginTop: 8,
    fontSize: 13,
    color: "#9CA3AF",
  },
  noRevisionsBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 30,
    backgroundColor: "#fff",
    borderRadius: 18,
    marginBottom: 20,
  },
  noRevisionsText: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
  questionCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 17,
    marginBottom: 14,
  },
  questionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  questionNumber: {
    fontSize: 14,
    fontWeight: "900",
    color: "#6366F1",
  },
  topicBadge: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  topicText: {
    fontSize: 10,
    color: "#6B7280",
    fontWeight: "700",
  },
  questionText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 14,
  },
  richBold: {
    fontWeight: "900",
  },
  richItalic: {
    fontStyle: "italic",
  },
  richSub: {
    fontSize: 11,
    top: 4,
  },
  richSup: {
    fontSize: 11,
    top: -6,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 13,
    marginBottom: 8,
    backgroundColor: "#F9FAFB",
  },
  optionDefault: {
    backgroundColor: "#F9FAFB",
  },
  optionCorrect: {
    backgroundColor: "#DCFCE7",
    borderWidth: 1,
    borderColor: "#16A34A",
  },
  optionWrong: {
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#DC2626",
  },
  optionCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    backgroundColor: "#E5E7EB",
  },
  optionLetter: {
    fontSize: 12,
    fontWeight: "800",
    color: "#4B5563",
  },
  optionLetterCorrect: {
    color: "#16A34A",
  },
  optionLetterWrong: {
    color: "#DC2626",
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    color: "#374151",
  },
  optionTextCorrect: {
    color: "#16A34A",
    fontWeight: "700",
  },
  optionTextWrong: {
    color: "#DC2626",
    fontWeight: "700",
  },
  explanationContainer: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    paddingTop: 10,
  },
  explanationToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 6,
  },
  explanationToggleText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6366F1",
  },
  explanationBox: {
    marginTop: 8,
    padding: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 10,
  },
  explanationText: {
    fontSize: 14,
    lineHeight: 20,
    color: "#374151",
  },
  // Export modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(17,24,39,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
    marginBottom: 16,
  },
  exportOption: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  exportOptionDisabled: {
    opacity: 0.5,
  },
  exportOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#EEF2FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  exportOptionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
  },
  exportOptionDesc: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 2,
  },
  exportingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
  },
  exportingText: {
    marginLeft: 8,
    fontSize: 13,
    color: "#6B7280",
  },
  exportMessageRow: {
    marginTop: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  exportMessageText: {
    fontSize: 13,
    color: "#16A34A",
    fontWeight: "600",
  },
  modalCloseButton: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  modalCloseText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#6B7280",
  },
});

export default Review;
