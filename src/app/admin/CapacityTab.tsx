'use client'

// 講習の状況タブ：季節講習の割り振り中に使う確認用の画面。
// DBへの書き込みは「割当に合わせてシフトを揃える」ボタン（親の onSyncShiftCounts）だけ。
// ・先生ごとの日程（誰がいつ何人担当しているか）
// ・割当と講師側の確定（confirmed_count）の食い違いチェック
// ・保護者向けの空き状況（ウィンドウで開き、テキストでコピーできる）

import { useState, useEffect, type ReactNode, type CSSProperties } from 'react'
import { SUMMER_SLOTS, isMainSlotOnDate, WINTER_SPECIAL_COURSE } from '@/types'

const ORANGE = '#FF7F00'
// 講師1人が1コマで受け持てる生徒数
const STUDENTS_PER_TEACHER = 2
// 先生ごとの日程のヒートマップ（メインの②③のみ）
const HEAT = {
  open: { backgroundColor: '#BBF7D0', color: '#166534' },
  one: { backgroundColor: '#FDBA74', color: '#7C2D12' },
  full: { backgroundColor: '#991B1B', color: '#FFFFFF' },
} satisfies Record<string, CSSProperties>

type Teacher = { id: string; name: string; code: number }
type AvailabilityRow = { teacher_id: string; date: string; slot: number; confirmed_count: number }
type ApplySlot = { apply_id: string; date: string; slot: number; is_confirmed: boolean; assigned_teacher_id: string | null }

type Props = {
  seasonToggle: ReactNode
  seasonName: string
  dates: string[]
  slots: ReadonlyArray<number>
  // 保護者が選べない日時（冬期の 12/24・25 の④⑤など）
  unavailableSlots: Readonly<Record<string, ReadonlyArray<number>>>
  teachers: Teacher[]
  availability: AvailabilityRow[]
  applySlots: ApplySlot[]
  studentNameByApplyId: Map<string, string>
  loading: boolean
  // 講師シフトの確定数をまとめて書き換える（成功件数を返す）
  onSyncShiftCounts: (fixes: ShiftFix[]) => Promise<number>
}

export type ShiftFix = { teacher_id: string; date: string; slot: number; next: number }

const fmtD = (ds: string) => {
  const [, m, d] = ds.split('-').map(Number)
  return `${m}/${d}`
}
const fmtDLong = (ds: string) => {
  const [, m, d] = ds.split('-').map(Number)
  return `${m}月${d}日`
}
const DOW = '日月火水木金土'
const dowOf = (ds: string) => new Date(ds + 'T00:00:00').getDay()
const dowColor = (dow: number) => (dow === 0 ? '#ef4444' : dow === 6 ? '#3b82f6' : '#374151')
const slotInfo = (n: number) => SUMMER_SLOTS.find(s => s.slot === n)

export default function CapacityTab({
  seasonToggle, seasonName, dates, slots, unavailableSlots, teachers, availability, applySlots, studentNameByApplyId, loading, onSyncShiftCounts,
}: Props) {
  const [parentViewOpen, setParentViewOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncResult, setSyncResult] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!parentViewOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setParentViewOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [parentViewOpen])

  const dateSet = new Set(dates)
  const slotSet = new Set(slots)
  const tk = (tid: string, date: string, slot: number) => `${tid}_${date}_${slot}`
  const ck = (date: string, slot: number) => `${date}_${slot}`

  // 講師のシフト（講師×日付×コマ → 講師側の確定数 0/1/2）
  const shift = new Map<string, number>()
  const teachersByCell = new Map<string, number>()
  for (const r of availability) {
    if (!dateSet.has(r.date) || !slotSet.has(r.slot)) continue
    shift.set(tk(r.teacher_id, r.date, r.slot), r.confirmed_count)
    teachersByCell.set(ck(r.date, r.slot), (teachersByCell.get(ck(r.date, r.slot)) ?? 0) + 1)
  }

  // 確定済みの生徒：担当あり（講師×日付×コマ）／日付×コマごとの人数
  const assigned = new Map<string, ApplySlot[]>()
  const studentsByCell = new Map<string, number>()
  for (const s of applySlots) {
    if (!s.is_confirmed || !dateSet.has(s.date) || !slotSet.has(s.slot)) continue
    studentsByCell.set(ck(s.date, s.slot), (studentsByCell.get(ck(s.date, s.slot)) ?? 0) + 1)
    if (s.assigned_teacher_id) {
      const k = tk(s.assigned_teacher_id, s.date, s.slot)
      assigned.set(k, [...(assigned.get(k) ?? []), s])
    }
  }

  // ===== 割当と講師の予定の照合 =====
  type Issue = { teacher: Teacher; date: string; slot: number; message: string }
  const issues: Issue[] = []
  const issueKeys = new Set<string>()
  // ボタンで直せるもの：シフトがあり、割当人数（上限2）と確定数が違うコマ
  // 中3特別講座のコマは担当を割当で管理していないため対象外（手動のまま）
  const isSpecialCell = (date: string, slot: number) =>
    date === WINTER_SPECIAL_COURSE.date && (WINTER_SPECIAL_COURSE.slots as ReadonlyArray<number>).includes(slot)
  const fixes: ShiftFix[] = []
  for (const t of teachers) {
    for (const d of dates) {
      for (const sl of slots) {
        const k = tk(t.id, d, sl)
        const n = assigned.get(k)?.length ?? 0
        const hasShift = shift.has(k)
        const cc = shift.get(k) ?? 0
        let message = ''
        if (n > 0 && !hasShift) message = `シフトを出していない時間に生徒${n}人が割り当てられています`
        else if (n > STUDENTS_PER_TEACHER) message = `生徒が${n}人割り当てられています（1コマ${STUDENTS_PER_TEACHER}人まで）`
        else if (n > 0 && cc === 0) message = `生徒${n}人が割り当てられていますが、講師シフトが「確定」になっていません（先生の画面に出ません）`
        else if (cc > 0 && n === 0) message = `講師シフトは${cc}人で確定していますが、割り当てられた生徒がいません`
        else if (cc > 0 && n !== cc) message = `講師シフトは${cc}人で確定、割り当てられた生徒は${n}人です`
        const target = Math.min(n, STUDENTS_PER_TEACHER)
        if (hasShift && cc !== target && !isSpecialCell(d, sl)) fixes.push({ teacher_id: t.id, date: d, slot: sl, next: target })
        if (message) {
          issues.push({ teacher: t, date: d, slot: sl, message })
          issueKeys.add(k)
        }
      }
    }
  }

  // 日程に出す先生：シフトか担当がある人
  const rows = teachers
    .map(t => {
      let workSlots = 0
      for (const d of dates) for (const sl of slots) if ((assigned.get(tk(t.id, d, sl))?.length ?? 0) > 0) workSlots++
      const hasAny = dates.some(d => slots.some(sl => shift.has(tk(t.id, d, sl))))
      return { teacher: t, workSlots, show: hasAny || workSlots > 0 }
    })
    .filter(r => r.show)

  // ===== 保護者向けの空き状況 =====
  const isOffered = (date: string, slot: number) => !(unavailableSlots[date] ?? []).includes(slot)
  const freeOf = (date: string, slot: number) =>
    (teachersByCell.get(ck(date, slot)) ?? 0) * STUDENTS_PER_TEACHER - (studentsByCell.get(ck(date, slot)) ?? 0)
  type Mark = 'open' | 'few' | 'full' | 'none'
  const markOf = (date: string, slot: number): Mark => {
    if (!isOffered(date, slot)) return 'none'
    const free = freeOf(date, slot)
    if (free <= 0) return 'full'
    if (free <= 2) return 'few'
    return 'open'
  }
  const MARK: Record<Mark, { sym: string; label: string; style: CSSProperties }> = {
    open: { sym: '○', label: '空きあり', style: { backgroundColor: '#FFF7ED', color: ORANGE } },
    few: { sym: '△', label: '残りわずか', style: { backgroundColor: '#FFFFFF', color: '#C2410C' } },
    full: { sym: '×', label: '満席', style: { backgroundColor: '#F3F4F6', color: '#9ca3af' } },
    none: { sym: '−', label: '受付なし', style: { backgroundColor: '#F9FAFB', color: '#d1d5db' } },
  }
  const now = new Date()
  const parentText = [
    `${seasonName} 空いているコマ（${now.getMonth() + 1}/${now.getDate()} 時点）`,
    '',
    ...dates.flatMap(d => {
      const open = slots.filter(sl => markOf(d, sl) === 'open' || markOf(d, sl) === 'few')
      if (open.length === 0) return []
      const times = open.map(sl => {
        const info = slotInfo(sl)
        return `${info?.start}〜${info?.end}${markOf(d, sl) === 'few' ? '（残りわずか）' : ''}`
      })
      return [`${fmtDLong(d)}（${DOW[dowOf(d)]}）${times.join('、')}`]
    }),
  ].join('\n')
  const copyParentText = async () => {
    try {
      await navigator.clipboard.writeText(parentText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      alert('コピーできませんでした。文章を選択してコピーしてください。')
    }
  }

  return (
    <>
      <div className="bg-white rounded-2xl shadow px-6 py-4">
        <div className="flex items-baseline gap-3 flex-wrap">
          {seasonToggle}
          <span className="text-base font-bold text-gray-800">{seasonName} 先生ごとの日程</span>
          <button
            onClick={() => setParentViewOpen(true)}
            className="ml-auto self-center px-4 py-2 rounded-lg text-white text-sm font-bold"
            style={{ backgroundColor: ORANGE }}
          >
            保護者向け 空き状況を開く
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl shadow p-12 text-center text-gray-400">読み込み中...</div>
      ) : (
        <>
          {/* ===== 照合結果 ===== */}
          <div className="bg-white rounded-2xl shadow px-6 py-4">
            <div className="text-sm font-bold text-gray-800 mb-2">
              割当と先生の予定の照合
              {issues.length > 0 && (
                <span className="ml-2 text-xs font-bold px-2 py-0.5 rounded" style={{ backgroundColor: '#FEE2E2', color: '#991B1B' }}>
                  食い違い {issues.length} 件
                </span>
              )}
            </div>
            {fixes.length > 0 && (
              <div className="flex items-center gap-3 mb-3 flex-wrap">
                <button
                  onClick={async () => {
                    if (!confirm(`講師シフトの人数（希望／1人／2人）を、生徒の割当に合わせて ${fixes.length} 件直します。
シフト画面で手動で変えた人数も上書きされます。よろしいですか？`)) return
                    setSyncing(true)
                    setSyncResult(null)
                    const ok = await onSyncShiftCounts(fixes)
                    setSyncing(false)
                    setSyncResult(ok === fixes.length ? `${ok} 件を直しました` : `${fixes.length} 件中 ${ok} 件を直しました（残りは失敗）`)
                  }}
                  disabled={syncing}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                  style={{ backgroundColor: ORANGE }}
                >
                  {syncing ? '直しています...' : `割当に合わせてシフトを揃える（${fixes.length} 件）`}
                </button>
                <span className="text-[11px] text-gray-500">出勤希望のない先生・中3特別講座のコマは対象外です</span>
              </div>
            )}
            {syncResult && <div className="text-xs mb-2" style={{ color: '#166534' }}>{syncResult}</div>}
            {issues.length === 0 ? (
              <div className="text-sm" style={{ color: '#166534' }}>食い違いはありません</div>
            ) : (
              <div className="space-y-1">
                {issues.map(i => (
                  <div key={tk(i.teacher.id, i.date, i.slot)} className="flex gap-3 text-xs flex-wrap">
                    <span className="font-bold text-gray-800 w-24">{i.teacher.name} 先生</span>
                    <span className="tabular-nums text-gray-700 w-28">
                      {fmtD(i.date)}（{DOW[dowOf(i.date)]}） {slotInfo(i.slot)?.label}
                    </span>
                    <span style={{ color: '#991B1B' }}>{i.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ===== 先生ごとの日程 ===== */}
          <div className="bg-white rounded-2xl shadow px-6 py-4">
            <div className="flex flex-wrap gap-3 mb-3 text-[11px] text-gray-600">
              <span className="inline-flex items-center gap-1"><span className="inline-flex w-5 h-5 rounded" style={HEAT.open} />空き（生徒なし）</span>
              <span className="inline-flex items-center gap-1"><span className="inline-flex w-5 h-5 items-center justify-center rounded font-bold" style={HEAT.one}>1</span>生徒1人（あと1人入れる）</span>
              <span className="inline-flex items-center gap-1"><span className="inline-flex w-5 h-5 items-center justify-center rounded font-bold" style={HEAT.full}>2</span>満員</span>
              <span className="inline-flex items-center gap-1"><span className="inline-flex w-5 h-5 items-center justify-center rounded font-bold" style={{ outline: '2px solid #7C3AED', outlineOffset: '-2px', color: '#374151' }}>!</span>食い違いあり</span>
              <span>白＝シフトなし／④⑤（予備）はグレー</span>
            </div>
            {rows.length === 0 ? (
              <div className="text-xs text-gray-400">シフトを出している先生がいません</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="text-xs border-collapse">
                  <thead>
                    <tr>
                      <th className="px-2 py-1" />
                      <th className="px-2 py-1 text-center font-bold text-gray-500 whitespace-nowrap">担当</th>
                      {dates.map(d => {
                        const dow = dowOf(d)
                        return (
                          <th key={d} colSpan={slots.length} className="px-1 py-1 text-center font-bold whitespace-nowrap border-l-2 border-gray-200 tabular-nums" style={{ color: dowColor(dow) }}>
                            {fmtD(d)}（{DOW[dow]}）
                          </th>
                        )
                      })}
                    </tr>
                    <tr>
                      <th />
                      <th className="text-[10px] font-normal text-gray-400">コマ</th>
                      {dates.map(d => slots.map((sl, i) => (
                        <th key={ck(d, sl)} className={`px-0.5 text-center ${isMainSlotOnDate(d, sl) ? 'font-bold text-gray-700' : 'font-normal text-[10px] text-gray-300'} ${i === 0 ? 'border-l-2 border-gray-200' : ''}`}>
                          {slotInfo(sl)?.label}
                        </th>
                      )))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ teacher: t, workSlots }) => (
                      <tr key={t.id} className="border-t border-gray-100">
                        <td className="px-2 py-1.5 font-bold text-gray-800 whitespace-nowrap">{t.name}</td>
                        <td className="px-2 py-1.5 text-center font-bold tabular-nums" style={{ color: ORANGE }}>{workSlots}</td>
                        {dates.map(d => slots.map((sl, i) => {
                          const k = tk(t.id, d, sl)
                          const list = assigned.get(k) ?? []
                          const n = list.length
                          const hasShift = shift.has(k)
                          const bad = issueKeys.has(k)
                          // メイン（②③）はヒートマップ：空き=緑／1人=オレンジ／2人=濃い赤。予備（④⑤）はグレーで控えめに
                          const main = isMainSlotOnDate(d, sl)
                          let content = ''
                          let style: CSSProperties = {}
                          if (main) {
                            if (n >= STUDENTS_PER_TEACHER) {
                              content = String(n)
                              style = { ...HEAT.full, fontWeight: 700 }
                            } else if (n === 1) {
                              content = '1'
                              style = { ...HEAT.one, fontWeight: 700 }
                            } else if (hasShift) {
                              style = HEAT.open
                            }
                          } else if (n > 0) {
                            content = String(n)
                            style = { backgroundColor: '#E5E7EB', color: '#6b7280', fontWeight: 700 }
                          } else if (hasShift) {
                            content = '○'
                            style = { color: '#d1d5db' }
                          }
                          if (bad) {
                            content = `${content}!`
                            style = { ...style, fontWeight: 700, outline: '2px solid #7C3AED', outlineOffset: '-2px' }
                          }
                          const names = list.map(s => studentNameByApplyId.get(s.apply_id) ?? '').join('、')
                          return (
                            <td
                              key={k}
                              title={names || undefined}
                              className={`${main ? 'w-8 h-8' : 'w-5 h-8 text-[10px]'} text-center tabular-nums border border-white ${i === 0 ? 'border-l-2 border-l-gray-200' : ''}`}
                              style={style}
                            >
                              {content}
                            </td>
                          )
                        }))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-[11px] text-gray-400 mt-2">数字のマスにマウスを乗せると生徒の名前が出ます。</div>
          </div>
        </>
      )}

      {/* ===== 保護者向け 空き状況（ウィンドウ） ===== */}
      {parentViewOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center p-4 overflow-y-auto" onClick={() => setParentViewOpen(false)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl my-8" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-100">
              <div>
                <div className="text-lg font-bold text-gray-800">{seasonName} 空き状況</div>
                <div className="text-xs text-gray-500">{now.getMonth() + 1}/{now.getDate()} 時点</div>
              </div>
              <button onClick={() => setParentViewOpen(false)} className="ml-auto text-sm font-bold text-gray-500 hover:text-gray-800 px-3 py-1">
                閉じる
              </button>
            </div>

            <div className="px-6 py-4">
              <div className="flex flex-wrap gap-4 mb-3 text-sm">
                {(['open', 'few', 'full'] as const).map(m => (
                  <span key={m} className="inline-flex items-center gap-1.5">
                    <span className="inline-flex w-5 h-5 rounded border border-gray-200" style={MARK[m].style} />
                    {m === 'few' ? '残り1〜2席' : MARK[m].label}
                  </span>
                ))}
              </div>
              <table className="w-full border-separate" style={{ borderSpacing: 4 }}>
                <thead>
                  <tr>
                    <th />
                    {slots.map(sl => {
                      const info = slotInfo(sl)
                      return (
                        <th key={sl} className={`text-center ${dates.some(d => isMainSlotOnDate(d, sl)) ? 'text-sm font-bold text-gray-700' : 'text-xs font-normal text-gray-300'}`}>
                          <div className="tabular-nums">{info?.start}〜</div>
                          <div className="text-[11px] font-normal text-gray-400 tabular-nums">〜{info?.end}</div>
                        </th>
                      )
                    })}
                  </tr>
                </thead>
                <tbody>
                  {dates.map(d => {
                    const dow = dowOf(d)
                    return (
                      <tr key={d}>
                        <td className="pr-2 text-base font-bold whitespace-nowrap tabular-nums" style={{ color: dowColor(dow) }}>
                          {fmtD(d)}（{DOW[dow]}）
                        </td>
                        {slots.map(sl => {
                          const mark = markOf(d, sl)
                          const m = MARK[mark]
                          const free = freeOf(d, sl)
                          return (
                            <td
                              key={sl}
                              className={`text-center rounded-lg border border-gray-200 py-2 font-bold ${isMainSlotOnDate(d, sl) ? 'text-xl' : 'text-sm'}`}
                              style={isMainSlotOnDate(d, sl) ? m.style : { ...m.style, opacity: 0.4 }}
                            >
                              {mark === 'open' || mark === 'few' ? (
                                <>
                                  <span className="tabular-nums">{free}</span>
                                  <span className="text-xs font-bold ml-0.5">席</span>
                                </>
                              ) : mark === 'full' ? (
                                <span className="text-sm">満席</span>
                              ) : (
                                '−'
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="text-[11px] text-gray-400 mt-2">
                数字は空いている席の数です。確定済みの生徒と先生のシフトから計算しています（先生1人につき2席）。
              </div>

              <div className="mt-5">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-sm font-bold text-gray-700">保護者に送る文章</span>
                  <button
                    onClick={copyParentText}
                    className="ml-auto px-4 py-1.5 rounded-lg text-white text-sm font-bold"
                    style={{ backgroundColor: copied ? '#16A34A' : ORANGE }}
                  >
                    {copied ? 'コピーしました' : 'コピー'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={parentText}
                  rows={Math.min(14, parentText.split('\n').length + 1)}
                  onFocus={e => e.currentTarget.select()}
                  className="w-full text-sm text-gray-800 leading-relaxed border border-gray-200 rounded-lg px-3 py-2 bg-gray-50 resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
