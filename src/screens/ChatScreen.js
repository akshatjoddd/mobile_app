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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, SHADOWS, SPACING } from '../constants/theme';
import { MESSAGES } from '../data/mockData';

function DateSeparator({ date }) {
  return (
    <View style={styles.dateSeparator}>
      <View style={styles.dateLine} />
      <Text style={styles.dateText}>{date}</Text>
      <View style={styles.dateLine} />
    </View>
  );
}

function MessageBubble({ message, isMe, showTail, index }) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(animValue, {
      toValue: 1,
      delay: index * 40,
      tension: 50,
      friction: 8,
      useNativeDriver: true,
    }).start();
  }, []);

  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  return (
    <Animated.View
      style={[
        styles.messageRow,
        isMe ? styles.messageRowMe : styles.messageRowOther,
        { opacity: animValue, transform: [{ translateY }] },
      ]}
    >
      <View
        style={[
          styles.bubble,
          isMe ? styles.bubbleMe : styles.bubbleOther,
          showTail && (isMe ? styles.bubbleTailMe : styles.bubbleTailOther),
          !isMe && SHADOWS.bubble,
        ]}
      >
        <Text style={[styles.messageText, isMe && styles.messageTextMe]}>
          {message.text}
        </Text>
        <View style={styles.messageMeta}>
          <Text style={[styles.messageTime, isMe && styles.messageTimeMe]}>
            {message.time}
          </Text>
          {isMe && (
            <Ionicons
              name="checkmark-done"
              size={14}
              color={COLORS.accentLight}
              style={{ marginLeft: 4 }}
            />
          )}
        </View>
      </View>
    </Animated.View>
  );
}

export default function ChatScreen({ route, navigation }) {
  const { chatId, user } = route.params;
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState(MESSAGES[chatId] || []);
  const flatListRef = useRef(null);

  const groupedMessages = [];
  let lastDate = null;
  messages.forEach((msg) => {
    if (msg.date !== lastDate) {
      groupedMessages.push({ type: 'date', date: msg.date, id: `date-${msg.date}` });
      lastDate = msg.date;
    }
    groupedMessages.push({ type: 'message', ...msg });
  });
  const canSend = inputText.trim().length > 0;
  const statusColor = user.status === 'online' ? COLORS.online : user.status === 'away' ? COLORS.warning : COLORS.textMuted;
  const statusText = user.status === 'online' ? 'Active now' : user.status === 'away' ? 'Away' : 'Offline';

  function handleSend() {
    if (!canSend) return;

    const newMessage = {
      id: `m${messages.length + 1}`,
      sender: 'me',
      text: inputText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: 'Today',
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputText('');
  }

  useEffect(() => {
    if (flatListRef.current && messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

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
            <Text style={styles.headerStatus}>{statusText}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerActions}>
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
          <TouchableOpacity style={styles.inputAction}>
            <Ionicons name="add-circle" size={28} color={COLORS.primary} />
          </TouchableOpacity>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              placeholder="Type a message..."
              placeholderTextColor={COLORS.textMuted}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity style={styles.emojiButton}>
              <Ionicons name="happy-outline" size={22} color={COLORS.textMuted} />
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
});
