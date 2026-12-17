'use client'

import { useState, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { EXAM_COURSE, isExamApplyClosed } from '@/types'

// 入試直前対策講座（中3・全7回セット）の保護者用申込フォーム。

const ORANGE = '#FF7F00'
const PRICE_LABEL = `${EXAM_COURSE.price.toLocaleString()}円（税込）`
const COUNT = EXAM_COURSE.dates.length

function fmtMonthDay(ds: string) {
  const [, m, d] = ds.split('-').map(Number)
  const dow = '日月火水木金土'[new Date(ds + 'T00:00:00').getDay()]
  return `${m}月${d}日（${dow}）`
}

// 締切後の案内
const CLOSED_TITLE = 'このフォームでの受付は終了しました。'
const CLOSED_GUIDE = 'お申込みをご希望の方は、塾のアプリやお電話などでお申込みをお願いします。'

const noSubscribe = () => () => {}

function Header({ title }: { title: string }) {
  return (
    <header className="py-4 px-4 shadow-md sticky top-0 z-20" style={{ backgroundColor: ORANGE }}>
      <p className="text-white/80 text-xs">糸島学習塾</p>
      <p className="text-white font-bold text-base">{title}</p>
    </header>
  )
}

// 日程・料金（入力画面と確認画面で共通）
function Schedule() {
  return (
    <section className="bg-white rounded-2xl shadow-sm px-4 py-4">
      <h2 className="text-sm font-bold text-gray-800 mb-2">日程（全{COUNT}回）</h2>
      <ol className="text-sm text-gray-800 divide-y divide-gray-100">
        {EXAM_COURSE.dates.map((d, i) => (
          <li key={d} className="flex gap-4 py-2 tabular-nums">
            <span className="w-14 text-gray-500">第{i + 1}回</span>
            <span className="font-bold">{fmtMonthDay(d)}</span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-gray-800 mt-2">
        時間は毎回 <span className="font-bold tabular-nums">{EXAM_COURSE.start}〜{EXAM_COURSE.end}</span>（終了予定）です。
      </p>
      <p className="text-xs text-gray-500 mt-1">※{fmtMonthDay(EXAM_COURSE.closedDate)}は休校日のため、実施しません。</p>
      <p className="text-sm text-gray-800 mt-2">欠席された回の<span className="font-bold">お振替はできません</span>。</p>
      <p className="text-xs text-gray-500 mt-2">※日時や内容は、やむを得ず変更する場合があります。その際は事前にご連絡します。</p>
    </section>
  )
}

function Price() {
  return (
    <section className="bg-white rounded-2xl shadow-sm px-4 py-4">
      <h2 className="text-sm font-bold text-gray-800 mb-2">費用</h2>
      <p className="text-base font-bold" style={{ color: ORANGE }}>全{COUNT}回で {PRICE_LABEL}</p>
      <p className="text-sm text-gray-800 mt-1 leading-relaxed">
        テスト実施費用を含みます。2027年2月分の授業料に加算させていただきます。
      </p>
    </section>
  )
}

export default function ExamApplyPage() {
  const [studentName, setStudentName] = useState('')
  const [notes, setNotes] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // ページは事前生成されるため、締切の判定は必ず閲覧時にブラウザで行う
  const closed = useSyncExternalStore(noSubscribe, isExamApplyClosed, () => false)

  const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })

  const handleGoConfirm = () => {
    if (!studentName.trim()) {
      setError('お子さんのお名前を入力してください')
      return
    }
    setError(null)
    setConfirming(true)
    toTop()
  }

  const handleSubmit = async () => {
    setError(null)
    // 画面を開いたまま締切を過ぎた場合
    if (isExamApplyClosed()) {
      setError(`${CLOSED_TITLE}${CLOSED_GUIDE}`)
      return
    }
    setSubmitting(true)
    const { error: insertErr } = await supabase
      .from('juku_exam_apply')
      .insert({ student_name: studentName.trim(), notes: notes.trim() || null })
    setSubmitting(false)
    if (insertErr) {
      setError('送信に失敗しました。もう一度お試しください。')
      return
    }
    setDone(true)
    toTop()
  }

  const errorBox = error && (
    <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{error}</div>
  )

  // ===== 送信完了 =====
  if (done) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="入試直前対策講座 お申込みフォーム" />
        <main className="max-w-lg mx-auto px-4 py-8 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
            <h2 className="text-lg font-bold text-gray-800">お申込みを受け付けました</h2>
            <p className="text-sm text-gray-800 mt-3 leading-relaxed">
              {studentName.trim()} さん<br />
              第1回は{fmtMonthDay(EXAM_COURSE.dates[0])} {EXAM_COURSE.start}開始です。
            </p>
          </div>
          <Schedule />
        </main>
      </div>
    )
  }

  // ===== 受付終了 =====
  if (closed && !confirming) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="入試直前対策講座 お申込みフォーム" />
        <main className="max-w-lg mx-auto px-4 py-8 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center text-gray-800">
            <p className="text-base font-bold">{CLOSED_TITLE}</p>
            <p className="text-sm mt-3 leading-relaxed">{CLOSED_GUIDE}</p>
          </div>
          <Schedule />
          <Price />
        </main>
      </div>
    )
  }

  // ===== 確認画面 =====
  if (confirming) {
    return (
      <div className="min-h-screen bg-gray-50 pb-28">
        <Header title="入力内容のご確認" />
        <main className="max-w-lg mx-auto px-4 py-5 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm px-4 py-3 text-sm text-gray-700 leading-relaxed">
            まだ送信されていません。よろしければ画面下の「この内容で申し込む」を押してください。
          </div>
          <section className="bg-white rounded-2xl shadow-sm divide-y divide-gray-100">
            <div className="px-4 py-3">
              <div className="text-xs text-gray-500 mb-1">お子さんのお名前</div>
              <div className="text-base font-bold text-gray-800 break-words">{studentName.trim()}</div>
            </div>
            <div className="px-4 py-3">
              <div className="text-xs text-gray-500 mb-1">連絡事項</div>
              <div className="text-sm text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
                {notes.trim() || '（記入なし）'}
              </div>
            </div>
          </section>
          <Price />
          <Schedule />
          {errorBox}
        </main>
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 z-30">
          <div className="max-w-lg mx-auto flex gap-2">
            <button
              type="button"
              onClick={() => { setConfirming(false); setError(null) }}
              disabled={submitting}
              className="w-1/3 py-3.5 rounded-xl font-bold text-base border-2 border-gray-200 text-gray-600 bg-white disabled:opacity-60"
            >
              修正する
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 py-3.5 rounded-xl text-white font-bold text-base shadow-md disabled:opacity-60"
              style={{ backgroundColor: ORANGE }}
            >
              {submitting ? '送信中…' : 'この内容で申し込む'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ===== 入力画面 =====
  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <Header title="入試直前対策講座 お申込みフォーム" />
      <main className="max-w-lg mx-auto px-4 py-5 space-y-4">
        <section className="rounded-2xl shadow-sm px-4 py-4 border-2" style={{ backgroundColor: '#FFF7ED', borderColor: ORANGE }}>
          <h2 className="text-base font-bold" style={{ color: '#9A3412' }}>中学3年生の塾生対象・申込制</h2>
          <p className="text-sm text-gray-800 mt-1.5">
            申込締切：<span className="font-bold">{fmtMonthDay(EXAM_COURSE.deadline)}</span>
          </p>
        </section>

        <section className="bg-white rounded-2xl shadow-sm px-4 py-4">
          <h2 className="text-sm font-bold text-gray-800 mb-2">講座の内容</h2>
          <div className="text-sm text-gray-800 leading-relaxed space-y-2">
            <p>
              {EXAM_COURSE.subjects.join('・')}の5教科を、<span className="font-bold">本番と同じ順番で通して解く</span>模擬テストです。
            </p>
            <p>試験時間は本番より5分短く設定し、時間配分の要領をつかみます。</p>
            <p>テストのあとに自己採点を行い、翌週までの勉強の優先順位を決めます。</p>
          </div>
        </section>

        <Schedule />
        <Price />

        <section className="bg-white rounded-2xl shadow-sm px-4 py-4">
          <label htmlFor="student-name" className="block text-sm font-bold text-gray-800 mb-2">
            お子さんのお名前
            <span className="ml-2 text-xs font-normal" style={{ color: ORANGE }}>必須</span>
          </label>
          <input
            id="student-name"
            type="text"
            value={studentName}
            onChange={e => setStudentName(e.target.value)}
            placeholder="例：糸島 太郎"
            className="w-full px-3 py-3 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-orange-400"
          />
        </section>

        <section className="bg-white rounded-2xl shadow-sm px-4 py-4">
          <label htmlFor="notes" className="block text-sm font-bold text-gray-800 mb-2">
            連絡事項
            <span className="ml-2 text-xs font-normal text-gray-500">任意</span>
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="例：2月6日は私立入試のため欠席します。"
            rows={3}
            className="w-full px-3 py-3 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-orange-400 resize-y"
          />
        </section>

        {errorBox}
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-3 z-30">
        <div className="max-w-lg mx-auto">
          <button
            type="button"
            onClick={handleGoConfirm}
            className="w-full py-3.5 rounded-xl text-white font-bold text-base shadow-md"
            style={{ backgroundColor: ORANGE }}
          >
            入力内容を確認する
          </button>
        </div>
      </div>
    </div>
  )
}
