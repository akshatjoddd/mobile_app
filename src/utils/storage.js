import AsyncStorage from '@react-native-async-storage/async-storage';
import { CHATS } from '../data/mockData';

const LAST_CHAT_KEY = '@last_opened_chat';

export async function loadMessages(chatId, fallbackMessages) {
  try {
    const raw = await AsyncStorage.getItem(`@messages_${chatId}`);
    if (!raw) return fallbackMessages;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallbackMessages;
  } catch {
    return fallbackMessages;
  }
}

export async function saveMessages(chatId, messages) {
  try {
    await AsyncStorage.setItem(`@messages_${chatId}`, JSON.stringify(messages));
  } catch {
  }
}

export async function loadDraft(chatId) {
  try {
    const raw = await AsyncStorage.getItem(`@draft_${chatId}`);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    return typeof parsed === 'string' ? parsed : '';
  } catch {
    return '';
  }
}

export async function saveDraft(chatId, text) {
  try {
    await AsyncStorage.setItem(`@draft_${chatId}`, JSON.stringify(text));
  } catch {
  }
}

export async function loadLastOpenedChat() {
  try {
    const raw = await AsyncStorage.getItem(LAST_CHAT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveLastOpenedChat(chatInfo) {
  try {
    await AsyncStorage.setItem(LAST_CHAT_KEY, JSON.stringify(chatInfo));
  } catch {
  }
}

export async function fetchRemoteChats() {
  const response = await fetch('https://jsonplaceholder.typicode.com/users');
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  const remoteUsers = await response.json();

  return CHATS.map((chat, index) => {
    const remote = remoteUsers[index];
    if (!remote || chat.user.isGroup) {
      return chat;
    }
    return {
      ...chat,
      user: {
        ...chat.user,
        name: remote.name,
        bio: remote.company?.catchPhrase || chat.user.bio,
      },
    };
  });
}
