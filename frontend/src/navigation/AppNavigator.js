/**
 * AppNavigator — Bottom tab navigation for the HMS app.
 */
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../utils/constants';

import PatientDashboard from '../screens/PatientDashboard';
import DoctorView from '../screens/DoctorView';
import ChatAssistant from '../screens/ChatAssistant';
import VoiceAssistant from '../screens/VoiceAssistant';
import CaretakerDashboard from '../screens/CaretakerDashboard';
import RoleSelectionScreen from '../screens/RoleSelectionScreen';
import { useAuth } from '../context/AuthContext';

const Tab = createBottomTabNavigator();

const PATIENT_TABS = [
  { name: 'Dashboard', component: PatientDashboard, icon: 'home' },
  { name: 'Chat', component: ChatAssistant, icon: 'chatbubbles' },
  { name: 'Voice', component: VoiceAssistant, icon: 'mic' },
];

const DOCTOR_TABS = [
  { name: 'Doctor', component: DoctorView, icon: 'medical' },
];

const CARETAKER_TABS = [
  { name: 'Caretaker', component: CaretakerDashboard, icon: 'people' },
];

export default function AppNavigator() {
  const { user } = useAuth();

  if (!user.role) {
    return <RoleSelectionScreen />;
  }

  let tabsToRender = [];
  if (user.role === 'patient') tabsToRender = PATIENT_TABS;
  else if (user.role === 'doctor') tabsToRender = DOCTOR_TABS;
  else if (user.role === 'caretaker') tabsToRender = CARETAKER_TABS;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          height: 80, // Increased height
          paddingBottom: 25, // Increased padding bottom
          paddingTop: 8,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: FONTS.xs,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color, size }) => {
          const tab = tabsToRender.find(t => t.name === route.name);
          const iconName = tab ? (focused ? tab.icon : `${tab.icon}-outline`) : 'ellipse-outline';
          return <Ionicons name={iconName} size={24} color={color} />; // Slightly larger icon
        },
      })}
    >
      {tabsToRender.map(tab => (
        <Tab.Screen key={tab.name} name={tab.name} component={tab.component} />
      ))}
    </Tab.Navigator>
  );
}
