/** Calendar-day arithmetic on YYYY-MM-DD, the same in every time zone. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export const CATEGORY_COLORS: Record<string, string> = {
  flight: '#6366f1',
  accommodation: '#8b5cf6',
  food: '#f59e0b',
  localTransport: '#10b981',
  activities: '#ef4444',
  shopping: '#ec4899',
};

export const STYLE_COLORS: Record<string, string> = {
  budget: '#10b981',
  standard: '#6366f1',
  luxury: '#f59e0b',
};
