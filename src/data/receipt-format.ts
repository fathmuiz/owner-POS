export function formatRupiah(amount: number) {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

export function formatReceiptDate(value: string) {
  const date = new Date(value);
  const datePart = date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return `${datePart}, ${timePart}`;
}
