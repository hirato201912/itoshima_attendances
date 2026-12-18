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
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // ページは事前生成されるため、締切の判定は必ず閲覧時にブラウザで行う
  const closed = useSyncExternalStore(noSubscribe, isExamApplyClosed, () => false)

  // 入力は名前だけのため確認画面は設けず、ボタンを押したら申込を送る
  const handleSubmit = async () => {
    if (submitting) return
    if (!studentName.trim()) {
      setError('お子さんのお名前を入力してください')
      return
    }
    // 画面を開いたまま締切を過ぎた場合
    if (isExamApplyClosed()) {
      setError(`${CLOSED_TITLE}${CLOSED_GUIDE}`)
      return
    }
    setError(null)
    setSubmitting(true)
    const { error: insertErr } = await supabase
      .from('juku_exam_apply')
      .insert({ student_name: studentName.trim() })
    setSubmitting(false)
    if (insertErr) {
      setError('送信に失敗しました。もう一度お試しください。')
      return
    }
    setDone(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ===== 申込完了 =====
  if (done) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="入試直前対策講座 お申込みフォーム" />
        <main className="max-w-lg mx-auto px-4 py-8 space-y-4">
          <div className="bg-white rounded-2xl shadow-sm p-6 text-center text-gray-800">
            <p className="text-base font-bold break-words">{studentName.trim()} さん</p>
            <h2 className="text-lg font-bold mt-1">お申込みを受け付けました</h2>
            <p className="text-sm mt-3 leading-relaxed">
              第1回は{fmtMonthDay(EXAM_COURSE.dates[0])} {EXAM_COURSE.start}開始です。
            </p>
            <p className="text-xs text-gray-500 mt-3">お名前に誤りがあれば、塾までご連絡ください。</p>
          </div>
          <Schedule />
        </main>
      </div>
    )
  }

  // ===== 受付終了 =====
  if (closed) {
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

  // ===== 申込画面 =====
  return (
    <div className="min-h-screen bg-gray-50 pb-10">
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

        <section className="bg-white rounded-2xl shadow-sm px-4 py-4 border-2" style={{ borderColor: ORANGE }}>
          <h2 className="text-base font-bold text-gray-800 mb-3">お申込み</h2>
          <label htmlFor="student-name" className="block text-sm font-bold text-gray-800 mb-2">
            お子さんのお名前
          </label>
          <input
            id="student-name"
            type="text"
            value={studentName}
            onChange={e => { setStudentName(e.target.value); setError(null) }}
            placeholder="例：糸島 太郎"
            className="w-full px-3 py-3 border-2 border-gray-200 rounded-xl text-base focus:outline-none focus:border-orange-400"
          />
          <p className="text-sm text-gray-800 mt-4 text-center">
            <span className="font-bold">全{COUNT}回・{PRICE_LABEL}</span>／2月分の授業料に加算
          </p>
          {error && (
            <div role="alert" className="mt-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{error}</div>
          )}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full mt-3 py-3.5 rounded-xl text-white font-bold text-base shadow-md disabled:opacity-60"
            style={{ backgroundColor: ORANGE }}
          >
            {submitting ? '送信中…' : `全${COUNT}回に申し込む`}
          </button>
        </section>
      </main>
    </div>
  )
}
