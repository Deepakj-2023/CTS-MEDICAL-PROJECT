/**
 * PatientDashboard — Today's schedule, notifications, mark as done.
 *
 * HOW NOTIFICATIONS WORK:
 * The Notification tab shows today's PENDING medication schedules fetched from
 * GET /notifications/{patientId}. This is the same underlying data as the Schedule
 * tab, but filtered to status == "pending" only.
 *
 * When the user marks a medication as taken:
 *   → status changes to "taken" in the DB
 *   → on next refresh (30s or immediate after mark-done) the item disappears
 *     from the Notification tab automatically (no longer pending)
 *
 * The Schedule tab always shows ALL statuses (pending + taken + missed) for today.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  ActivityIndicator, SafeAreaView, TouchableOpacity, Alert,
} from 'react-native';
import * as Speech from 'expo-speech';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';
import { medicationAPI, notificationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ScheduleCard from '../components/ScheduleCard';
import NotificationItem from '../components/NotificationItem';

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const notifiedRefs = React.useRef(new Set());

  const [schedules, setSchedules] = useState([]);       // all statuses for today
  const [notifications, setNotifications] = useState([]); // today's pending only
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('schedule'); // 'schedule' | 'notifications'

  // ─── Fetch today's schedule AND today's pending notifications ───
  const fetchData = useCallback(async () => {
    try {
      const [schedRes, notifRes] = await Promise.all([
        medicationAPI.getTodaySchedule(user.patientId),
        notificationAPI.getByPatient(user.patientId), // today's pending schedules
      ]);
      setSchedules(schedRes.data.schedules || []);
      // Backend returns a plain array of today's pending schedule objects
      setNotifications(notifRes.data || []);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.patientId]);

  useEffect(() => {
    fetchData();
    // Auto-refresh every 30 seconds so taken/missed items disappear from Notification tab
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // ─── Voice + Local Notification alert at exact scheduled time ───
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const currentHours = now.getHours();
      const currentMinutes = now.getMinutes();

      schedules.forEach((s) => {
        if (s.status === 'pending') {
          const [h, m] = s.scheduled_time.split(':');
          if (parseInt(h) === currentHours && parseInt(m) === currentMinutes) {
            if (!notifiedRefs.current.has(s.id)) {
              notifiedRefs.current.add(s.id);

              // Voice alert
              Speech.speak(
                `It is your medicine time. Please take your ${s.medication_name}`,
                { rate: 0.9 },
              );

              // Local push notification
              Notifications.scheduleNotificationAsync({
                content: {
                  title: `💊 Time for ${s.medication_name}`,
                  body: `${s.dosage} — ${s.instructions || ''}`,
                  sound: true,
                },
                trigger: null, // fire immediately
              });
            }
          }
        }
      });
    }, 15000); // check every 15 seconds

    return () => clearInterval(interval);
  }, [schedules]);

  // ─── Mark medication as taken ───
  const handleMarkDone = async (scheduleId) => {
    try {
      await medicationAPI.markTaken(scheduleId);

      // Update schedule list immediately (no round-trip wait)
      setSchedules((prev) =>
        prev.map((s) =>
          s.id === scheduleId
            ? { ...s, status: 'taken', taken_at: new Date().toISOString() }
            : s
        )
      );

      // Remove from notification list immediately — it's no longer pending
      setNotifications((prev) => prev.filter((n) => n.id !== scheduleId));

      Alert.alert('✅ Done!', 'Medication marked as taken.');
    } catch (err) {
      Alert.alert('Error', 'Failed to mark medication. Please try again.');
    }
  };

  const handleSnooze = async (scheduleId) => {
    // Snooze is not applicable for schedule-based notifications.
    // Just acknowledge and dismiss.
    Alert.alert('⏰ Noted', 'Please take your medication soon!');
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // ─── Stats ───
  const totalToday = schedules.length;
  const taken = schedules.filter((s) => s.status === 'taken').length;
  const missed = schedules.filter((s) => s.status === 'missed').length;
  const pending = schedules.filter((s) => s.status === 'pending').length;

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 100 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good {getTimeOfDay()} 👋</Text>
          <Text style={styles.name}>{user.name}</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => setTab('notifications')} style={{ marginRight: 16 }}>
            <View>
              <Ionicons name="notifications-outline" size={24} color={COLORS.textSecondary} />
              {/* Badge — show count of pending notifications */}
              {notifications.length > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={logout}>
            <Ionicons name="log-out-outline" size={24} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsRow}>
        <StatCard icon="checkmark-circle" color={COLORS.success} label="Taken" value={taken} />
        <StatCard icon="time" color={COLORS.warning} label="Pending" value={pending} />
        <StatCard icon="close-circle" color={COLORS.danger} label="Missed" value={missed} />
        <StatCard icon="calendar" color={COLORS.primaryLight} label="Total" value={totalToday} />
      </View>

      {/* Tab Selector */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, tab === 'schedule' && styles.tabActive]}
          onPress={() => setTab('schedule')}
        >
          <Ionicons
            name="calendar-outline"
            size={16}
            color={tab === 'schedule' ? '#fff' : COLORS.textMuted}
          />
          <Text style={[styles.tabText, tab === 'schedule' && styles.tabTextActive]}>
            Schedule
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, tab === 'notifications' && styles.tabActive]}
          onPress={() => setTab('notifications')}
        >
          <Ionicons
            name="notifications-outline"
            size={16}
            color={tab === 'notifications' ? '#fff' : COLORS.textMuted}
          />
          <Text style={[styles.tabText, tab === 'notifications' && styles.tabTextActive]}>
            Notifications {notifications.length > 0 ? `(${notifications.length})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {tab === 'schedule' ? (
        <FlatList
          data={schedules}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <ScheduleCard item={item} onMarkDone={handleMarkDone} />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="medical-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>No medications scheduled for today</Text>
            </View>
          }
        />
      ) : (
        <>
          {/* Explanation banner */}
          <View style={styles.infoBanner}>
            <Ionicons name="information-circle-outline" size={16} color={COLORS.primary} />
            <Text style={styles.infoText}>
              Today's pending medications • Disappears when taken or after alert
            </Text>
          </View>
          <FlatList
            data={notifications}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <NotificationItem
                item={{
                  ...item,
                  // Map schedule fields → NotificationItem expected fields
                  body: item.body || `${item.dosage} — ${item.instructions || ''}`,
                  sent_at: item.scheduled_date
                    ? `${item.scheduled_date}T${item.scheduled_time}`
                    : null,
                }}
                onSnooze={handleSnooze}
                onMarkDone={handleMarkDone}
              />
            )}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="checkmark-done-circle-outline" size={48} color={COLORS.success} />
                <Text style={styles.emptyText}>All caught up! No pending medications.</Text>
                <Text style={styles.emptySubText}>
                  Medications you've taken are removed automatically.
                </Text>
              </View>
            }
          />
        </>
      )}
    </SafeAreaView>
  );
}

function StatCard({ icon, color, label, value }) {
  return (
    <View style={[styles.statCard, { borderColor: color + '44' }]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
  },
  greeting: {
    fontSize: FONTS.md,
    color: COLORS.textSecondary,
  },
  name: {
    fontSize: FONTS.xxl,
    color: COLORS.textPrimary,
    fontWeight: '800',
    marginTop: 2,
  },
  headerRight: {
    padding: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.danger,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: SPACING.sm,
    borderWidth: 1,
  },
  statValue: {
    fontSize: FONTS.xl,
    fontWeight: '800',
    marginTop: 4,
  },
  statLabel: {
    fontSize: FONTS.xs,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: FONTS.sm,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#fff',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    padding: SPACING.sm,
    backgroundColor: COLORS.primary + '15',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  infoText: {
    fontSize: FONTS.xs,
    color: COLORS.primary,
    flex: 1,
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 100,
  },
  empty: {
    alignItems: 'center',
    marginTop: 80,
  },
  emptyText: {
    fontSize: FONTS.md,
    color: COLORS.textMuted,
    marginTop: SPACING.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySubText: {
    fontSize: FONTS.sm,
    color: COLORS.textMuted,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: SPACING.xl,
  },
});
