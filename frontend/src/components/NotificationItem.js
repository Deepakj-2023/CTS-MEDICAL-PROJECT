/**
 * NotificationItem — displays a notification entry.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';

const TYPE_CONFIG = {
  reminder: { icon: 'notifications', color: COLORS.primaryLight },
  missed_alert: { icon: 'alert-circle', color: COLORS.danger },
  caretaker_alert: { icon: 'people', color: COLORS.warning },
};

export default function NotificationItem({ item, onSnooze }) {
  const conf = TYPE_CONFIG[item.type] || TYPE_CONFIG.reminder;
  const isUnread = !item.is_read;

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <View style={[styles.container, isUnread && styles.unread]}>
      <View style={[styles.iconWrap, { backgroundColor: conf.color + '22' }]}>
        <Ionicons name={conf.icon} size={20} color={conf.color} />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
        <Text style={styles.time}>{formatTime(item.sent_at)}</Text>
      </View>

      {item.type === 'reminder' && item.status !== 'snoozed' && onSnooze && (
        <TouchableOpacity
          style={styles.snoozeBtn}
          onPress={() => onSnooze(item.id)}
          activeOpacity={0.7}
        >
          <Ionicons name="time-outline" size={16} color={COLORS.primaryLight} />
        </TouchableOpacity>
      )}

      {isUnread && <View style={styles.dot} />}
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
  unread: {
    borderColor: COLORS.primaryDark,
    backgroundColor: COLORS.surfaceLight,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: FONTS.md,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  body: {
    fontSize: FONTS.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  time: {
    fontSize: FONTS.xs,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  snoozeBtn: {
    padding: 8,
    marginLeft: SPACING.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    position: 'absolute',
    top: 12,
    right: 12,
  },
});
