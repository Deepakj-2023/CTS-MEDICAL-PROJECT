/**
 * VoiceAssistant — Record voice, send to AI, play response.
 */
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING } from '../utils/constants';
import { aiAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import VoiceButton from '../components/VoiceButton';
import { API_BASE_URL } from '../utils/constants';

export default function VoiceAssistant() {
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const recordingRef = useRef(null);
  const soundRef = useRef(null);

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission needed', 'Microphone access is required.'); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
      setTranscript(''); setResponse(''); setAudioUrl(null);
    } catch (err) {
      Alert.alert('Error', 'Failed to start recording.');
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;
    setIsRecording(false);
    setProcessing(true);
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      const res = await aiAPI.voiceQuery(user.patientId, uri);
      setTranscript(res.data.transcribed_text || '');
      setResponse(res.data.text_response || '');
      if (res.data.audio_url) setAudioUrl(API_BASE_URL + res.data.audio_url);
    } catch (err) {
      Alert.alert('Error', 'Voice processing failed. Try again.');
    } finally {
      setProcessing(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  const playAudio = async () => {
    if (!audioUrl) return;
    try {
      if (soundRef.current) { await soundRef.current.unloadAsync(); }
      const { sound } = await Audio.Sound.createAsync({ uri: audioUrl });
      soundRef.current = sound;
      await sound.playAsync();
    } catch (err) {
      Alert.alert('Error', 'Failed to play audio response.');
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <View style={s.headerIcon}>
          <Ionicons name="mic" size={24} color={COLORS.accent} />
        </View>
        <View>
          <Text style={s.headerTitle}>Voice Assistant</Text>
          <Text style={s.headerSub}>Speak to get medication info</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {/* Voice Button */}
        <View style={s.voiceSection}>
          <VoiceButton isRecording={isRecording} onPress={toggleRecording} disabled={processing} />
        </View>

        {processing && (
          <View style={s.processingBox}>
            <ActivityIndicator color={COLORS.primary} size="small" />
            <Text style={s.processingText}>Processing your voice...</Text>
          </View>
        )}

        {/* Transcript */}
        {transcript ? (
          <View style={s.resultBox}>
            <View style={s.resultHeader}>
              <Ionicons name="ear-outline" size={18} color={COLORS.accent} />
              <Text style={s.resultLabel}>You said:</Text>
            </View>
            <Text style={s.resultText}>{transcript}</Text>
          </View>
        ) : null}

        {/* AI Response */}
        {response ? (
          <View style={[s.resultBox, s.responseBox]}>
            <View style={s.resultHeader}>
              <Ionicons name="medical" size={18} color={COLORS.primary} />
              <Text style={s.resultLabel}>AI Response:</Text>
            </View>
            <Text style={s.resultText}>{response}</Text>
            {audioUrl && (
              <View style={s.playRow}>
                <Ionicons name="volume-high" size={16} color={COLORS.primaryLight} />
                <Text style={s.playBtn} onPress={playAudio}>Play Audio Response</Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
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
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.accent + '22',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FONTS.xl, fontWeight: '800', color: COLORS.textPrimary },
  headerSub: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  content: { padding: SPACING.lg, paddingBottom: 100 },
  voiceSection: { alignItems: 'center', paddingVertical: SPACING.xxl },
  processingBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, marginBottom: SPACING.lg,
  },
  processingText: { fontSize: FONTS.md, color: COLORS.textSecondary },
  resultBox: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: SPACING.lg,
    marginBottom: SPACING.md, borderWidth: 1, borderColor: COLORS.border,
  },
  responseBox: { borderColor: COLORS.primary + '44' },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  resultLabel: { fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textSecondary },
  resultText: { fontSize: FONTS.md, color: COLORS.textPrimary, lineHeight: 24 },
  playRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: SPACING.md, gap: 8,
    paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  playBtn: { fontSize: FONTS.sm, color: COLORS.primaryLight, fontWeight: '600' },
});
