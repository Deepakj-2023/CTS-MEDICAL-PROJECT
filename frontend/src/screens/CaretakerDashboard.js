/**
 * CaretakerDashboard — View today's missed medications AND full historical record.
 *
 * Two sections:
 *   1. "Missed Today"   — today's missed medications (from GET /medications/missed)
 *   2. "Past Schedule"  — all past-day taken + missed records (from GET /medications/history)
 *                         This is the permanent record that persists across days.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, SafeAreaView,
  RefreshControl, ActivityIndicator, SectionList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';
import { medicationAPI, notificationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CaretakerDashboard() {
  const { user } = useAuth();
  const [missed, setMissed] = useState([]);         // today's missed
  const [history, setHistory] = useState([]);        // all past days
  const [alerts, setAlerts] = useState([]);          // caretaker_alert DB records
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [missedRes, historyRes, alertsRes] = await Promise.all([
        medicationAPI.getMissed(user.patientId),
        medicationAPI.getHistory(user.patientId),
        notificationAPI.getAlerts(user.patientId),
      ]);
      setMissed(missedRes.data.missed || []);
      setHistory(historyRes.data.history || []);
      setAlerts(alertsRes.data || []);
    } catch (err) {
      console.error('Caretaker fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.patientId]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  if (loading) {
    return (
      <SafeAreaView style={s.container}>
        <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 100 }} />
      </SafeAreaView>
    );
  }

  // Group history by date for section display
  const historyByDate = history.reduce((acc, item) => {
    const d = item.scheduled_date;
    if (!acc[d]) acc[d] = [];
    acc[d].push(item);
    return acc;
  }, {});

  const historyDates = Object.keys(historyByDate).sort((a, b) => b.localeCompare(a)); // newest first

  return (
    <SafeAreaView style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <View style={s.headerIcon}>
          <Ionicons name="people" size={24} color={COLORS.warning} />
        </View>
        <View>
          <Text style={s.headerTitle}>Caretaker View</Text>
          <Text style={s.headerSub}>Monitor medication adherence</Text>
        </View>
      </View>

      {/* Alert Banner — missed today */}
      {missed.length > 0 && (
        <View style={s.alertBanner}>
          <Ionicons name="warning" size={20} color={COLORS.danger} />
          <Text style={s.alertText}>
            {missed.length} missed medication{missed.length > 1 ? 's' : ''} today!
          </Text>
        </View>
      )}

      {/* ── Section 1: Missed Today ── */}
      <Text style={s.sectionTitle}>⚠️ Missed Today</Text>

      {missed.length === 0 ? (
        <View style={s.goodBox}>
          <Ionicons name="checkmark-circle" size={36} color={COLORS.success} />
          <Text style={s.goodText}>All Good — No Missed Medications Today ✅</Text>
        </View>
      ) : (
        missed.map((item) => (
          <View key={`missed-${item.id}`} style={s.missedCard}>
            <View style={s.cardLeft}>
              <Ionicons name="close-circle" size={26} color={COLORS.danger} />
            </View>
            <View style={s.cardCenter}>
              <Text style={s.cardMed}>{item.medication_name}</Text>
              <Text style={s.cardDose}>{item.dosage}</Text>
              <Text style={s.cardTime}>
                Scheduled: {item.scheduled_time?.slice(0, 5)} • {item.missed_reason || 'Not taken'}
              </Text>
            </View>
          </View>
        ))
      )}

      {/* ── Section 2: Past Schedule History ── */}
      <Text style={[s.sectionTitle, { marginTop: SPACING.lg }]}>📋 Past Schedule History</Text>

      {history.length === 0 ? (
        <View style={s.emptyBox}>
          <Ionicons name="time-outline" size={36} color={COLORS.textMuted} />
          <Text style={s.emptyText}>No historical records yet</Text>
          <Text style={s.emptySubText}>Past medication records will appear here after the first day</Text>
        </View>
      ) : (
        <FlatList
          data={historyDates}
          keyExtractor={(date) => date}
          style={{ flex: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); fetchData(); }}
              tintColor={COLORS.primary}
            />
          }
          renderItem={({ item: dateStr }) => (
            <View key={dateStr}>
              {/* Date group header */}
              <View style={s.dateHeader}>
                <Ionicons name="calendar-outline" size={14} color={COLORS.textMuted} />
                <Text style={s.dateHeaderText}>{formatDate(dateStr)}</Text>
              </View>
              {/* Records for this date */}
              {historyByDate[dateStr].map((rec) => (
                <View
                  key={`hist-${rec.id}`}
                  style={[
                    s.histCard,
                    rec.status === 'missed' ? s.histCardMissed : s.histCardTaken,
                  ]}
                >
                  <Ionicons
                    name={rec.status === 'taken' ? 'checkmark-circle' : 'close-circle'}
                    size={22}
                    color={rec.status === 'taken' ? COLORS.success : COLORS.danger}
                    style={{ marginRight: SPACING.sm }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={s.histMed}>{rec.medication_name}</Text>
                    <Text style={s.histDose}>{rec.dosage}</Text>
                    <Text style={s.histTime}>
                      {rec.scheduled_time?.slice(0, 5)} •{' '}
                      <Text style={{ color: rec.status === 'taken' ? COLORS.success : COLORS.danger, fontWeight: '700' }}>
                        {rec.status === 'taken' ? 'Taken ✅' : 'Missed ❌'}
                      </Text>
                    </Text>
                    {rec.missed_reason ? (
                      <Text style={s.histReason}>{rec.missed_reason}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          )}
          ListFooterComponent={<View style={{ height: 100 }} />}
        />
      )}

      {/* ── Caretaker Alerts from DB ── */}
      {alerts.length > 0 && history.length === 0 && (
        <>
          <Text style={[s.sectionTitle, { marginTop: SPACING.md }]}>🔔 Caretaker Alerts</Text>
          {alerts.slice(0, 5).map((a) => (
            <View key={a.id} style={s.alertCard}>
              <Ionicons name="alert-circle" size={18} color={COLORS.warning} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={s.alertTitle}>{a.title}</Text>
                <Text style={s.alertBody}>{a.body}</Text>
              </View>
            </View>
          ))}
        </>
      )}
    </SafeAreaView>
  );
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, paddingTop: SPACING.xl,
    gap: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  headerIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.warning + '22',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FONTS.xl, fontWeight: '800', color: COLORS.textPrimary },
  headerSub: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  alertBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.danger + '22', margin: SPACING.md,
    padding: SPACING.md, borderRadius: 12, borderWidth: 1, borderColor: COLORS.danger + '44',
  },
  alertText: { fontSize: FONTS.md, color: COLORS.dangerLight, fontWeight: '700' },
  sectionTitle: {
    fontSize: FONTS.lg, fontWeight: '800', color: COLORS.textPrimary,
    paddingHorizontal: SPACING.lg, marginTop: SPACING.sm, marginBottom: SPACING.sm,
  },
  goodBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: COLORS.success + '18', marginHorizontal: SPACING.md,
    padding: SPACING.md, borderRadius: 12, borderWidth: 1, borderColor: COLORS.success + '33',
  },
  goodText: { fontSize: FONTS.sm, color: COLORS.success, fontWeight: '600', flex: 1 },
  missedCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: 14, padding: SPACING.md, marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm, borderWidth: 1, borderColor: COLORS.danger + '33',
  },
  cardLeft: { marginRight: SPACING.md },
  cardCenter: { flex: 1 },
  cardMed: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary },
  cardDose: { fontSize: FONTS.sm, color: COLORS.textSecondary, marginTop: 2 },
  cardTime: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 4 },
  dateHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm,
    backgroundColor: COLORS.background,
  },
  dateHeaderText: { fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textMuted },
  histCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: COLORS.surface,
    borderRadius: 12, padding: SPACING.md, marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm, borderWidth: 1,
  },
  histCardTaken: { borderColor: COLORS.success + '33' },
  histCardMissed: { borderColor: COLORS.danger + '33' },
  histMed: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary },
  histDose: { fontSize: FONTS.sm, color: COLORS.textSecondary, marginTop: 1 },
  histTime: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 4 },
  histReason: { fontSize: FONTS.xs, color: COLORS.danger, marginTop: 2, fontStyle: 'italic' },
  emptyBox: { alignItems: 'center', marginTop: 20, paddingHorizontal: SPACING.xl, marginBottom: SPACING.lg },
  emptyText: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textMuted, marginTop: SPACING.md },
  emptySubText: { fontSize: FONTS.sm, color: COLORS.textMuted, marginTop: 4, textAlign: 'center' },
  alertCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: COLORS.surface,
    borderRadius: 12, padding: SPACING.md, marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm, borderWidth: 1, borderColor: COLORS.warning + '33',
  },
  alertTitle: { fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textPrimary },
  alertBody: { fontSize: FONTS.xs, color: COLORS.textSecondary, marginTop: 2 },
});
