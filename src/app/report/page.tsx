'use client'

// 指導メモ（臨時）：指導報告書のシステムが使えない間、講師がその日の授業の様子を
// テキストで書き残すためのページ。管理者は管理画面の「指導メモ」タブで閲覧する。

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import type { LoggedInTeacher } from '@/types'

const ORANGE = '#FF7F00'

type Report = {
  id: string
  teacher_id: string
  date: string
  student_name: string
  content: string
  created_at: string
  updated_at: string
}

function today() {
  const n = new Date()
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
}

function formatDate(d: string) {
  const date = new Date(d + 'T00:00:00')
  return `${date.getMonth() + 1}月${date.getDate()}日（${'日月火水木金土'[date.getDay()]}）`
}

export default function ReportPage() {
  const router = useRouter()
  const [teacher, setTeacher] = useState<LoggedInTeacher | null>(null)
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)

  // 入力フォーム（editingId があれば編集中）
  const [editingId, setEditingId] = useState<string | null>(null)
  const [date, setDate] = useState(today)
  const [studentName, setStudentName] = useState('')
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem('juku_teacher')
    if (!saved) { router.replace('/'); return }
    setTeacher(JSON.parse(saved))
  }, [router])

  const load = useCallback(async (teacherId: string) => {
    const { data } = await supabase
      .from('juku_lesson_reports')
      .select('*')
      .eq('teacher_id', teacherId)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(50)
    setReports(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    if (teacher) load(teacher.id)
  }, [teacher, load])

  const resetForm = () => {
    setEditingId(null)
    setDate(today())
    setStudentName('')
    setContent('')
  }

  const handleSubmit = async () => {
    if (!teacher) return
    if (!studentName.trim() || !content.trim()) {
      setMessage({ type: 'error', text: '生徒名と内容を入力してください' })
      return
    }
    setSaving(true)
    setMessage(null)
    const row = { date, student_name: studentName.trim(), content: content.trim() }
    const { error } = editingId
      ? await supabase
          .from('juku_lesson_reports')
          .update({ ...row, updated_at: new Date().toISOString() })
          .eq('id', editingId)
          .eq('teacher_id', teacher.id)
      : await supabase
          .from('juku_lesson_reports')
          .insert({ ...row, teacher_id: teacher.id })
    setSaving(false)
    if (error) {
      setMessage({ type: 'error', text: '保存できませんでした。もう一度お試しください' })
      return
    }
    setMessage({ type: 'ok', text: editingId ? '更新しました' : '保存しました' })
    resetForm()
    load(teacher.id)
  }

  const startEdit = (r: Report) => {
    setEditingId(r.id)
    setDate(r.date)
    setStudentName(r.student_name)
    setContent(r.content)
    setMessage(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (r: Report) => {
    if (!teacher) return
    if (!window.confirm(`${formatDate(r.date)} ${r.student_name} さんのメモを削除しますか？`)) return
    const { error } = await supabase
      .from('juku_lesson_reports')
      .delete()
      .eq('id', r.id)
      .eq('teacher_id', teacher.id)
    if (error) {
      setMessage({ type: 'error', text: '削除できませんでした' })
      return
    }
    if (editingId === r.id) resetForm()
    load(teacher.id)
  }

  if (!teacher) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <header
        className="py-4 px-4 flex items-center justify-between shadow-md sticky top-0 z-20"
        style={{ backgroundColor: ORANGE }}
      >
        <div>
          <p className="text-white/70 text-xs">糸島学習塾</p>
          <p className="text-white font-bold text-base">{teacher.name} 先生</p>
        </div>
        <Link href="/attendance" className="text-white/90 text-sm underline underline-offset-2">
          勤怠入力に戻る
        </Link>
      </header>

      <main className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-gray-800">指導メモ</h2>
          <p className="text-sm text-gray-500 mt-1">
            指導報告書のシステムが復旧するまでの間、授業の様子をこちらに書いてください。
          </p>
        </div>

        {/* 入力フォーム */}
        <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
          {editingId && (
            <p className="text-sm font-bold" style={{ color: ORANGE }}>編集中</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-gray-500">日付</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#FF7F00]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-gray-500">生徒名</span>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="例：糸島 太郎"
                className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#FF7F00]"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-gray-500">授業の様子</span>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder="扱った単元・理解度・宿題・次回の予定など"
              className="mt-1 w-full border border-gray-300 rounded-xl px-3 py-2 text-sm leading-relaxed focus:outline-none focus:border-[#FF7F00]"
            />
          </label>

          {message && (
            <p className={`text-sm ${message.type === 'ok' ? 'text-green-600' : 'text-red-600'}`}>
              {message.text}
            </p>
          )}

          <div className="flex gap-2">
            {editingId && (
              <button
                onClick={() => { resetForm(); setMessage(null) }}
                className="flex-1 py-3 rounded-xl border border-gray-300 text-gray-600 font-bold"
              >
                キャンセル
              </button>
            )}
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex-1 py-3 rounded-xl text-white font-bold disabled:opacity-50"
              style={{ backgroundColor: ORANGE }}
            >
              {saving ? '保存中...' : editingId ? '更新する' : '保存する'}
            </button>
          </div>
        </div>

        {/* 自分が書いたメモ（新しい順・最大50件） */}
        <p className="text-sm font-bold text-gray-500 px-1 pt-2">これまでのメモ</p>
        {loading ? (
          <p className="text-center text-gray-400 py-8">読み込み中...</p>
        ) : reports.length === 0 ? (
          <p className="text-center text-gray-400 py-8">まだメモはありません</p>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r.id} className="bg-white rounded-2xl shadow-sm p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-gray-800">
                    {formatDate(r.date)}　{r.student_name}
                  </p>
                  <div className="flex gap-3 text-sm shrink-0">
                    <button onClick={() => startEdit(r)} className="text-gray-500 underline">編集</button>
                    <button onClick={() => handleDelete(r)} className="text-red-500 underline">削除</button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{r.content}</p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
