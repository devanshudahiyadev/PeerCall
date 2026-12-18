import Clipboard from '@react-native-clipboard/clipboard';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { Icon } from './Icon';

interface InfoRowProps {
  label: string;
  value: string;
  /** Large room-id style value. */
  large?: boolean;
  /** Show a copy button. */
  copyable?: boolean;
}

export function InfoRow({ label, value, large, copyable }: InfoRowProps) {
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const copy = () => {
    Clipboard.setString(value);
    setCopied(true);
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[large ? styles.large : styles.value]} selectable>
          {value}
        </Text>
      </View>
      {copyable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copied ? `${label} copied` : `Copy ${label}`}
          onPress={copy}
          style={styles.copy}
        >
          <Icon name={copied ? 'check' : 'copy'} color={colors.ink} size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  text: { gap: spacing[1] },
  label: { ...typography.caption, color: colors.inkMuted },
  value: { ...typography.address, color: colors.ink },
  large: { ...typography.roomId, color: colors.ink, letterSpacing: 2 },
  copy: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
