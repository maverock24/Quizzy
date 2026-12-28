import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useServiceWorkerUpdate } from '../hooks/useServiceWorkerUpdate';

export const UpdateBanner: React.FC = () => {
  const { updateReady, applyUpdate } = useServiceWorkerUpdate();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  if (Platform.OS !== 'web' || !updateReady) {
    return null;
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.message}>{t('offline_update_available')}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={applyUpdate}
        style={styles.button}
      >
        <Text style={styles.buttonText}>{t('offline_update_reload')}</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingBottom: 12,
    zIndex: 9998,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1d2836',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  message: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  buttonText: {
    color: '#1d2836',
    fontSize: 14,
    fontWeight: '700',
  },
});
