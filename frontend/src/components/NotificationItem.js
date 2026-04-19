/**
 * NotificationItem — displays a pending medication schedule as a notification card.
 *
 * Now supports two modes:
 *   1. Pending schedule (type='reminder', status='pending') — shows "Mark Done" button.
 *      Tapping it calls onMarkDone(item.id) which removes it from the list immediately.
 *   2. Historical alert (type='missed_alert' | 'caretaker_alert') — read-only display.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';

const TYPE_CONFIG = {
  reminder: { icon: 'notifications', color: COLORS.primaryLight, label: 'Reminder' },
  missed_alert: { icon: 'alert-circle', color: COLORS.danger, label: 'Missed' },
  caretaker_alert: { icon: 'people', color: COLORS.warning, label: 'Caretaker Alert' },
};

export default function NotificationItem({ item, onSnooze, onMarkDone }) {
  const conf = TYPE_CONFIG[item.type] || TYPE_CONFIG.reminder;
  const isPending = item.status === 'pending';

  // Format display time — prefer scheduled_time_display, fall back to sent_at parse
  const formatTime = (item) => {
    if (item.scheduled_time_display) return `Due at ${item.scheduled_time_display}`;
    if (item.scheduled_time) {
      // HH:MM:SS → format nicely
      const [h, m] = item.scheduled_time.split(':');
      const hour = parseInt(h);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const h12 = hour % 12 || 12;
      return `Due at ${h12}:${m} ${ampm}`;
    }
    if (item.sent_at) {
      const d = new Date(item.sent_at);
      const today = new Date();
      const isToday = d.toDateString() === today.toDateString();
      const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (isToday) return `Today at ${time}`;
      return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`;
    }
    return '';
  };

  return (
    <View style={[styles.container, isPending && styles.pendingBorder]}>
      {/* Icon */}
      <View style={[styles.iconWrap, { backgroundColor: conf.color + '22' }]}>
        <Ionicons name={conf.icon} size={22} color={conf.color} />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <View style={[styles.typePill, { backgroundColor: conf.color + '22' }]}>
            <Text style={[styles.typePillText, { color: conf.color }]}>{conf.label}</Text>
          </View>
        </View>
        <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
        <Text style={styles.time}>{formatTime(item)}</Text>
      </View>

      {/* Action — Mark Done (for pending reminders) */}
      {isPending && onMarkDone && (
        <TouchableOpacity
          style={styles.markDoneBtn}
          onPress={() => onMarkDone(item.id)}
          activeOpacity={0.7}
        >
          <Ionicons name="checkmark-circle" size={28} color={COLORS.success} />
        </TouchableOpacity>
      )}

      {/* Pending indicator dot */}
      {isPending && <View style={styles.dot} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pendingBorder: {
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.surfaceLight,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  content: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  title: {
    fontSize: FONTS.md,
    color: COLORS.textPrimary,
    fontWeight: '700',
    flex: 1,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  typePillText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  body: {
    fontSize: FONTS.sm,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  time: {
    fontSize: FONTS.xs,
    color: COLORS.textMuted,
    marginTop: 5,
  },
  markDoneBtn: {
    padding: 6,
    marginLeft: SPACING.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    position: 'absolute',
    top: 10,
    right: 10,
  },
});
