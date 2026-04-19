/**
 * ChatAssistant — AI chat interface for patient queries.
 */
import React, { useState, useRef } from 'react';
import * as ImagePicker from 'expo-image-picker';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  SafeAreaView, ActivityIndicator, KeyboardAvoidingView, Platform, Alert, Image
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SPACING, API_BASE_URL } from '../utils/constants';
import { aiAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ChatBubble from '../components/ChatBubble';

export default function ChatAssistant() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([
    {
      id: '0', role: 'ai',
      text: "Hello! I'm your medical assistant. Ask me about your medications, schedule, or anything related to your prescriptions. You can also send me a photo of your medicine! 💊",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const listRef = useRef(null);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera access is required to take photos.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0].uri);
    }
  };

  const sendMessage = async () => {
    const query = input.trim();
    if ((!query && !selectedImage) || loading) return;

    const userMsg = { 
      id: Date.now().toString(), 
      role: 'user', 
      text: query || 'Sent an image', 
      imageUri: selectedImage,
      timestamp: Date.now() 
    };
    
    setMessages(prev => [...prev, userMsg]);
    const currentQuery = query || "Please analyze this image.";
    const currentImage = selectedImage;
    
    setInput('');
    setSelectedImage(null);
    setLoading(true);

    try {
      const res = await aiAPI.chatQuery(user.patientId, currentQuery, currentImage);
      const aiMsg = {
        id: (Date.now() + 1).toString(), role: 'ai',
        text: res.data.response, timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      const errMsg = {
        id: (Date.now() + 1).toString(), role: 'ai',
        text: "Sorry, I couldn't process your request. Please try again.",
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      setIsRecording(true);
    } catch (err) {
      Alert.alert('Permission Error', 'Failed to start recording. Please grant microphone access.');
    }
  };

  const stopRecording = async () => {
    setRecording(undefined);
    setIsRecording(false);
    if (!recording) return;

    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    await sendVoiceQuery(uri);
  };

  const sendVoiceQuery = async (uri) => {
    if (loading) return;
    setLoading(true);

    const userMsg = { id: Date.now().toString(), role: 'user', text: '🎤 Voice Message', timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);

    try {
      const res = await aiAPI.voiceQuery(user.patientId, uri);
      
      if (res.data.transcribed_text) {
        setMessages(prev => prev.map(m => m.id === userMsg.id ? { ...m, text: `🎤 ${res.data.transcribed_text}` } : m));
      }

      const aiMsg = {
        id: (Date.now() + 1).toString(), role: 'ai',
        text: res.data.text_response, timestamp: Date.now(),
      };
      setMessages(prev => [...prev, aiMsg]);

      if (res.data.audio_url) {
        const soundObject = new Audio.Sound();
        try {
          await soundObject.loadAsync({ uri: `${API_BASE_URL}${res.data.audio_url}` });
          await soundObject.playAsync();
        } catch (error) {
          console.error("Audio playback error:", error);
        }
      }
    } catch (err) {
      const errMsg = {
        id: (Date.now() + 1).toString(), role: 'ai',
        text: "Sorry, I couldn't process your voice request.",
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const quickQuestions = [
    "Which medicine should I take now?",
    "What did I miss today?",
    "Show my schedule",
  ];

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <View style={s.headerIcon}>
          <Ionicons name="chatbubbles" size={24} color={COLORS.primary} />
        </View>
        <View>
          <Text style={s.headerTitle}>AI Assistant</Text>
          <Text style={s.headerSub}>Powered by your prescriptions</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }} keyboardVerticalOffset={90}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <ChatBubble message={item} />}
          contentContainerStyle={s.chatList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            <View style={s.quickRow}>
              {quickQuestions.map((q, i) => (
                <TouchableOpacity key={i} style={s.quickBtn} onPress={() => { setInput(q); }}>
                  <Text style={s.quickText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </View>
          }
        />

        {loading && (
          <View style={s.typingRow}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={s.typingText}>AI is thinking...</Text>
          </View>
        )}

        {selectedImage && (
          <View style={s.previewContainer}>
            <Image source={{ uri: selectedImage }} style={s.previewImage} />
            <TouchableOpacity style={s.removeImageBtn} onPress={() => setSelectedImage(null)}>
              <Ionicons name="close-circle" size={24} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        )}

        <View style={s.inputRow}>
          <TouchableOpacity 
            style={s.attachBtn} 
            onPress={() => Alert.alert(
              'Attach Media',
              'Choose an option',
              [
                { text: 'Camera', onPress: takePhoto },
                { text: 'Gallery', onPress: pickImage },
                { text: 'Cancel', style: 'cancel' }
              ]
            )}
          >
            <Ionicons name="add-circle" size={28} color={COLORS.primary} />
          </TouchableOpacity>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder={isRecording ? "Recording audio..." : "Ask or attach media..."}
            placeholderTextColor={isRecording ? COLORS.danger : COLORS.textMuted}
            editable={!isRecording}
            multiline
            maxLength={500}
            onSubmitEditing={sendMessage}
          />
          {(input.trim() || selectedImage) ? (
            <TouchableOpacity
              style={[s.sendBtn, loading && s.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={loading}
            >
              <Ionicons name="send" size={20} color="#fff" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[s.micBtn, isRecording && s.micBtnActive, loading && s.sendBtnDisabled]}
              onPressIn={startRecording}
              onPressOut={stopRecording}
              disabled={loading}
            >
              <Ionicons name="mic" size={24} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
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
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary + '22',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FONTS.xl, fontWeight: '800', color: COLORS.textPrimary },
  headerSub: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  chatList: { padding: SPACING.md, paddingBottom: 20 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: SPACING.lg },
  quickBtn: {
    backgroundColor: COLORS.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: COLORS.primary + '44',
  },
  quickText: { fontSize: FONTS.xs, color: COLORS.primaryLight },
  typingRow: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.lg, paddingBottom: 8, gap: 8,
  },
  typingText: { fontSize: FONTS.sm, color: COLORS.textMuted },
  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end', padding: SPACING.md,
    borderTopWidth: 1, borderTopColor: COLORS.border, backgroundColor: COLORS.surface,
  },
  input: {
    flex: 1, backgroundColor: COLORS.background, borderRadius: 20, paddingHorizontal: 16,
    paddingVertical: 12, color: COLORS.textPrimary, fontSize: FONTS.md, maxHeight: 100,
    borderWidth: 1, borderColor: COLORS.border,
  },
  attachBtn: {
    padding: 8, marginRight: 4, justifyContent: 'center', alignItems: 'center'
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
  micBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.success,
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
  micBtnActive: {
    backgroundColor: COLORS.danger,
    transform: [{ scale: 1.1 }],
  },
  sendBtnDisabled: { backgroundColor: COLORS.textMuted },
  previewContainer: {
    padding: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    flexDirection: 'row',
  },
  previewImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  removeImageBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: 'transparent',
  },
});
