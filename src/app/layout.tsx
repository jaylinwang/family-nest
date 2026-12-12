import type { Metadata, Viewport } from 'next';
import './globals.css';

const isDemo = process.env.NEXT_PUBLIC_DEMO_MODE === '1';

export const metadata: Metadata = {
  title: isDemo ? 'Family Nest 在线演示 · 过渡期钱袋子' : 'Family Nest · 过渡期钱袋子',
  description: '面向离职转型、自由职业与创业过渡期的开源家庭/个人财务安全感账本',
  manifest: '/manifest.json',
  robots: isDemo
    ? { index: true, follow: true }
    : { index: false, follow: false, nocache: true },
  openGraph: isDemo
    ? {
        title: 'Family Nest · 过渡期钱袋子（在线演示）',
        description: '不动应急备用金，家里的钱稳稳够花多久？开源可自托管的离职过渡期账本。',
        type: 'website',
      }
    : undefined,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '钱袋子',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2563eb',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
