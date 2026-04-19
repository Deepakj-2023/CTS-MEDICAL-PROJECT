import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { COLORS, FONTS, SPACING } from '../utils/constants';

export default function RoleSelectionScreen() {
  const { switchRole, setPatientId } = useAuth();

  const handleSelectRole = (role) => {
    // For demo purposes, automatically set a valid patient ID when logging in
    setPatientId(1);
    switchRole(role);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="medical" size={40} color={COLORS.primary} />
        <Text style={styles.title}>Intelligent HMS</Text>
        <Text style={styles.subtitle}>Select your profile to continue</Text>
      </View>

      <View style={styles.roleContainer}>
        <RoleCard
          title="Patient"
          icon="person"
          color={COLORS.success}
          onPress={() => handleSelectRole('patient')}
        />
        <RoleCard
          title="Doctor"
          icon="medkit"
          color={COLORS.primary}
          onPress={() => handleSelectRole('doctor')}
        />
        <RoleCard
          title="Caretaker"
          icon="people"
          color={COLORS.warning}
          onPress={() => handleSelectRole('caretaker')}
        />
      </View>
    </SafeAreaView>
  );
}

function RoleCard({ title, icon, color, onPress }) {
  return (
    <TouchableOpacity style={[styles.card, { borderColor: color + '40' }]} onPress={onPress}>
      <View style={[styles.iconWrapper, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={32} color={color} />
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
      <Ionicons name="chevron-forward" size={24} color={COLORS.textMuted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: FONTS.xxl,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  subtitle: {
    fontSize: FONTS.md,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
  },
  roleContainer: {
    gap: SPACING.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  cardTitle: {
    flex: 1,
    fontSize: FONTS.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
