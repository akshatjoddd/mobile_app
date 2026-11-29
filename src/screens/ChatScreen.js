import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Image,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, FONTS, SHADOWS, SPACING } from '../constants/theme';
import { MESSAGES } from '../data/mockData';
import {
  loadDraft,
  saveDraft,
  loadMessages,
  saveMessages,
} from '../utils/storage';

function getStatusColor(status) {
  if (status === 'online') return COLORS.online;
  if (status === 'away') return COLORS.warning;
  return COLORS.textMuted;
}

function getStatusText(status) {
  if (status === 'online') return 'Active now';
  if (status === 'away') return 'Away';
  return 'Offline';
}

function groupMessagesByDate(messages) {
  const items = [];
  let lastDate = null;

  for (const msg of messages) {
    if (msg.date !== lastDate) {
      items.push({ type: 'date', date: msg.date, id: `date-${msg.date}` });
      lastDate = msg.date;
    }
    items.push({ type: 'message', ...msg });
  }

  return items;
}

function DateSeparator({ date }) {
  return (
    <View style={styles.dateSeparator}>
      <View style={styles.dateLine} />
      <Text style={styles.dateText}>{date}</Text>
      <View style={styles.dateLine} />
    </View>
  );
}

function MessageStatus({ status }) {
  if (status === 'sending') {
    return (
      <Ionicons
        name="time-outline"
        size={13}
        color={COLORS.textSecondary}
        style={{ marginLeft: 4 }}
      />
    );
  }
  if (status === 'failed') {
    return (
      <Ionicons
        name="alert-circle"
        size={14}
        color={COLORS.error}
        style={{ marginLeft: 4 }}
      />
    );
  }
  return (
    <Ionicons
      name="checkmark-done"
      size={14}
      color={COLORS.accentLight}
      style={{ marginLeft: 4 }}
    />
  );
}

function MessageBubble({ message, isMe, showTail, index, onRetry }) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animValue, {
      toValue: 1,
      delay: Math.min(index * 40, 300),
      tension: 50,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, []);

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  const isFailed = isMe && message.status === 'failed';

  return (
    <Animated.View
      style={[
        styles.messageRow,
        isMe ? styles.messageRowMe : styles.messageRowOther,
        { opacity: animValue, transform: [{ translateY }] },
      ]}
    >
      <TouchableOpacity
        activeOpacity={isFailed ? 0.7 : 1}
        onPress={isFailed ? () => onRetry(message) : undefined}
        style={[
          styles.bubble,
          isMe ? styles.bubbleMe : styles.bubbleOther,
          showTail && (isMe ? styles.bubbleTailMe : styles.bubbleTailOther),
          !isMe && SHADOWS.bubble,
        ]}
      >
        {message.imageUri && (
          <Image source={{ uri: message.imageUri }} style={styles.messageImage} />
        )}
        {message.text ? (
          <Text style={[styles.messageText, isMe && styles.messageTextMe]}>
            {message.text}
          </Text>
        ) : null}
        <View style={styles.messageMeta}>
          <Text style={[styles.messageTime, isMe && styles.messageTimeMe]}>
            {isFailed ? 'Failed · Tap to retry' : message.time}
          </Text>
          {isMe && <MessageStatus status={message.status || 'sent'} />}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function ChatScreen({ route, navigation }) {
  const { chatId, user, pendingImageUri } = route.params;
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState(MESSAGES[chatId] || []);
  const [previewUri, setPreviewUri] = useState(pendingImageUri || null);
  const [offlineMode, setOfflineMode] = useState(false);
  const flatListRef = useRef(null);

  useEffect(() => {
    loadMessages(chatId, MESSAGES[chatId] || []).then((stored) => {
      setMessages(stored);
    });
    loadDraft(chatId).then((draft) => {
      if (draft) {
        setInputText(draft);
      }
    });
  }, [chatId]);

  useEffect(() => {
    if (pendingImageUri) {
      setPreviewUri(pendingImageUri);
    }
  }, [pendingImageUri]);

  function handleChangeText(text) {
    setInputText(text);
    saveDraft(chatId, text);
  }

  function deliverMessage(messageId) {
    setTimeout(() => {
      setMessages((prev) => {
        const next = prev.map((msg) => {
          if (msg.id !== messageId) return msg;
          return {
            ...msg,
            status: offlineMode ? 'failed' : 'sent',
            persisted: !offlineMode,
          };
        });
        saveMessages(chatId, next);
        return next;
      });
    }, 600);
  }

  function sendNewMessage(text, imageUri) {
    const newId = `m-${Date.now()}`;
    const newMessage = {
      id: newId,
      sender: 'me',
      text: text.trim(),
      imageUri: imageUri || null,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: 'Today',
      status: 'sending',
      persisted: false,
    };

    setMessages((prev) => {
      if (prev.some((m) => m.id === newId)) return prev;
      const next = [...prev, newMessage];
      saveMessages(chatId, next);
      return next;
    });

    deliverMessage(newId);
  }

  function handleSend() {
    if (inputText.trim().length === 0) return;
    sendNewMessage(inputText, null);
    setInputText('');
    saveDraft(chatId, '');
  }

  function handleRetryMessage(failedMsg) {
    setMessages((prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, status: 'sending' } : m))
    );
    deliverMessage(failedMsg.id);
  }

  async function handlePickImage(useCamera) {
    const permission = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        'Permission Required',
        useCamera
          ? 'Camera access was denied. Enable it in Settings to take photos.'
          : 'Photo library access was denied. Enable it in Settings to attach images.'
      );
      return;
    }

    const result = useCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });

    if (!result.canceled && result.assets?.[0]) {
      setPreviewUri(result.assets[0].uri);
    }
  }

  function handleAttachmentPress() {
    Alert.alert('Share Photo', 'Choose an option', [
      { text: 'Take Photo', onPress: () => handlePickImage(true) },
      { text: 'Photo Library', onPress: () => handlePickImage(false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function handleConfirmImage() {
    if (!previewUri) return;
    sendNewMessage(inputText, previewUri);
    setPreviewUri(null);
    setInputText('');
    saveDraft(chatId, '');
  }

  useEffect(() => {
    if (flatListRef.current && messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const groupedMessages = groupMessagesByDate(messages);
  const canSend = inputText.trim().length > 0;
  const statusColor = getStatusColor(user.status);
  const statusText = getStatusText(user.status);

  function renderItem({ item, index }) {
    if (item.type === 'date') {
      return <DateSeparator date={item.date} />;
    }

    const isMe = item.sender === 'me';
    const nextItem = groupedMessages[index + 1];
    const showTail =
      !nextItem || nextItem.type === 'date' || nextItem.sender !== item.sender;

    return (
      <MessageBubble
        message={item}
        isMe={isMe}
        showTail={showTail}
        index={index}
        onRetry={handleRetryMessage}
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity style={styles.headerProfile} activeOpacity={0.7}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>{user.avatar}</Text>
            <View style={[styles.headerOnlineDot, { backgroundColor: statusColor }]} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {user.name}
            </Text>
            <Text style={styles.headerStatus}>
              {offlineMode ? 'Simulated Offline' : statusText}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            onPress={() => setOfflineMode((prev) => !prev)}
          >
            <Ionicons
              name={offlineMode ? 'cloud-offline-outline' : 'cloud-done-outline'}
              size={20}
              color={offlineMode ? COLORS.error : COLORS.primary}
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIconBtn}>
            <Ionicons name="call-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIconBtn}>
            <Ionicons name="videocam-outline" size={22} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.messagesContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={groupedMessages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
        />

        <View style={styles.inputBar}>
          <TouchableOpacity style={styles.inputAction} onPress={handleAttachmentPress}>
            <Ionicons name="add-circle" size={28} color={COLORS.primary} />
          </TouchableOpacity>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.textMuted}
              value={inputText}
              onChangeText={handleChangeText}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity style={styles.emojiButton} onPress={() => handlePickImage(true)}>
              <Ionicons name="camera-outline" size={22} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.sendButton, canSend && styles.sendButtonActive]}
            onPress={handleSend}
            disabled={!canSend}
          >
            <Ionicons
              name={canSend ? 'send' : 'mic'}
              size={20}
              color={canSend ? COLORS.textPrimary : COLORS.textMuted}
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!previewUri} transparent animationType="fade">
        <View style={styles.previewOverlay}>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>Preview Photo</Text>
            {previewUri && (
              <Image source={{ uri: previewUri }} style={styles.previewImage} />
            )}
            <View style={styles.previewActions}>
              <TouchableOpacity
                style={styles.previewCancelBtn}
                onPress={() => setPreviewUri(null)}
              >
                <Text style={styles.previewCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.previewSendBtn}
                onPress={handleConfirmImage}
              >
                <Text style={styles.previewSendText}>Send Photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 58 : 40,
    paddingBottom: SPACING.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.xs,
  },
  headerProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  headerAvatarText: {
    fontSize: 20,
  },
  headerOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  headerInfo: {
    flex: 1,
  },
  headerName: {
    ...FONTS.bodyBold,
    color: COLORS.textPrimary,
  },
  headerStatus: {
    ...FONTS.small,
    color: COLORS.accent,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesList: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  dateSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.divider,
  },
  dateText: {
    ...FONTS.caption,
    color: COLORS.textMuted,
    marginHorizontal: SPACING.md,
  },
  messageRow: {
    marginBottom: SPACING.xs,
    paddingHorizontal: SPACING.xs,
  },
  messageRowMe: {
    alignItems: 'flex-end',
  },
  messageRowOther: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: 20,
  },
  bubbleMe: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 20,
  },
  bubbleOther: {
    backgroundColor: COLORS.received,
    borderBottomLeftRadius: 20,
  },
  bubbleTailMe: {
    borderBottomRightRadius: 6,
  },
  bubbleTailOther: {
    borderBottomLeftRadius: 6,
  },
  messageImage: {
    width: 210,
    height: 160,
    borderRadius: 12,
    marginBottom: SPACING.xs,
  },
  messageText: {
    ...FONTS.body,
    color: COLORS.textPrimary,
    lineHeight: 21,
  },
  messageTextMe: {
    color: '#FFFFFF',
  },
  messageMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: SPACING.xs,
  },
  messageTime: {
    ...FONTS.small,
    color: COLORS.textMuted,
  },
  messageTimeMe: {
    color: 'rgba(255,255,255,0.7)',
  },
  typingBubble: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
  },
  typingDots: {
    flexDirection: 'row',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.textMuted,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    paddingBottom: Platform.OS === 'ios' ? SPACING.xxl : SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    gap: SPACING.sm,
  },
  inputAction: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 2,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.inputBg,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.divider,
    paddingHorizontal: SPACING.lg,
    paddingVertical: Platform.OS === 'ios' ? SPACING.sm : 0,
    minHeight: 42,
    maxHeight: 120,
  },
  textInput: {
    flex: 1,
    ...FONTS.body,
    color: COLORS.textPrimary,
    paddingVertical: Platform.OS === 'ios' ? SPACING.xs : SPACING.sm,
    maxHeight: 100,
  },
  emojiButton: {
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.sm,
    paddingBottom: Platform.OS === 'ios' ? 2 : SPACING.sm,
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: COLORS.primary,
    ...SHADOWS.card,
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  previewCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  previewTitle: {
    ...FONTS.h3,
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    textAlign: 'center',
  },
  previewImage: {
    width: '100%',
    height: 260,
    borderRadius: 14,
    marginBottom: SPACING.lg,
  },
  previewActions: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  previewCancelBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
  },
  previewCancelText: {
    ...FONTS.bodyBold,
    color: COLORS.textSecondary,
  },
  previewSendBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  previewSendText: {
    ...FONTS.bodyBold,
    color: COLORS.textPrimary,
  },
});
