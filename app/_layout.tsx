import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Theme, ThemeProvider } from '@react-navigation/native';
import { DarkTheme } from '@react-navigation/native/src/theming/DarkTheme';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { I18nextProvider } from 'react-i18next';
import { Platform } from 'react-native';

import { QuizProvider } from '@/components/Quizprovider';
import { GlossaryProvider } from '@/components/GlossaryProvider';
import {
  GamificationProvider,
  AchievementModal,
} from '@/components/gamification';
import { Music } from '@/components/Music';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import i18n from '@/components/i18n';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  // Register service worker for web
  useEffect(() => {
    if (Platform.OS === 'web' && 'serviceWorker' in navigator) {
      // Wait for window to fully load before registering SW
      const registerSW = async () => {
        try {
          const registration = await navigator.serviceWorker.register(
            '/sw.js',
            {
              scope: '/',
            },
          );
          console.log(
            '[App] Service Worker registered with scope:',
            registration.scope,
          );

          // Check for updates
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (
                  newWorker.state === 'installed' &&
                  navigator.serviceWorker.controller
                ) {
                  console.log('[App] New content available, please refresh.');
                }
              });
            }
          });
        } catch (error) {
          console.error('[App] Service Worker registration failed:', error);
        }
      };

      // Register after page fully loads
      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW);
        return () => window.removeEventListener('load', registerSW);
      }
    }
  }, []);

  if (!loaded) {
    return null;
  }

  return (
    <I18nextProvider i18n={i18n}>
      <RootLayoutNav />
    </I18nextProvider>
  );
}

function MusicFromContext() {
  const { musicEnabled } = require('@/components/Quizprovider').useQuiz();
  return <Music enabled={musicEnabled} />;
}

function OnboardingWrapper({ children }: { children: React.ReactNode }) {
  const { onboardingCompleted, completeOnboarding } =
    require('@/components/Quizprovider').useQuiz();
  const { Onboarding } = require('@/components/Onboarding');

  if (!onboardingCompleted) {
    return <Onboarding onComplete={completeOnboarding} />;
  }

  return <>{children}</>;
}

function RootLayoutNav() {
  const CustomDarkTheme: Theme = {
    ...DarkTheme,
    colors: {
      ...DarkTheme.colors,
      background: 'transparent',
    },
  };

  const {
    LearningTodosProvider,
  } = require('@/components/LearningTodosProvider');

  return (
    <ThemeProvider value={CustomDarkTheme}>
      <QuizProvider>
        <GlossaryProvider>
          <LearningTodosProvider>
            <GamificationProvider>
              <OnboardingWrapper>
                <MusicFromContext />
                <AchievementModal />
                <Stack>
                  <Stack.Screen
                    name="(tabs)"
                    options={{ headerShown: false }}
                  />
                  {/* Without this the router registers the group with a default
                      header whose title is the raw route name, so the lobby
                      showed a bare "multiplayer" above its own title. The
                      group's own layout hides the headers of its children, and
                      the lobby draws its own back arrow. */}
                  <Stack.Screen
                    name="multiplayer"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="modal"
                    // The route registered a default header titled "modal", so
                    // a raw route name sat above the screen's own translated
                    // title. The screen draws that title itself.
                    options={{ presentation: 'modal', headerShown: false }}
                  />
                </Stack>
              </OnboardingWrapper>
              <OfflineIndicator />
            </GamificationProvider>
          </LearningTodosProvider>
        </GlossaryProvider>
      </QuizProvider>
    </ThemeProvider>
  );
}
