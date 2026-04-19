import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView, Alert, ActivityIndicator,
  Animated, Easing, TouchableOpacity
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING, API_BASE_URL } from '../utils/constants';
import { aiAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import VoiceButton from '../components/VoiceButton';

export default function VoiceAssistant() {
  const { user } = useAuth();
  const [isRecording, setIsRecording] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | listening | thinking | speaking
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  
  const recordingRef = useRef(null);
  const soundRef = useRef(null);
  const waveAnims = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];

  useEffect(() => {
    if (isRecording || status === 'speaking') {
      const animations = waveAnims.map((anim, i) => 
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 400 + (i * 100),
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 0,
              duration: 400 + (i * 100),
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        )
      );
      animations.forEach(a => a.start());
      return () => animations.forEach(a => a.stop());
    }
  }, [isRecording, status]);

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) { 
        Alert.alert('Permission needed', 'Microphone access is required.'); 
        return; 
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
      setStatus('listening');
      setTranscript(''); setResponse(''); setAudioUrl(null);
    } catch (err) {
      Alert.alert('Error', 'Failed to start recording.');
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;
    setIsRecording(false);
    setStatus('thinking');
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      const res = await aiAPI.voiceQuery(user.patientId, uri);
      setTranscript(res.data.transcribed_text || '');
      setResponse(res.data.text_response || '');
      
      if (res.data.audio_url) {
        const fullUrl = API_BASE_URL + res.data.audio_url;
        setAudioUrl(fullUrl);
        playAudio(fullUrl);
      } else {
        setStatus('idle');
      }
    } catch (err) {
      Alert.alert('Error', 'Voice processing failed. Try again.');
      setStatus('idle');
    }
  };

  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  const playAudio = async (url = audioUrl) => {
    if (!url) return;
    setStatus('speaking');
    try {
      if (soundRef.current) { await soundRef.current.unloadAsync(); }
      const { sound } = await Audio.Sound.createAsync({ uri: url });
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) setStatus('idle');
      });
      await sound.playAsync();
    } catch (err) {
      Alert.alert('Error', 'Failed to play audio response.');
      setStatus('idle');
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
          <Text style={s.headerSub}>Premium AI Voice Interface</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.content}>
        {/* Status Section */}
        <View style={s.statusContainer}>
          <Text style={[s.statusText, status !== 'idle' && { color: COLORS.accentLight }]}>
            {status === 'idle' ? 'Ready to listen' : 
             status === 'listening' ? 'Listening...' :
             status === 'thinking' ? 'Processing...' : 'Speaking...'}
          </Text>
        </View>

        {/* Waves Visualization */}
        <View style={s.waveContainer}>
          {waveAnims.map((anim, i) => (
            <Animated.View
              key={i}
              style={[
                s.wave,
                {
                  transform: [
                    { scaleY: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }
                  ],
                  opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }),
                  height: 40 + (i * 20),
                  backgroundColor: i === 0 ? COLORS.accent : i === 1 ? COLORS.primary : COLORS.success
                }
              ]}
            />
          ))}
        </View>

        {/* Voice Button */}
        <View style={s.voiceSection}>
          <VoiceButton isRecording={isRecording} onPress={toggleRecording} disabled={status === 'thinking'} />
          <Text style={s.hintText}>Tap the mic to start speaking</Text>
        </View>

        {/* Transcript & Response Area */}
        <View style={s.interactionArea}>
          {status === 'thinking' ? (
            <View style={s.processingBox}>
              <ActivityIndicator color={COLORS.accent} size="large" />
              <Text style={s.processingText}>AI is analyzing your voice...</Text>
            </View>
          ) : (
            <>
              {transcript ? (
                <View style={s.transcriptBox}>
                  <Text style={s.transcriptLabel}>You said:</Text>
                  <Text style={s.transcriptText}>"{transcript}"</Text>
                </View>
              ) : null}

              {response ? (
                <Animated.View style={s.responseCard}>
                  <View style={s.responseHeader}>
                    <View style={s.aiBadge}>
                      <Ionicons name="medical" size={16} color="#fff" />
                    </View>
                    <Text style={s.responseLabel}>AI MEDICAL ASSISTANT</Text>
                  </View>
                  
                  <Text style={s.responseText}>{response}</Text>
                  
                  {audioUrl && (
                    <TouchableOpacity style={s.listenBtn} onPress={() => playAudio()}>
                      <Ionicons name="volume-high" size={20} color="#fff" />
                      <Text style={s.listenBtnText}>Listen Again</Text>
                    </TouchableOpacity>
                  )}
                </Animated.View>
              ) : (
                <View style={s.emptyState}>
                  <Ionicons name="chatbubble-ellipses-outline" size={48} color={COLORS.surfaceLight} />
                  <Text style={s.emptyText}>Ask about your meds like "When is my next dose?"</Text>
                </View>
              )}
            </>
          )}
        </View>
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
  
  statusContainer: { alignItems: 'center', marginTop: SPACING.md },
  statusText: { fontSize: FONTS.lg, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 1 },
  
  waveContainer: { 
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', 
    height: 100, gap: 12, marginVertical: SPACING.xl 
  },
  wave: { width: 8, borderRadius: 4 },

  voiceSection: { alignItems: 'center', marginBottom: SPACING.xxl },
  hintText: { fontSize: FONTS.sm, color: COLORS.textMuted, marginTop: SPACING.md },

  interactionArea: { minHeight: 200 },
  processingBox: { alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: 16 },
  processingText: { fontSize: FONTS.md, color: COLORS.accentLight, fontWeight: '600' },

  transcriptBox: { 
    backgroundColor: COLORS.surface, padding: SPACING.md, borderRadius: 12, 
    borderLeftWidth: 4, borderLeftColor: COLORS.accent, marginBottom: SPACING.lg 
  },
  transcriptLabel: { fontSize: FONTS.xs, fontWeight: '800', color: COLORS.accent, marginBottom: 4 },
  transcriptText: { fontSize: FONTS.md, color: COLORS.textPrimary, fontStyle: 'italic' },

  responseCard: { 
    backgroundColor: COLORS.surface, borderRadius: 24, padding: SPACING.xl,
    shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 10 }, 
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 10,
    borderWidth: 1, borderColor: COLORS.primary + '33'
  },
  responseHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: SPACING.md },
  aiBadge: { 
    width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.primary, 
    alignItems: 'center', justifyContent: 'center' 
  },
  responseLabel: { fontSize: FONTS.xs, fontWeight: '900', color: COLORS.primaryLight, letterSpacing: 1 },
  responseText: { fontSize: FONTS.lg, color: COLORS.textPrimary, lineHeight: 28, fontWeight: '500' },
  
  listenBtn: { 
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', 
    backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 12, 
    marginTop: SPACING.xl, gap: 8 
  },
  listenBtnText: { color: '#fff', fontSize: FONTS.md, fontWeight: '700' },

  emptyState: { alignItems: 'center', marginTop: SPACING.xxl, opacity: 0.5 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', marginTop: SPACING.md, paddingHorizontal: SPACING.xl },
});
