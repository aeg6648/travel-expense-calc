import { permanentRedirect } from 'next/navigation';

// /zh has no page of its own; people get here by shortening an address.
export default function Page(): never {
  permanentRedirect('/zh/korea');
}