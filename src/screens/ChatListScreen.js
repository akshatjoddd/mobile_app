import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Animated,
  StatusBar,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { COLORS, FONTS, SHADOWS, SPACING } from '../constants/theme';
import { CHATS, USERS } from '../data/mockData';
import {
  fetchRemoteChats,
  loadLastOpenedChat,
  saveLastOpenedChat,
} from '../utils/storage';
import { scheduleChatNotification } from '../../App';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

const FILTERS = ['All', 'Unread', 'Groups', 'Pinned'];
const ONLINE_USERS = Object.values(USERS).filter(
  (user) => user.status === 'online' && user.id !== 'me'
);

function getShortName(fullName) {
  return fullName.split(' ')[0];
}

function filterChats(chats, searchQuery, activeFilter) {
  const query = searchQuery.toLowerCase();

  return chats.filter((chat) => {
    const matchesSearch = chat.user.name.toLowerCase().includes(query);
    if (!matchesSearch) {
      return false;
    }

    if (activeFilter === 'Unread') return chat.unread > 0;
    if (activeFilter === 'Groups') return chat.user.isGroup;
    if (activeFilter === 'Pinned') return chat.pinned;
    return true;
  });
}

function StoryBubble({ user, index }) {
  const scaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      delay: index * 80,
      tension: 50,
      friction: 7,
      useNativeDriver: true,
    }).start();
  }, []);

  const isOnline = user.status === 'online';

  return (
    <Animated.View style={[styles.storyContainer, { transform: [{ scale: scaleAnim }] }]}>
      <View style={[styles.storyRing, isOnline && styles.storyRingActive]}>
        <View style={styles.storyAvatar}>
          <Text style={styles.storyAvatarText}>{user.avatar}</Text>
        </View>
      </View>
      <Text style={styles.storyName} numberOfLines={1}>
        {getShortName(user.name)}
      </Text>
    </Animated.View>
  );
}

function ChatItem({ chat, onPress, index, isLastOpened }) {
  const translateX = useRef(new Animated.Value(60)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 400,
        delay: index * 60,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay: index * 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const { user, unread, pinned, time, lastMessage } = chat;
  const hasUnread = unread > 0;
  const unreadLabel = unread > 99 ? '99+' : unread;

  return (
    <AnimatedTouchable
      style={[
        styles.chatItem,
        hasUnread && styles.chatItemUnread,
        { transform: [{ translateX }], opacity },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.avatarContainer}>
        <View style={[styles.avatar, hasUnread && styles.avatarUnread]}>
          <Text style={styles.avatarText}>{user.avatar}</Text>
        </View>
        {user.status === 'online' && <View style={styles.onlineDot} />}
      </View>

      <View style={styles.chatContent}>
        <View style={styles.chatHeader}>
          <View style={styles.nameRow}>
            {pinned && (
              <Ionicons name="pin" size={12} color={COLORS.primary} style={{ marginRight: 4 }} />
            )}
            <Text style={[styles.chatName, hasUnread && styles.chatNameUnread]} numberOfLines={1}>
              {user.name}
            </Text>
          </View>
          <Text style={[styles.chatTime, hasUnread && styles.chatTimeUnread]}>
            {isLastOpened ? 'Recent' : time}
          </Text>
        </View>
        <View style={styles.chatFooter}>
          <Text
            style={[styles.lastMessage, hasUnread && styles.lastMessageUnread]}
            numberOfLines={1}
          >
            {lastMessage}
          </Text>
          {hasUnread && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{unreadLabel}</Text>
            </View>
          )}
        </View>
      </View>
    </AnimatedTouchable>
  );
}

export default function ChatListScreen({ navigation }) {
  const [chats, setChats] = useState(CHATS);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [lastOpenedId, setLastOpenedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');
  const headerOpacity = useRef(new Animated.Value(0)).current;

  async function loadChats() {
    setLoading(true);
    setFetchError(null);
    try {
      const remoteChats = await fetchRemoteChats();
      setChats(remoteChats);
    } catch {
      setFetchError('Offline mode — showing saved chats');
      setChats(CHATS);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    Animated.timing(headerOpacity, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();

    loadChats();
    loadLastOpenedChat().then((saved) => {
      if (saved?.chatId) {
        setLastOpenedId(saved.chatId);
      }
    });
  }, []);

  const filteredChats = filterChats(chats, searchQuery, activeFilter);

  async function openChat(chat) {
    setLastOpenedId(chat.id);
    await saveLastOpenedChat({ chatId: chat.id, name: chat.user.name });
    navigation.navigate('Chat', {
      chatId: chat.id,
      user: chat.user,
    });
  }

  async function handleQuickCamera() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera Permission Needed',
        'Please allow camera access in Settings to take and send photos.'
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!result.canceled && result.assets?.[0] && chats[0]) {
      navigation.navigate('Chat', {
        chatId: chats[0].id,
        user: chats[0].user,
        pendingImageUri: result.assets[0].uri,
      });
    }
  }

  async function handleTestNotification() {
    const targetChat = chats[0];
    if (!targetChat) return;
    const scheduled = await scheduleChatNotification(targetChat, 2);
    if (!scheduled) {
      Alert.alert(
        'Notifications Disabled',
        'Enable notification permissions in Settings to receive message alerts.'
      );
    } else {
      Alert.alert(
        'Notification Scheduled',
        `A notification from ${targetChat.user.name} will appear in 2 seconds. Tap it to open the chat.`
      );
    }
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      <Animated.View style={[styles.header, { opacity: headerOpacity }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Chats</Text>
            <Text style={styles.headerSubtitle}>
              {ONLINE_USERS.length} friends online
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconButton} onPress={handleTestNotification}>
              <Ionicons name="notifications-outline" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={handleQuickCamera}>
              <Ionicons name="camera-outline" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={loadChats}>
              <Ionicons name="refresh-outline" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search conversations..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {FILTERS.map((filter) => {
            const isActive = activeFilter === filter;
            return (
              <TouchableOpacity
                key={filter}
                style={[styles.filterPill, isActive && styles.filterPillActive]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text style={[styles.filterText, isActive && styles.filterTextActive]}>
                  {filter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Animated.View>

      <View style={styles.storiesSection}>
        <FlatList
          horizontal
          data={ONLINE_USERS}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => <StoryBubble user={item} index={index} />}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storiesList}
        />
      </View>

      <View style={styles.divider} />

      {fetchError && (
        <TouchableOpacity style={styles.errorBanner} onPress={loadChats}>
          <Text style={styles.errorBannerText}>{fetchError} · Tap to retry</Text>
        </TouchableOpacity>
      )}

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.emptyText}>Loading conversations...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredChats}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <ChatItem
              chat={item}
              index={index}
              isLastOpened={item.id === lastOpenedId}
              onPress={() => openChat(item)}
            />
          )}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>No conversations found</Text>
            </View>
          }
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => chats[0] && openChat(chats[0])}>
        <Ionicons name="chatbubble-ellipses" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 44,
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.background,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  headerTitle: {
    ...FONTS.h1,
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    ...FONTS.caption,
    color: COLORS.accent,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    paddingHorizontal: SPACING.md,
    paddingVertical: Platform.OS === 'ios' ? SPACING.md : SPACING.xs,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  searchInput: {
    flex: 1,
    marginLeft: SPACING.sm,
    ...FONTS.body,
    color: COLORS.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  filterPill: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterPillActive: {
    backgroundColor: COLORS.primary + '20',
    borderColor: COLORS.primary,
  },
  filterText: {
    ...FONTS.caption,
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  storiesSection: {
    marginTop: SPACING.md,
  },
  storiesList: {
    paddingHorizontal: SPACING.xl,
    gap: SPACING.lg,
  },
  storyContainer: {
    alignItems: 'center',
    width: 68,
  },
  storyRing: {
    padding: 2.5,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  storyRingActive: {
    borderColor: COLORS.primary,
  },
  storyAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storyAvatarText: {
    fontSize: 24,
  },
  storyName: {
    ...FONTS.small,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginHorizontal: SPACING.xl,
    marginVertical: SPACING.md,
  },
  errorBanner: {
    marginHorizontal: SPACING.xl,
    marginBottom: SPACING.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.warning,
  },
  errorBannerText: {
    ...FONTS.caption,
    color: COLORS.warning,
    textAlign: 'center',
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  chatList: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 100,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.xs,
    borderRadius: 16,
  },
  chatItemUnread: {
    backgroundColor: COLORS.surfaceLight,
    ...SHADOWS.card,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.surfaceLight,
  },
  avatarUnread: {
    borderColor: COLORS.primary,
  },
  avatarText: {
    fontSize: 26,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.online,
    borderWidth: 2.5,
    borderColor: COLORS.background,
  },
  chatContent: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: SPACING.sm,
  },
  chatName: {
    ...FONTS.bodyBold,
    color: COLORS.textSecondary,
    flex: 1,
  },
  chatNameUnread: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  chatTime: {
    ...FONTS.small,
    color: COLORS.textMuted,
  },
  chatTimeUnread: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  chatFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    ...FONTS.body,
    color: COLORS.textMuted,
    flex: 1,
    marginRight: SPACING.sm,
  },
  lastMessageUnread: {
    color: COLORS.textSecondary,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    ...FONTS.small,
    color: COLORS.textPrimary,
    fontWeight: '800',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: SPACING.md,
  },
  emptyText: {
    ...FONTS.body,
    color: COLORS.textMuted,
  },
  fab: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.card,
  },
});
