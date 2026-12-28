import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useOfflineDetection } from '../hooks/useOfflineDetection';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, wasOffline, resetWasOffline } = useOfflineDetection();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [slideAnim] = useState(new Animated.Value(-100));
  const [showBackOnline, setShowBackOnline] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (!isOnline) {
      // Show offline indicator
      setShowBackOnline(false);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: false,
        tension: 50,
        friction: 7,
      }).start();
    } else if (wasOffline) {
      // Show "back online" message briefly
      setShowBackOnline(true);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: false,
        tension: 50,
        friction: 7,
      }).start();

      // Hide after 3 seconds
      timeoutRef.current = setTimeout(() => {
        Animated.timing(slideAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: false,
        }).start(() => {
          setShowBackOnline(false);
          resetWasOffline();
        });
      }, 3000);
    } else {
      // Hide indicator
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [isOnline, wasOffline, slideAnim, resetWasOffline]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  if (Platform.OS !== 'web') {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 12,
          transform: [{ translateY: slideAnim }],
          backgroundColor: showBackOnline ? '#2e7d32' : '#b45309',
        },
      ]}
    >
      <Text style={styles.text}>
        {showBackOnline
          ? '✓ ' + t('offline_banner_back_online')
          : t('offline_banner_offline')}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  text: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
