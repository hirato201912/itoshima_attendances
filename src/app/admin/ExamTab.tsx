'use client'

// 入試直前講座タブ：保護者が /exam/apply から送った申込の一覧。

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { EXAM_COURSE, type ExamApply } from '@/types'

const ORANGE = '#FF7F00'

// 重複の判定用（空白の有無の違いは同じ名前とみなす）
const nameKey = (name: string) => name.replace(/\s/g, '')

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('ja-JP', {
    month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
  })
}

export default function ExamTab() {
  const [rows, setRows] = useState<ExamApply[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('juku_exam_apply')
      .select('id, student_name, notes, created_at')
      .order('created_at')
      .then(({ data, error }) => {
        setRows(data ?? [])
        setFailed(!!error)
        setLoading(false)
      })
  }, [])

  const counts = new Map<string, number>()
  for (const r of rows) counts.set(nameKey(r.student_name), (counts.get(nameKey(r.student_name)) ?? 0) + 1)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(rows.map(r => r.student_name).join('\n'))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDelete = async (r: ExamApply) => {
    if (!confirm(`「${r.student_name}」さんの申込を削除しますか？`)) return
    setDeletingId(r.id)
    const { error } = await supabase.from('juku_exam_apply').delete().eq('id', r.id)
    setDeletingId(null)
    if (error) {
      alert('削除に失敗しました')
      return
    }
    setRows(prev => prev.filter(x => x.id !== r.id))
  }

  if (loading) return <p className="text-center text-gray-400 py-16">読み込み中...</p>
  if (failed) return <p className="text-center text-red-600 py-16">申込を読み込めませんでした</p>

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-white rounded-2xl shadow px-6 py-4">
        <p className="font-bold text-gray-800">入試直前対策講座（中3・全{EXAM_COURSE.dates.length}回）</p>
        <p className="text-sm text-gray-600">申込 <span className="text-lg font-bold" style={{ color: ORANGE }}>{counts.size}</span> 人</p>
        <button
          onClick={handleCopy}
          disabled={rows.length === 0}
          className="ml-auto px-4 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-40"
          style={{ backgroundColor: ORANGE }}
        >
          {copied ? 'コピーしました' : '名前の一覧をコピー'}
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="text-center text-gray-400 py-16">申込はまだありません</p>
      ) : (
        <div className="bg-white rounded-2xl shadow overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left text-xs text-gray-500">
                <th className="px-6 py-3">お名前</th>
                <th className="px-4 py-3">連絡事項</th>
                <th className="px-4 py-3">申込日時</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(r => (
                <tr key={r.id} className="align-top">
                  <td className="px-6 py-3 font-bold text-gray-800 whitespace-nowrap">
                    {r.student_name}
                    {(counts.get(nameKey(r.student_name)) ?? 0) > 1 && (
                      <span className="ml-2 text-xs font-bold text-red-600">重複</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700 whitespace-pre-wrap">{r.notes}</td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap tabular-nums">{formatDateTime(r.created_at)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => handleDelete(r)}
                      disabled={deletingId === r.id}
                      className="text-xs text-gray-500 underline disabled:opacity-40"
                    >
                      削除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
