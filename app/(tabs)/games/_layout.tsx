import { Stack } from 'expo-router';

export default function GamesLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="memory" options={{ headerShown: false }} />
      <Stack.Screen name="puzzle" options={{ headerShown: false }} />
      <Stack.Screen name="board" options={{ headerShown: false }} />
      <Stack.Screen name="dame" options={{ headerShown: false }} />
    </Stack>
  );
}
