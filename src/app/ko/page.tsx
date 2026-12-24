import { permanentRedirect } from 'next/navigation';

// The Korean site has no language prefix.
export default function Page(): never {
  permanentRedirect('/');
}