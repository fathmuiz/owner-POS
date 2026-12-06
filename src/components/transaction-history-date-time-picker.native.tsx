import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@expo/ui/community/datetime-picker';

const BRAND_RED = '#DA291C';

type TransactionHistoryDateTimePickerProps = {
  mode: 'date' | 'time';
  value: Date;
  onConfirm: (value: Date) => void;
  onCancel: () => void;
};

export default function TransactionHistoryDateTimePicker({
  mode,
  value,
  onConfirm,
  onCancel,
}: TransactionHistoryDateTimePickerProps) {
  const [draftValue, setDraftValue] = useState(value);

  if (process.env.EXPO_OS === 'ios') {
    return (
      <Modal animationType="fade" onRequestClose={onCancel} transparent visible>
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Tutup pemilih tanggal atau waktu"
            accessibilityRole="button"
            onPress={onCancel}
            style={styles.backdrop}
          />
          <View style={styles.pickerCard}>
            <View style={styles.pickerHeader}>
              <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={8}>
                <Text style={styles.cancelLabel}>Batal</Text>
              </Pressable>
              <Text style={styles.pickerTitle}>{mode === 'date' ? 'Pilih tanggal' : 'Pilih waktu'}</Text>
              <Pressable accessibilityRole="button" onPress={() => onConfirm(draftValue)} hitSlop={8}>
                <Text style={styles.doneLabel}>Pilih</Text>
              </Pressable>
            </View>
            <DateTimePicker
              accentColor={BRAND_RED}
              display="spinner"
              is24Hour
              mode={mode}
              onValueChange={(_event, selectedValue) => setDraftValue(selectedValue)}
              value={draftValue}
            />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <DateTimePicker
      is24Hour
      mode={mode}

      onDismiss={onCancel}
      onValueChange={(_event, selectedValue) => onConfirm(selectedValue)}
      positiveButton={{ label: 'Pilih' }}
      presentation="dialog"
      value={value}
    />
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  pickerCard: {
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  pickerHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  pickerTitle: {
    color: '#252525',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelLabel: {
    color: '#666666',
    fontSize: 14,
  },
  doneLabel: {
    color: BRAND_RED,
    fontSize: 14,
    fontWeight: '700',
  },
});
