import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View,
  StyleSheet,
  Platform,
  Modal,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Linking,
} from "react-native";

import { useRouter } from "expo-router";

import PostHeader from "./PostHeader";
import PostImage from "./PostImage";
import PostText from "./PostText";
import PostPoll from "./PostPoll";
import PostQuiz from "./PostQuiz";
import PostFooter from "./PostFooter";
import MockTestCard from "./MockTestCard";
import { postAction } from "../../services/api";

import colors from "../styles/colors";
import spacing from "../styles/spacing";

// Adjust this to match however your API actually signals an expired/invalid
// access token (401 status, a specific error code, a message string, etc).
const isAuthError = (error) => {
  const status = error?.status ?? error?.response?.status;
  if (status === 401) return true;

  const code = error?.code ?? error?.response?.data?.code;
  if (code === "TOKEN_EXPIRED" || code === "UNAUTHORIZED") return true;

  const message = String(error?.message || "").toLowerCase();
  return message.includes("expired") || message.includes("unauthorized");
};

const PostCard = ({ post, onPress, onMenuPress }) => {
  const router = useRouter();

  const {
    id,
    type,
    username,
    profileImage,
    time,
    images,
    image,
    text,
    texts,
    description,
    pinned,
    question,
    options,
    title,
    questions,
  } = post;

  const [liked, setLiked] = useState(!!post.liked);
  const [saved, setSaved] = useState(!!post.saved);
  const [likes, setLikes] = useState(post.likes ?? 0);
  const [saves, setSaves] = useState(post.saves ?? 0);
  const [descriptionVisible, setDescriptionVisible] = useState(false);

  useEffect(() => {
    setLiked(!!post.liked);
    setSaved(!!post.saved);
    setLikes(post.likes ?? 0);
    setSaves(post.saves ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, post.liked, post.saved, post.likes, post.saves]);

  const descriptionText = useMemo(() => {
    const flattenText = (value) => {
      if (typeof value === "string") return value;
      if (!Array.isArray(value)) return "";

      return value
        .map((item) => {
          if (typeof item === "string") return item;
          if (Array.isArray(item)) {
            return item
              .map((run) => (typeof run === "string" ? run : run?.text || ""))
              .join("");
          }
          return item?.text || "";
        })
        .join(" ");
    };

    const contentText = flattenText(texts) || flattenText(text);

    return (
      description ||
      contentText ||
      question ||
      "No description available for this post."
    );
  }, [description, question, text, texts]);

  const handleToggleLike = useCallback(async () => {
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikes((prevLikes) => Math.max(0, prevLikes + (nextLiked ? 1 : -1)));

    try {
      await postAction(id, 'like', nextLiked);
    } catch (error) {
      // Revert the optimistic update since the request didn't succeed.
      setLiked(!nextLiked);
      setLikes((prevLikes) => Math.max(0, prevLikes + (nextLiked ? -1 : 1)));

      if (isAuthError(error)) {
        console.log('[PostCard] access token expired, redirecting to login');
        router.replace('/login');
        return;
      }

      console.log('[PostCard] like action failed', error?.message || error);
    }
  }, [id, liked, router]);

  const handleToggleSave = useCallback(async () => {
    const nextSaved = !saved;
    setSaved(nextSaved);
    setSaves((prevSaves) => Math.max(0, prevSaves + (nextSaved ? 1 : -1)));

    try {
      await postAction(id, 'save', nextSaved);
    } catch (error) {
      // Revert the optimistic update since the request didn't succeed.
      setSaved(!nextSaved);
      setSaves((prevSaves) => Math.max(0, prevSaves + (nextSaved ? -1 : 1)));

      if (isAuthError(error)) {
        console.log('[PostCard] access token expired, redirecting to login');
        router.replace('/login');
        return;
      }

      console.log('[PostCard] save action failed', error?.message || error);
    }
  }, [id, saved, router]);

  const handleMenuPress = useCallback(() => {
    setDescriptionVisible(true);
    onMenuPress?.(post);
  }, [onMenuPress, post]);

  const handleReadMore = useCallback(() => {
    setDescriptionVisible(true);
  }, []);

  const closeDescription = useCallback(() => {
    setDescriptionVisible(false);
  }, []);

  const parsedDescription = useMemo(() => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = urlRegex.exec(descriptionText)) !== null) {
      const { index } = match;
      if (index > lastIndex) {
        parts.push({
          text: descriptionText.slice(lastIndex, index),
          link: false,
        });
      }
      parts.push({ text: match[0], link: true });
      lastIndex = index + match[0].length;
    }

    if (lastIndex < descriptionText.length) {
      parts.push({ text: descriptionText.slice(lastIndex), link: false });
    }

    return parts;
  }, [descriptionText]);

  const renderRichText = useCallback((value) => {
    if (!value) return null;

    const normalize = (input) => {
      if (typeof input === "string") {
        return [[{ text: input }]];
      }
      if (!Array.isArray(input) || input.length === 0) {
        return [];
      }

      const first = input[0];
      if (Array.isArray(first)) {
        return input.map((slide) =>
          slide.filter(
            (run) => run && typeof run.text === "string" && run.text.length > 0,
          ),
        );
      }

      const isRunsArray = input.every(
        (entry) =>
          entry && typeof entry === "object" && typeof entry.text === "string",
      );
      if (isRunsArray) {
        return [
          input.filter(
            (run) => run && typeof run.text === "string" && run.text.length > 0,
          ),
        ];
      }

      return [[{ text: String(input) }]];
    };

    const slides = normalize(value);
    if (slides.length === 0) return null;

    return slides.map((slide, slideIndex) => (
      <View key={`slide-${slideIndex}`} style={styles.modalSlide}>
        {slide.map((run, runIndex) => (
          <Text
            key={`run-${slideIndex}-${runIndex}`}
            style={[
              styles.modalText,
              run.bold && styles.modalBold,
              run.italic && styles.modalItalic,
            ]}
          >
            {run.text}
          </Text>
        ))}
      </View>
    ));
  }, []);

  const handleLinkPress = useCallback(async (url) => {
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    }
  }, []);

  // Mock test posts now render the same header as every other post type,
  // but skip the description modal/read-more chrome. All hooks above still
  // run unconditionally, so this stays compliant with the Rules of Hooks.
  if (type === "mocktest") {
    return (
      <View style={styles.card}>
        <PostHeader
          profileImage={profileImage}
          username={username}
          time={time}
        
          onMenuPress={handleMenuPress}
        />
        <MockTestCard data={post} />
        <PostFooter
          liked={liked}
          saved={saved}
          likes={likes}
          saves={saves}
          onToggleLike={handleToggleLike}
          onToggleSave={handleToggleSave}
        />
      </View>
    );
  }

  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      android_ripple={{ color: colors.overlay }}
    >
      <PostHeader
        profileImage={profileImage}
        username={username}
        time={time}
        pinned={pinned}
        onMenuPress={handleMenuPress}
      />

      <View style={type === "image" ? styles.imageContent : styles.textContent}>
        {type === "image" ? (
          <PostImage
            images={images}
            uri={image}
            description={description}
            onReadMore={handleReadMore}
          />
        ) : type === "poll" ? (
          <PostPoll question={question} options={options} />
        ) : type === "quiz" ? (
          <PostQuiz title={title} questions={questions} />
        ) : (
          <PostText text={text} texts={texts} onReadMore={handleReadMore} />
        )}
      </View>

      <PostFooter
        liked={liked}
        saved={saved}
        likes={likes}
        saves={saves}
        onToggleLike={handleToggleLike}
        onToggleSave={handleToggleSave}
      />

      <Modal
        visible={descriptionVisible}
        animationType="slide"
        transparent
        onRequestClose={closeDescription}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Description</Text>
            <ScrollView style={styles.modalBody}>
              <View>
                {type === "text" &&
                (Array.isArray(text) || Array.isArray(texts)) ? (
                  renderRichText(texts || text)
                ) : (
                  <Text style={styles.modalText}>
                    {parsedDescription.map((part, index) =>
                      part.link ? (
                        <Text
                          key={index}
                          style={styles.modalLink}
                          onPress={() => handleLinkPress(part.text)}
                        >
                          {part.text}
                        </Text>
                      ) : (
                        <Text key={index} style={styles.modalText}>
                          {part.text}
                        </Text>
                      ),
                    )}
                  </Text>
                )}
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={closeDescription}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: spacing.cardRadius,
    marginHorizontal: spacing.xs,
    marginVertical: spacing.sm,

    ...Platform.select({
      ios: {
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: { elevation: 3 },
    }),
  },
  imageContent: { paddingHorizontal: spacing.ms },
  textContent: { paddingHorizontal: spacing.md, paddingBottom: spacing.xs },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
  },
  modalContent: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.cardBackground,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  modalBody: { flex: 1, marginBottom: spacing.lg },
  modalSlide: { marginBottom: spacing.sm },
  modalText: { fontSize: 16, lineHeight: 24, color: colors.textPrimary },
  modalBold: { fontWeight: "700" },
  modalItalic: { fontStyle: "italic" },
  modalLink: { color: colors.accent, textDecorationLine: "underline" },
  modalClose: {
    alignSelf: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.accent,
    borderRadius: spacing.cardRadius,
  },
  modalCloseText: { color: "#FFFFFF", fontWeight: "700" },
});

export default React.memo(PostCard);