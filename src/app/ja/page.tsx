import { permanentRedirect } from 'next/navigation';

// /ja has no page of its own; people get here by shortening an address.
export default function Page(): never {
  permanentRedirect('/ja/korea');
}