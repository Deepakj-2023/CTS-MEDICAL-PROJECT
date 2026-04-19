/**
 * CaretakerDashboard — View missed medications and alerts.
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, SafeAreaView,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';
import { medicationAPI, notificationAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function CaretakerDashboard() {
  const { user } = useAuth();
  const [missed, setMissed] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [missedRes, notifRes] = await Promise.all([
        medicationAPI.getMissed(user.patientId),
        notificationAPI.getByPatient(user.patientId, true),
      ]);
      setMissed(missedRes.data.missed || []);
      setAlerts((notifRes.data || []).filter(n => n.type === 'caretaker_alert'));
    } catch (err) {
      console.error('Caretaker fetch error:', err);
    } finally {
      setLoading(false); setRefreshing(false);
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

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <View style={s.headerIcon}>
          <Ionicons name="people" size={24} color={COLORS.warning} />
        </View>
        <View>
          <Text style={s.headerTitle}>Caretaker View</Text>
          <Text style={s.headerSub}>Monitor medication adherence</Text>
        </View>
      </View>

      {/* Alert Banner */}
      {missed.length > 0 && (
        <View style={s.alertBanner}>
          <Ionicons name="warning" size={20} color={COLORS.danger} />
          <Text style={s.alertText}>
            {missed.length} missed medication{missed.length > 1 ? 's' : ''} today
          </Text>
        </View>
      )}

      <Text style={s.sectionTitle}>Missed Medications</Text>

      <FlatList
        data={missed}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={s.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={COLORS.primary} />
        }
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.cardLeft}>
              <Ionicons name="close-circle" size={28} color={COLORS.danger} />
            </View>
            <View style={s.cardCenter}>
              <Text style={s.cardMed}>{item.medication_name}</Text>
              <Text style={s.cardDose}>{item.dosage}</Text>
              <Text style={s.cardTime}>
                Scheduled: {item.scheduled_time?.slice(0, 5)} • {item.missed_reason || 'Not taken'}
              </Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Ionicons name="checkmark-circle" size={56} color={COLORS.success} />
            <Text style={s.emptyTitle}>All Good! ✅</Text>
            <Text style={s.emptyText}>No missed medications today</Text>
          </View>
        }
      />

      {alerts.length > 0 && (
        <>
          <Text style={[s.sectionTitle, { marginTop: SPACING.md }]}>Caretaker Alerts</Text>
          {alerts.slice(0, 5).map(a => (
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

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.md,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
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
  list: { paddingHorizontal: SPACING.md, paddingBottom: 100 },
  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: 14, padding: SPACING.md, marginBottom: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.danger + '33',
  },
  cardLeft: { marginRight: SPACING.md },
  cardCenter: { flex: 1 },
  cardMed: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary },
  cardDose: { fontSize: FONTS.sm, color: COLORS.textSecondary, marginTop: 2 },
  cardTime: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 4 },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { fontSize: FONTS.xl, fontWeight: '800', color: COLORS.textPrimary, marginTop: SPACING.md },
  emptyText: { fontSize: FONTS.md, color: COLORS.textMuted, marginTop: 4 },
  alertCard: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: COLORS.surface,
    borderRadius: 12, padding: SPACING.md, marginHorizontal: SPACING.md, marginBottom: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.warning + '33',
  },
  alertTitle: { fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textPrimary },
  alertBody: { fontSize: FONTS.xs, color: COLORS.textSecondary, marginTop: 2 },
});
