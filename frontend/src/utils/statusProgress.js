const STATUSES = [
  'Booked',
  'Loaded',
  'In Transit',
  'Arrived at Port',
  'Customs Clearance',
  'Delivered',
];

export function statusProgress(status) {
  if (typeof status !== 'string') {
    return 0;
  }
  const index = STATUSES.indexOf(status);
  if (index === -1) {
    return 0;
  }
  return Math.round(((index + 1) / 6) * 100);
}

export default statusProgress;
