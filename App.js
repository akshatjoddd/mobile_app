import React, { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import {
  NavigationContainer,
  DefaultTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';

import ChatListScreen from './src/screens/ChatListScreen';
import ChatScreen from './src/screens/ChatScreen';

const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef();

const activeChatRef = { current: null };
const appStateRef = { current: AppState.currentState };

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification.request.content.data || {};
    const isViewingSameChat =
      appStateRef.current === 'active' &&
      data.chatId &&
      activeChatRef.current === data.chatId;

    return {
      shouldShowAlert: !isViewingSameChat,
      shouldPlaySound: !isViewingSameChat,
      shouldSetBadge: false,
    };
  },
});

const DarkNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#0A0A14',
    card: '#12121E',
    text: '#FFFFFF',
    border: '#1E1E36',
    primary: '#6C63FF',
  },
};

function getActiveChatId(state) {
  if (!state || !state.routes) return null;
  const currentRoute = state.routes[state.index];
  if (currentRoute.name === 'Chat' && currentRoute.params?.chatId) {
    return currentRoute.params.chatId;
  }
  return null;
}

export async function scheduleChatNotification(chat, delaySeconds = 2) {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    if (req.status !== 'granted') {
      return false;
    }
  }

  if (appStateRef.current === 'active' && activeChatRef.current === chat.id) {
    return false;
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: chat.user.name,
      body: chat.lastMessage,
      data: { chatId: chat.id, user: chat.user },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delaySeconds,
    },
  });

  return true;
}

export default function App() {
  const responseListener = useRef(null);

  useEffect(() => {
    Notifications.requestPermissionsAsync().catch(() => {});

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      appStateRef.current = nextState;
    });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
        if (data?.chatId && data?.user && navigationRef.isReady()) {
          navigationRef.navigate('Chat', {
            chatId: data.chatId,
            user: data.user,
          });
        }
      });

    return () => {
      appStateSub.remove();
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={DarkNavTheme}
      onStateChange={(state) => {
        activeChatRef.current = getActiveChatId(state);
      }}
    >
      <StatusBar style="light" />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: '#0A0A14' },
        }}
      >
        <Stack.Screen name="ChatList" component={ChatListScreen} />
        <Stack.Screen name="Chat" component={ChatScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
