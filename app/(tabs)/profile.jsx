import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useRouter, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clearAuth, getStoredUser } from '../../services/authService';

// ---- Helpers -----------------------------------------------------------
const getInitials = (user) => {
  const source = user?.name || user?.username || '';
  const parts = source.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

// ---- Reusable components ----------------------------------------------
function InfoRow({ icon, label, value, isLast }) {
  return (
    <View style={[styles.infoRow, isLast && styles.infoRowLast]}>
      <View style={styles.infoIconWrap}>
        <Ionicons name={icon} size={16} color="#2563EB" />
      </View>
      <View style={styles.infoTextWrap}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || 'Not set'}</Text>
      </View>
    </View>
  );
}

function StatItem({ label, value }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// A simple navigation button/card used for Saved Posts & Test History
function NavCard({ icon, title, subtitle, onPress }) {
  return (
    <TouchableOpacity style={styles.navCard} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.navCardIconWrap}>
        <Ionicons name={icon} size={20} color="#2563EB" />
      </View>
      <View style={styles.navCardTextWrap}>
        <Text style={styles.navCardTitle}>{title}</Text>
        {subtitle ? <Text style={styles.navCardSubtitle}>{subtitle}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
    </TouchableOpacity>
  );
}

// ---- Main Screen -------------------------------------------------------
export default function Profile() {
  const router = useRouter();
  const navigation = useNavigation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState(null);

  // Use a ref to track mounted state to avoid updates after unmount
  const isMounted = useRef(true);

  // ---- Data loading ----------------------------------------------------
  const loadUser = useCallback(async () => {
    try {
      setError(null);
      const storedUser = await getStoredUser();
      if (!isMounted.current) return;
      setUser(storedUser);
    } catch (err) {
      if (!isMounted.current) return;
      console.error('Failed to load profile:', err);
      setError('Failed to load your profile. Please pull to refresh.');
    }
  }, []);

  // Initial load
  useEffect(() => {
    isMounted.current = true;
    (async () => {
      setLoading(true);
      await loadUser();
      if (isMounted.current) setLoading(false);
    })();

    return () => {
      isMounted.current = false;
    };
  }, [loadUser]);

  // ---- Header Right Button (Bookmark Icon) -----------------------------
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => router.push('/Screen/Saved-Posts')}
          style={{ marginRight: 16 }}
          activeOpacity={0.7}
        >
          <Ionicons name="bookmark-outline" size={24} color="#2563EB" />
        </TouchableOpacity>
      ),
    });
  }, [navigation, router]);

  // ---- Pull-to-refresh -------------------------------------------------
  const onRefresh = async () => {
    setRefreshing(true);
    await loadUser();
    if (isMounted.current) setRefreshing(false);
  };

  // ---- Logout ----------------------------------------------------------
  const confirmLogout = () => {
    Alert.alert('Log out?', 'You will need to sign in again to access your profile.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: handleLogout },
    ]);
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await clearAuth();
      if (isMounted.current) {
        setUser(null);
      }
      router.replace('/login');
    } catch (err) {
      Alert.alert('Logout failed', 'Unable to sign out right now. Please try again.');
      console.error(err);
    } finally {
      if (isMounted.current) setLoggingOut(false);
    }
  };

  // ---- Loading state ---------------------------------------------------
  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  // ---- Error state -----------------------------------------------------
  if (error && !user) {
    return (
      <View style={styles.centered}>
        <Ionicons name="alert-circle-outline" size={48} color="#DC2626" />
        <Text style={[styles.title, { color: '#DC2626', marginTop: 12 }]}>Oops!</Text>
        <Text style={styles.subtitle}>{error}</Text>
        <TouchableOpacity style={styles.button} onPress={onRefresh}>
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- Not logged in ---------------------------------------------------
  if (!user) {
    return (
      <View style={styles.centered}>
        <View style={styles.emptyIconCircle}>
          <Ionicons name="person-outline" size={28} color="#2563EB" />
        </View>
        <Text style={styles.title}>👋 Welcome!</Text>
        <Text style={styles.subtitle}>
          Sign in to sync your progress, track rankings, and continue your preparation.
        </Text>
        <TouchableOpacity
          style={styles.button}
          activeOpacity={0.85}
          onPress={() => router.replace('/login')}
        >
          <Text style={styles.buttonText}>Go to login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ---- Prepare data ----------------------------------------------------
  const exams = Array.isArray(user.preparationExamples) ? user.preparationExamples : [];
  const stats = {
    testsAttempted: user.testsAttempted ?? 125,
    accuracy: user.accuracy ?? '84%',
    rank: user.rank != null ? `#${user.rank}` : '#132',
    xp: user.xp ?? 2450,
  };

  // ---- Render ----------------------------------------------------------
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(user)}</Text>
        </View>
        <Text style={styles.greeting}>{user.name || user.username || 'there'}</Text>
        {user.username && <Text style={styles.usernameTag}>@{user.username}</Text>}

        <TouchableOpacity style={styles.editButton} onPress={() => router.push('/edit-profile')}>
          <Ionicons name="create-outline" size={16} color="#2563EB" />
          <Text style={styles.editText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>


      {/* Account Info */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>👤 Account</Text>
        <InfoRow icon="mail-outline" label="Email" value={user.email} />
        <InfoRow icon="calendar-outline" label="Age" value={user.age ? `${user.age} years` : null} />
        <InfoRow
          icon="person-add-outline"
          label="Member Since"
          value={
            user.createdAt
              ? new Date(user.createdAt).toISOString().split('T')[0]
              : null
          }
        />
        <InfoRow icon="time-outline" label="Preparing Since" value={user.studyDuration ? `${user.studyDuration} Years` : null} isLast />
      </View>

      {/* Preparation */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📚 Preparation</Text>
        <InfoRow icon="ribbon-outline" label="Degree" value={user.degree} isLast={exams.length === 0} />

        {exams.length > 0 && (
          <>
            <View style={styles.divider} />
            <View style={styles.examsHeaderRow}>
              <Ionicons name="book-outline" size={16} color="#2563EB" />
              <Text style={styles.examsHeaderText}>Exams you're preparing for</Text>
            </View>
            <View style={styles.chipWrap}>
              {exams.map((item, index) => {
                let emoji = '📘';
                const lower = item.toLowerCase();
                if (lower.includes('tnpsc')) emoji = '🏛️';
                else if (lower.includes('upsc')) emoji = '🏛️';
                else if (lower.includes('ssc')) emoji = '📝';
                else if (lower.includes('bank')) emoji = '🏦';
                else if (lower.includes('rrb')) emoji = '🚂';
                return (
                  <View key={`${item}-${index}`} style={styles.chip}>
                    <Text style={styles.chipText}>{emoji} {item}</Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </View>

     

      {/* Logout */}
      <TouchableOpacity
        style={[styles.logoutButton, loggingOut && styles.logoutButtonDisabled]}
        onPress={confirmLogout}
        activeOpacity={0.85}
        disabled={loggingOut}
      >
        {loggingOut ? (
          <ActivityIndicator color="#DC2626" />
        ) : (
          <>
            <Ionicons name="log-out-outline" size={18} color="#DC2626" style={{ marginRight: 6 }} />
            <Text style={styles.logoutText}>Log out</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

// ---- Styles --------------------------------------------------------
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F8' },
  container: { padding: 16, paddingBottom: 40 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#F4F6F8',
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  header: { alignItems: 'center', marginBottom: 20, marginTop: 8 },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#2563EB',
    borderWidth: 3,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#2563EB',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  avatarText: { color: '#fff', fontSize: 26, fontWeight: '700' },
  greeting: { fontSize: 20, fontWeight: '700', color: '#111827' },
  usernameTag: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
  },
  editText: { marginLeft: 6, color: '#2563EB', fontWeight: '600' },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 6, color: '#111827' },
  subtitle: { fontSize: 14, color: '#6B7280', marginBottom: 20, textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 4,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoTextWrap: { flex: 1 },
  infoLabel: { fontSize: 12, color: '#9CA3AF', marginBottom: 2 },
  infoValue: { fontSize: 15, color: '#111827', fontWeight: '500' },
  divider: { height: 1, backgroundColor: '#F3F4F6', marginVertical: 12 },
  examsHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 6 },
  examsHeaderText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipText: { color: '#2563EB', fontSize: 12, fontWeight: '600' },
  // ---- Quick link nav cards ----
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  navCardIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  navCardTextWrap: { flex: 1 },
  navCardTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
  navCardSubtitle: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  button: {
    backgroundColor: '#2563EB',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  logoutButton: {
    marginTop: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutButtonDisabled: { opacity: 0.7 },
  logoutText: { color: '#DC2626', fontWeight: '700', fontSize: 15 },
});

// onPress={() => router.push('/Screen/Saved-Posts')}