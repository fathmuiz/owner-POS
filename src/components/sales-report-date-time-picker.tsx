import type { ReactElement } from 'react';

type SalesReportDateTimePickerProps = {
  mode: 'date' | 'time';
  value: Date;
  onConfirm: (value: Date) => void;
  onCancel: () => void;
};

export default function SalesReportDateTimePicker(
  _props: SalesReportDateTimePickerProps,
): ReactElement | null {
  return null;
}
