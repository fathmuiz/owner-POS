import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWindowDimensions } from 'react-native';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import type { DateFilterPreset, DateFilterSelection } from '@/data/date-filter-periods';

export type DateTimeFilterSheetField = 'startDate' | 'endDate' | 'startTime' | 'endTime';

export type DateTimeFilterSheetValues = {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

export type DateTimeFilterSheetOption = {
  key: DateFilterPreset;
  label: string;
};

type DateTimeFilterSheetProps = {
  visible: boolean;
  options: DateTimeFilterSheetOption[];
  selectedPeriod: DateFilterSelection;
  values: DateTimeFilterSheetValues;
  validationError: string | null;
  onSelectPeriod: (period: DateFilterSelection) => void;
  onChangeField: (field: DateTimeFilterSheetField, value: string) => void;
  onOpenPicker: (field: DateTimeFilterSheetField) => void;
  onApply: () => void;
  onReset: () => void;
  onClose: () => void;
};

const BRAND_YELLOW = '#DEA70E';

function getLocalDate(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

function formatDate(value: string) {
  const date = getLocalDate(value);
  return date
    ? new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(date)
    : value || 'Pilih tanggal';
}

function formatTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value || 'Pilih waktu';

  return new Date(2000, 0, 1, Number(match[1]), Number(match[2]))
    .toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    .replace(':', '.');
}

function SelectionIndicator({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected ? <View style={styles.radioInner} /> : null}
    </View>
  );
}

function FilterField({
  field,
  label,
  value,
  isWeb,
  onChange,
  onOpen,
  onWebFocus,
  onClear,
}: {
  field: DateTimeFilterSheetField;
  label: string;
  value: string;
  isWeb: boolean;
  onChange: (value: string) => void;
  onOpen: () => void;
  onWebFocus: () => void;
  onClear?: () => void;
}) {
  const mode = field.endsWith('Date') ? 'date' : 'time';
  const displayValue = mode === 'date' ? formatDate(value) : formatTime(value);

  return (
    <View style={styles.dateField}>
      <Text style={styles.dateFieldLabel}>{label}</Text>
      {isWeb ? (
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="none"
          keyboardType={mode === 'time' ? 'numbers-and-punctuation' : 'default'}
          maxLength={mode === 'date' ? 10 : 5}
          onChangeText={onChange}
          onFocus={onWebFocus}
          placeholder={mode === 'date' ? 'YYYY-MM-DD' : 'HH:mm'}
          placeholderTextColor="#777777"
          style={styles.dateFieldInput}
          value={value}
        />
      ) : (
        <View style={styles.dateFieldControl}>
          <Pressable
            accessibilityLabel={`${label}, ${displayValue}`}
            accessibilityRole="button"
            onPress={onOpen}
            style={({ pressed }) => [styles.dateFieldButton, pressed && styles.pressed]}
          >
            <Text numberOfLines={1} style={styles.dateFieldValue}>{displayValue}</Text>
            <SymbolView
              name={{ ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' }}
              size={13}
              tintColor="#111111"
            />
          </Pressable>
          {value && onClear ? (
            <Pressable
              accessibilityLabel={`Hapus ${label.toLocaleLowerCase('id-ID')}`}
              accessibilityRole="button"
              hitSlop={6}
              onPress={onClear}
              style={styles.clearFieldButton}
            >
              <Text style={styles.clearFieldLabel}>×</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

export default function DateTimeFilterSheet({
  visible,
  options,
  selectedPeriod,
  values,
  validationError,
  onSelectPeriod,
  onChangeField,
  onOpenPicker,
  onApply,
  onReset,
  onClose,
}: DateTimeFilterSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const isWeb = process.env.EXPO_OS === 'web';
  const showTimeFields = selectedPeriod === 'custom' || Boolean(values.startTime || values.endTime);

  const selectCustom = () => onSelectPeriod('custom');
  const openField = (field: DateTimeFilterSheetField) => {
    selectCustom();
    onOpenPicker(field);
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityLabel="Tutup filter tanggal dan waktu"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.backdrop, { top: insets.top }]}
        />
        <View
          style={[
            styles.sheet,
            { maxHeight: Math.min(height * 0.86, 700), paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityLabel="Reset filter tanggal dan waktu"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onReset}
            >
              <Text style={styles.resetLabel}>Reset</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Tutup filter tanggal dan waktu"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <Text style={styles.closeLabel}>×</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scrollContent}
          >
            {options.map((option) => {
              const selected = selectedPeriod === option.key;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  key={option.key}
                  onPress={() => onSelectPeriod(option.key)}
                  style={({ pressed }) => [styles.periodRow, pressed && styles.pressed]}
                >
                  <Text style={styles.periodLabel}>{option.label}</Text>
                  <SelectionIndicator selected={selected} />
                </Pressable>
              );
            })}

            <View style={styles.periodDivider} />
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: selectedPeriod === 'custom' }}
              onPress={selectCustom}
              style={({ pressed }) => [styles.periodRow, styles.customPeriodRow, pressed && styles.pressed]}
            >
              <Text style={styles.periodLabel}>Pilih Tanggal</Text>
              <SelectionIndicator selected={selectedPeriod === 'custom'} />
            </Pressable>

            <View style={styles.dateFields}>
              <FilterField
                field="startDate"
                isWeb={isWeb}
                label="Mulai Tanggal"
                onChange={(value) => {
                  selectCustom();
                  onChangeField('startDate', value);
                }}
                onOpen={() => openField('startDate')}
                onWebFocus={selectCustom}
                value={values.startDate}
              />
              <FilterField
                field="endDate"
                isWeb={isWeb}
                label="Hingga"
                onChange={(value) => {
                  selectCustom();
                  onChangeField('endDate', value);
                }}
                onOpen={() => openField('endDate')}
                onWebFocus={selectCustom}
                value={values.endDate}
              />
            </View>

            {showTimeFields ? (
              <>
                <Text style={styles.timeSectionLabel}>Waktu (Opsional)</Text>
                <View style={styles.dateFields}>
                  <FilterField
                    field="startTime"
                    isWeb={isWeb}
                    label="Mulai Waktu"
                    onChange={(value) => {
                      selectCustom();
                      onChangeField('startTime', value);
                    }}
                    onOpen={() => openField('startTime')}
                    onWebFocus={selectCustom}
                    onClear={() => onChangeField('startTime', '')}
                    value={values.startTime}
                  />
                  <FilterField
                    field="endTime"
                    isWeb={isWeb}
                    label="Hingga"
                    onChange={(value) => {
                      selectCustom();
                      onChangeField('endTime', value);
                    }}
                    onOpen={() => openField('endTime')}
                    onWebFocus={selectCustom}
                    onClear={() => onChangeField('endTime', '')}
                    value={values.endTime}
                  />
                </View>
              </>
            ) : null}

            {validationError ? (
              <Text accessibilityRole="alert" selectable style={styles.validationError}>
                {validationError}
              </Text>
            ) : null}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            onPress={onApply}
            style={({ pressed }) => [styles.applyButton, pressed && styles.pressed]}
          >
            <Text style={styles.applyButtonLabel}>Filter</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  sheet: {
    width: '100%',
    flexShrink: 1,
    paddingTop: 18,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: '#979797',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 -3px 40px rgba(0, 0, 0, 0.03)',
  },
  header: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  resetLabel: {
    color: '#000000',
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 27,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
  },
  closeLabel: {
    color: '#000000',
    fontSize: 30,
    fontWeight: '300',
    lineHeight: 31,
  },
  scrollContent: {
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 4,
    paddingBottom: 16,
  },
  periodRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodLabel: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 22,
  },
  radioOuter: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#000000',
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
  },
  radioOuterSelected: {
    borderWidth: 2,
    borderColor: BRAND_YELLOW,
  },
  radioInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: BRAND_YELLOW,
  },
  periodDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 1,
    backgroundColor: BRAND_YELLOW,
  },
  customPeriodRow: {
    marginTop: 2,
  },
  dateFields: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 20,
    marginTop: 7,
  },
  dateField: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  dateFieldLabel: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '400',
    opacity: 0.6,
  },
  dateFieldControl: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 5,
    backgroundColor: '#F2F2F2',
  },
  dateFieldButton: {
    height: 46,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  clearFieldButton: {
    width: 24,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFieldLabel: {
    color: '#777777',
    fontSize: 20,
    lineHeight: 22,
  },
  dateFieldValue: {
    flexShrink: 1,
    color: '#000000',
    fontSize: 12,
    textAlign: 'center',
  },
  dateFieldInput: {
    height: 46,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    borderRadius: 5,
    backgroundColor: '#F2F2F2',
    color: '#000000',
    fontSize: 12,
    textAlign: 'center',
  },
  timeSectionLabel: {
    marginTop: 13,
    color: '#000000',
    fontSize: 12,
    fontWeight: '400',
    opacity: 0.6,
  },
  validationError: {
    marginTop: 12,
    color: '#B3261E',
    fontSize: 12,
    lineHeight: 17,
  },
  applyButton: {
    height: 57,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 24,
    borderRadius: 5,
    backgroundColor: BRAND_YELLOW,
  },
  applyButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.75,
  },
});
