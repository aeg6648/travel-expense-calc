import type { NextConfig } from "next";

// Sent with every answer. Left out on purpose:
//   Strict-Transport-Security   Vercel already sends it.
//   script-src and the like     Google sign-in, AdSense, Analytics and Maps load
//                               scripts and frames from addresses that change.
const EVERYWHERE = [
  // Browsers must not guess that a JSON or text answer is a page or a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites only learn that a visitor came from here, not from which page
  // (a shared trip has its key in the address).
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No page of ours is meant to be shown inside another site. The second line
  // is for browsers that do not know the first.
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Nothing here uses these, so scripts of others on our pages cannot ask for them either.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: EVERYWHERE },
      // A stored copy of the worker would delay every change to it.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
