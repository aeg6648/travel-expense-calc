import { permanentRedirect } from 'next/navigation';

// The list of cost pages in this language is part of the calculator page.
export default function Page() {
  permanentRedirect('/zh/korea');
}
