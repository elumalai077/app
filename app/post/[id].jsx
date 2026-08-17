import React, { useEffect, useState, useCallback } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Share,
  Modal,
  Linking,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import PostImage from '../components/PostImage';
import PostQuiz from '../components/PostQuiz';
import PostText from '../components/PostText';
import { postAction, fetchPostById } from '../../services/api';

import colors from '../styles/colors';
import spacing from '../styles/spacing';

const normalizeTextSlides = (value) => {
  if (typeof value === 'string') {
    return value.trim().length > 0 ? [[{ text: value }]] : [];
  }

  if (!Array.isArray(value) || value.length === 0) {
    return [];
  }

  const first = value[0];
  if (Array.isArray(first)) {
    return value.map((slide) =>
      slide.filter((run) => run && typeof run.text === 'string' && run.text.length > 0),
    );
  }

  const isRunsArray = value.every((entry) => entry && typeof entry === 'object' && typeof entry.text === 'string');
  if (isRunsArray) {
    return [value.filter((run) => run && typeof run.text === 'string' && run.text.length > 0)];
  }

  return [[{ text: String(value) }]];
};

const renderExpandedText = (value, styles, selectedIndex = 0) => {
  const slides = normalizeTextSlides(value);

  if (slides.length === 0) {
    return null;
  }

  const safeIndex = Math.max(0, Math.min(selectedIndex, slides.length - 1));
  const activeSlide = slides[safeIndex] || slides[0];

  return (
    <View style={styles.textBlock}>
      {activeSlide.map((run, runIndex) => {
        const parts = (run.text || '').split(/(https?:\/\/[^\s]+)/g);

        return (
          <Text
            key={`expanded-run-${safeIndex}-${runIndex}`}
            style={[
              styles.content,
              run.bold && styles.boldText,
              run.italic && styles.italicText,
            ]}
          >
            {parts.map((part, partIndex) => {
              if (!part.startsWith('http')) {
                return <Text key={`${safeIndex}-${runIndex}-${partIndex}`}>{part}</Text>;
              }

              return (
                <Text
                  key={`${safeIndex}-${runIndex}-${partIndex}`}
                  style={styles.linkText}
                  onPress={() => Linking.openURL(part)}
                >
                  {part}
                </Text>
              );
            })}
          </Text>
        );
      })}
    </View>
  );
};

const PostDetail = () => {
  const { id, post: postParam } = useLocalSearchParams();
  const router = useRouter();
  const routeId = Array.isArray(id) ? id[0] : id;
  const normalizedId = routeId != null ? String(routeId).trim() : '';

  // Try to use the post passed via navigation params first (fast path,
  // avoids a network round trip when we already have the data).
  let paramPost = null;
  if (typeof postParam === 'string' && postParam) {
    try {
      paramPost = JSON.parse(postParam);
    } catch {
      paramPost = null;
    }
  }

  const [post, setPost] = useState(paramPost);
  const [loading, setLoading] = useState(!paramPost);
  const [error, setError] = useState(null);

  const [liked, setLiked] = useState(!!paramPost?.liked);
  const [saved, setSaved] = useState(!!paramPost?.saved);
  const [likes, setLikes] = useState(paramPost?.likes ?? 0);
  const [saves, setSaves] = useState(paramPost?.saves ?? 0);
  const [fullTextVisible, setFullTextVisible] = useState(false);
  const [activeTextIndex, setActiveTextIndex] = useState(0);

  const loadPost = useCallback(async () => {
    if (!normalizedId) {
      setError('Missing post id');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const fetched = await fetchPostById(normalizedId);
      setPost(fetched);
      setLiked(!!fetched?.liked);
      setSaved(!!fetched?.saved);
      setLikes(fetched?.likes ?? 0);
      setSaves(fetched?.saves ?? 0);
    } catch (err) {
      console.log('[PostDetail] fetchPostById failed', err?.message || err);
      setError("Couldn't load this post.");
    } finally {
      setLoading(false);
    }
  }, [normalizedId]);

  useEffect(() => {
    // If we already have the post from navigation params, skip the fetch.
    if (paramPost) {
      return;
    }
    loadPost();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normalizedId]);

  useEffect(() => {
    if (!loading && !post && !error) {
      router.replace('/screens');
    }
  }, [loading, post, error, router]);

  const handleToggleLike = async () => {
    const next = !liked;
    setLiked(next);
    setLikes((count) => Math.max(0, count + (next ? 1 : -1)));

    try {
      await postAction(normalizedId || post.id, 'like', next);
    } catch (err) {
      console.log('[PostDetail] like action failed', err?.message || err);
    }
  };

  const handleToggleSave = async () => {
    const next = !saved;
    setSaved(next);
    setSaves((count) => Math.max(0, count + (next ? 1 : -1)));

    try {
      await postAction(normalizedId || post.id, 'save', next);
    } catch (err) {
      console.log('[PostDetail] save action failed', err?.message || err);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: post.description || post.text || 'Check out this post!',
      });
    } catch (err) {
      console.log(err);
    }
  };

  const handleReadMore = (index = 0) => {
    setActiveTextIndex(index);
    setFullTextVisible(true);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (error && !post) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>{error}</Text>
        <TouchableOpacity onPress={loadPost} style={styles.button}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!post) {
    return null;
  }

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.profileRow}>
            <Image source={{ uri: post.profileImage }} style={styles.avatar} />
            <View style={styles.profileInfo}>
              <Text style={styles.username}>{post.username}</Text>
              <Text style={styles.time}>{post.time}</Text>
            </View>
          </View>
        </View>

        {post.type === 'image' && (
          <PostImage images={post.images} />
        )}

        <View style={styles.body}>
          {post.type === 'text' && (
            <PostText text={post.text} texts={post.texts} onReadMore={handleReadMore} />
          )}
          {post.type === 'image' && <Text style={styles.content}>{post.description}</Text>}
          {post.type === 'poll' && (
            <>
              <Text style={styles.content}>{post.question}</Text>
              {post.options.map((option) => (
                <View key={option.id} style={styles.optionRow}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionCount}>{option.count} votes</Text>
                </View>
              ))}
            </>
          )}
          {post.type === 'quiz' && (
            <PostQuiz title={post.title} questions={post.questions} />
          )}
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity onPress={handleToggleLike} style={styles.actionButton}>
            <View style={[styles.iconPill, liked && styles.likedPill]}>
              <Icon
                name={liked ? 'heart' : 'heart-outline'}
                size={18}
                color={liked ? colors.like : colors.textSecondary}
              />
            </View>
            <Text style={[styles.actionText, liked && styles.activeActionText]}>{likes}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleToggleSave} style={styles.actionButton}>
            <View style={[styles.iconPill, saved && styles.savedPill]}>
              <Icon
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={saved ? colors.save : colors.textSecondary}
              />
            </View>
            <Text style={[styles.actionText, saved && styles.activeActionText]}>{saves}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleShare} style={styles.actionButton}>
            <View style={styles.iconPill}>
              <Icon name="paper-plane-outline" size={18} color={colors.textSecondary} />
            </View>
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => router.back()} style={styles.button}>
          <Text style={styles.buttonText}>Close</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={fullTextVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFullTextVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Full Text</Text>
            <ScrollView style={styles.modalBody}>
              <View>
                {renderExpandedText(
                  post.type === 'text' ? (post.texts || post.text) : null,
                  styles,
                  activeTextIndex,
                )}
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.modalClose}
              onPress={() => setFullTextVisible(false)}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  header: {
    marginBottom: spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: spacing.sm,
    backgroundColor: colors.placeholder,
  },
  profileInfo: {
    flex: 1,
  },
  username: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  time: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  image: {
    width: '100%',
    height: 260,
    borderRadius: spacing.imageRadius,
    marginBottom: spacing.lg,
    backgroundColor: colors.placeholder,
  },
  body: {
    marginBottom: spacing.lg,
  },
  textBlock: {
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.cardBackground,
  },
  content: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  linkText: {
    color: colors.accent,
    textDecorationLine: 'underline',
  },
  boldText: {
    fontWeight: '700',
  },
  italicText: {
    fontStyle: 'italic',
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.cardBackground,
  },
  optionLabel: {
    fontSize: 15,
    color: colors.textPrimary,
  },
  optionCount: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.cardBackground,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconPill: {
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
  likedPill: {
    backgroundColor: 'rgba(255,59,92,0.12)',
  },
  savedPill: {
    backgroundColor: 'rgba(0,122,255,0.12)',
  },
  actionText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  activeActionText: {
    color: colors.textPrimary,
  },
  button: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: spacing.cardRadius,
    backgroundColor: colors.accent,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
  },
  modalContent: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.cardBackground,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  modalBody: {
    flex: 1,
    marginBottom: spacing.lg,
  },
  modalClose: {
    alignSelf: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.accent,
    borderRadius: spacing.cardRadius,
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  title: {
    fontSize: 18,
    marginBottom: spacing.md,
    color: colors.textPrimary,
  },
});

export default PostDetail;