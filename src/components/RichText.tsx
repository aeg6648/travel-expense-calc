import Link from 'next/link';

const LINK = /(\[[^\]]+\]\(\/[^)]*\))/;

/** Text from our own data files, with links written as [label](/path). */
export default function RichText({ text }: { text: string }) {
  return text.split(LINK).map((part, i) => {
    const m = /^\[([^\]]+)\]\((\/[^)]*)\)$/.exec(part);
    return m ? <Link key={i} href={m[2]} className="text-indigo-300 underline hover:text-indigo-200">{m[1]}</Link> : part;
  });
}

/** The same text for JSON-LD, without the links. */
export const plainText = (text: string) => text.replace(/\[([^\]]+)\]\(\/[^)]*\)/g, '$1');
