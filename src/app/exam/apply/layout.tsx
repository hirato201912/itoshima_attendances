import type { Metadata } from 'next'

const TITLE = '入試直前対策講座 お申込み｜糸島学習塾YES'
const DESCRIPTION = '中学3年生向け「入試直前対策講座」（全8回）のお申込みフォームです。'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    locale: 'ja_JP',
    siteName: '糸島学習塾YES',
  },
  twitter: {
    card: 'summary',
    title: TITLE,
    description: DESCRIPTION,
  },
}

export default function ExamApplyLayout({ children }: { children: React.ReactNode }) {
  return children
}
