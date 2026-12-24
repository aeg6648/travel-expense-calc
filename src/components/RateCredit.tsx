/** The free exchange rates may be used on condition that every page using them carries this link, in these words. */
export default function RateCredit({ className = 'underline hover:text-slate-200' }: { className?: string }) {
  return <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener" className={className}>Rates By Exchange Rate API</a>;
}
