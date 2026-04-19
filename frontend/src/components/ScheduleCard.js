/**
 * ScheduleCard — displays a single medication schedule entry.
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING, STATUS_CONFIG } from '../utils/constants';

export default function ScheduleCard({ item, onMarkDone }) {
  const statusConf = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
  const isPending = item.status === 'pending';
  const isTaken = item.status === 'taken';

  const typeIcon =
    item.type === 'water' ? 'water' :
    item.type === 'other' ? 'fitness' : 'medkit';

  return (
    <View style={[styles.card, isTaken && styles.cardTaken]}>
      {/* Left — Time & Type */}
      <View style={styles.left}>
        <View style={[styles.iconCircle, { backgroundColor: statusConf.color + '22' }]}>
          <Ionicons name={typeIcon} size={22} color={statusConf.color} />
        </View>
        <Text style={styles.time}>{item.scheduled_time?.slice(0, 5)}</Text>
      </View>

      {/* Center — Medication info */}
      <View style={styles.center}>
        <Text style={[styles.medName, isTaken && styles.textStrikethrough]}>
          {item.medication_name}
        </Text>
        <Text style={styles.dosage}>{item.dosage}</Text>
        {item.instructions ? (
          <Text style={styles.instructions} numberOfLines={1}>
            {item.instructions}
          </Text>
        ) : null}
      </View>

      {/* Right — Status / Button */}
      <View style={styles.right}>
        {isPending ? (
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => onMarkDone(item.id)}
            activeOpacity={0.7}
          >
            <Ionicons name="checkmark" size={20} color="#fff" />
            <Text style={styles.doneBtnText}>DONE</Text>
          </TouchableOpacity>
        ) : (
          <View style={[styles.statusBadge, { backgroundColor: statusConf.color + '22' }]}>
            <Ionicons name={statusConf.icon} size={16} color={statusConf.color} />
            <Text style={[styles.statusText, { color: statusConf.color }]}>
              {statusConf.label}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTaken: {
    opacity: 0.6,
  },
  left: {
    alignItems: 'center',
    marginRight: SPACING.md,
    width: 56,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  time: {
    fontSize: FONTS.xs,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  center: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  medName: {
    fontSize: FONTS.md,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  textStrikethrough: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  dosage: {
    fontSize: FONTS.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  instructions: {
    fontSize: FONTS.xs,
    color: COLORS.textMuted,
    marginTop: 2,
    fontStyle: 'italic',
  },
  right: {
    alignItems: 'center',
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  doneBtnText: {
    color: '#fff',
    fontSize: FONTS.xs,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: FONTS.xs,
    fontWeight: '700',
  },
});
