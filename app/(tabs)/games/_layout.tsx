import { Stack } from 'expo-router';

export default function GamesLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="memory" options={{ headerShown: false }} />
      <Stack.Screen name="puzzle" options={{ headerShown: false }} />
      <Stack.Screen name="dame" options={{ headerShown: false }} />
      <Stack.Screen name="words" options={{ headerShown: false }} />
      <Stack.Screen name="spelling" options={{ headerShown: false }} />
      <Stack.Screen name="listening" options={{ headerShown: false }} />
      <Stack.Screen name="grammar" options={{ headerShown: false }} />
      <Stack.Screen name="skat" options={{ headerShown: false }} />
      <Stack.Screen name="romme" options={{ headerShown: false }} />
      <Stack.Screen name="doppelkopf" options={{ headerShown: false }} />
      <Stack.Screen name="maumau" options={{ headerShown: false }} />
      <Stack.Screen name="guide" options={{ headerShown: false }} />
      <Stack.Screen name="kniffel" options={{ headerShown: false }} />
      <Stack.Screen name="mensch" options={{ headerShown: false }} />
      <Stack.Screen name="stadtlandfluss" options={{ headerShown: false }} />
      <Stack.Screen name="galgenmaennchen" options={{ headerShown: false }} />
    </Stack>
  );
}
