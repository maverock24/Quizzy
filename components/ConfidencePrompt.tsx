import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { SRSConfidence } from './types';

/**
 * How sure the user was of the miss they just made.
 *
 * Stateless and timerless on purpose: the pick is the whole interaction, and
 * what it does next (write the rating, decide the panel, advance or not) is the
 * screen's rule and not this component's. The keys are held in data so the
 * locale parity scan sees them, and each button carries its confidence in the
 * testID rather than its label, so a translation cannot move a spec's target.
 */
const CONFIDENCE_OPTIONS: { confidence: SRSConfidence; key: string }[] = [
  { confidence: 1, key: 'confidence_guessed' },
  { confidence: 2, key: 'confidence_unsure' },
  { confidence: 3, key: 'confidence_sure' },
];

type ConfidencePromptProps = {
  onPick: (confidence: SRSConfidence) => void;
};

export const ConfidencePrompt: React.FC<ConfidencePromptProps> = ({
  onPick,
}) => {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.question}>{t('confidence_question')}</Text>
      <View style={styles.buttons}>
        {CONFIDENCE_OPTIONS.map((option) => (
          <TouchableOpacity
            key={option.confidence}
            testID={`confidence-${option.confidence}`}
            style={styles.button}
            onPress={() => onPick(option.confidence)}
          >
            <Text style={styles.buttonText}>{t(option.key)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingBottom: 90,
  },
  question: {
    color: 'rgb(200, 200, 200)',
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
    textAlign: 'center',
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    backgroundColor: 'rgb(86, 92, 99)',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
});
