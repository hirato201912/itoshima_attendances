'use client'

// 指導メモタブ（臨時）：講師が /report で書いた授業の様子を月ごとに閲覧する。表示専用。

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

const ORANGE = '#FF7F00'

type Report = {
  id: string
  teacher_id: string
  date: string
  student_name: string
  content: string
  created_at: string
}

type Teacher = { id: string; name: string }

function currentMonth() {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`
}

function formatDate(d: string) {
  const date = new Date(d + 'T00:00:00')
  return `${date.getMonth() + 1}月${date.getDate()}日（${'日月火水木金土'[date.getDay()]}）`
}

export default function ReportsTab() {
  const [month, setMonth] = useState(currentMonth)
  const [teacherFilter, setTeacherFilter] = useState('')
  const [studentQuery, setStudentQuery] = useState('')
  const [reports, setReports] = useState<Report[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase
      .from('itoshima_teachers')
      .select('id, name')
      .order('code')
      .then(({ data }) => setTeachers(data ?? []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const [y, m] = month.split('-').map(Number)
    const from = `${month}-01`
    const to = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
    supabase
      .from('juku_lesson_reports')
      .select('*')
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setReports(data ?? [])
        setLoading(false)
      })
  }, [month])

  const nameOf = (id: string) => teachers.find((t) => t.id === id)?.name ?? '（不明）'

  const q = studentQuery.trim()
  const shown = reports.filter(
    (r) => (!teacherFilter || r.teacher_id === teacherFilter) && (!q || r.student_name.includes(q))
  )

  // 指導報告書のシステム復旧後に転記しやすいよう、表示中のメモをテキストでまとめてコピー
  const handleCopy = async () => {
    const text = shown
      .map((r) => `■ ${formatDate(r.date)} ${r.student_name}（${nameOf(r.teacher_id)} 先生）\n${r.content}`)
      .join('\n\n')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 bg-white rounded-2xl shadow px-6 py-4">
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm"
        />
        <select
          value={teacherFilter}
          onChange={(e) => setTeacherFilter(e.target.value)}
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm"
        >
          <option value="">すべての講師</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <input
          type="text"
          value={studentQuery}
          onChange={(e) => setStudentQuery(e.target.value)}
          placeholder="生徒名で絞り込み"
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm"
        />
        <span className="text-sm text-gray-500">{shown.length}件</span>
        <button
          onClick={handleCopy}
          disabled={shown.length === 0}
          className="ml-auto px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-40"
          style={{ backgroundColor: ORANGE }}
        >
          {copied ? 'コピーしました' : '表示中をテキストでコピー'}
        </button>
      </div>

      {loading ? (
        <p className="text-center text-gray-400 py-16">読み込み中...</p>
      ) : shown.length === 0 ? (
        <p className="text-center text-gray-400 py-16">この条件のメモはありません</p>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl shadow px-6 py-4">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <p className="font-bold text-gray-800">{formatDate(r.date)}</p>
                <p className="font-bold text-gray-800">{r.student_name}</p>
                <p className="text-sm text-gray-500">{nameOf(r.teacher_id)} 先生</p>
              </div>
              <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{r.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
