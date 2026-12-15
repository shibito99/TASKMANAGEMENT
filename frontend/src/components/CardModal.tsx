import { useEffect, useRef, useState } from 'react'
import type { Card, Label } from '../types'
import { updateCard, deleteCard, attachLabel, detachLabel } from '../api/boards'

type Props = {
  card: Card
  listTitle: string
  allLabels: Label[]
  onClose: () => void
  onRefresh: () => void
}

export default function CardModal({ card, listTitle, allLabels, onClose, onRefresh }: Props) {
  const [title, setTitle] = useState(card.title)
  const [description, setDescription] = useState(card.description ?? '')
  const [dueDate, setDueDate] = useState(
    card.dueDate ? card.dueDate.slice(0, 16) : ''
  )
  const [selectedLabelId, setSelectedLabelId] = useState<number | null>(
    card.labels.length > 0 ? card.labels[0].id : null
  )
  const [saving, setSaving] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const handleSave = async () => {
    if (!title.trim()) return
    setSaving(true)
    try {
      await updateCard(card.id, {
        title: title.trim(),
        description,
        dueDate: dueDate || undefined,
      })

      const currentLabelId = card.labels.length > 0 ? card.labels[0].id : null
      if (selectedLabelId !== currentLabelId) {
        if (currentLabelId !== null) await detachLabel(card.id, currentLabelId)
        if (selectedLabelId !== null) await attachLabel(card.id, selectedLabelId)
      }

      await onRefresh()
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('このカードを削除しますか？\nこの操作は元に戻せません。')) return
    await deleteCard(card.id)
    await onRefresh()
    onClose()
  }

  const LABEL_COLORS: Record<string, string> = {
    '#ef4444': 'bg-red-100 text-red-600 border-red-300',
    '#f59e0b': 'bg-amber-100 text-amber-600 border-amber-300',
    '#22c55e': 'bg-green-100 text-green-600 border-green-300',
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-14 px-4"
      style={{ background: 'rgba(109,40,217,0.35)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
        style={{ animation: 'slideUp .18s cubic-bezier(.22,1,.36,1)' }}
      >
        {/* グラデーションヘッダー */}
        <div
          className="px-5 pt-5 pb-4"
          style={{ background: 'linear-gradient(135deg, #6d28d9 0%, #db2777 100%)' }}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-xs text-white/70 mb-1 font-bold uppercase tracking-widest">タイトル</p>
              <input
                ref={titleRef}
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full text-lg font-black text-white bg-transparent outline-none border-b-2 border-white/40 focus:border-white pb-0.5 transition-colors placeholder-white/50"
              />
              <p className="text-xs text-white/60 mt-1.5 font-semibold">📋 {listTitle}</p>
            </div>
            <button
              onClick={onClose}
              className="text-white/60 hover:text-white hover:bg-white/20 rounded-xl w-8 h-8 flex items-center justify-center text-xl transition-all flex-shrink-0"
            >
              ×
            </button>
          </div>
        </div>

        {/* ボディ */}
        <div className="px-5 pb-5 flex flex-col gap-4 overflow-y-auto">
          <div className="pt-4">
            {/* 説明 */}
            <div>
              <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1.5">
                説明
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="説明を追加する…"
                rows={3}
                className="w-full border-2 border-gray-100 rounded-2xl px-3 py-2 text-sm text-gray-800 outline-none focus:border-purple-400 resize-none transition-colors bg-gray-50"
              />
            </div>
          </div>

          {/* 期限日時 */}
          <div>
            <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1.5">
              期限日時
            </label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={e => setDueDate(e.target.value)}
              className="border-2 border-gray-100 rounded-2xl px-3 py-2 text-sm text-gray-800 outline-none focus:border-purple-400 transition-colors bg-gray-50"
            />
          </div>

          {/* ラベル */}
          <div>
            <label className="block text-xs font-black text-gray-500 uppercase tracking-widest mb-1.5">
              ラベル
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedLabelId(null)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all ${
                  selectedLabelId === null
                    ? 'bg-gray-800 text-white border-gray-800'
                    : 'bg-gray-100 text-gray-500 border-transparent hover:border-gray-300'
                }`}
              >
                なし
              </button>
              {allLabels.map(label => (
                <button
                  key={label.id}
                  onClick={() => setSelectedLabelId(label.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all ${
                    selectedLabelId === label.id
                      ? `${LABEL_COLORS[label.color] ?? 'bg-gray-100 text-gray-600 border-gray-400'} border-current shadow-sm scale-105`
                      : `${LABEL_COLORS[label.color] ?? 'bg-gray-100 text-gray-600'} border-transparent hover:scale-105`
                  }`}
                >
                  {label.name}
                </button>
              ))}
            </div>
          </div>

          {/* フッター */}
          <div className="flex justify-between items-center pt-2 border-t border-gray-100">
            <button
              onClick={handleSave}
              disabled={saving || !title.trim()}
              className="font-black px-6 py-2 rounded-2xl text-sm transition-all disabled:opacity-50 hover:scale-105 active:scale-95 text-white shadow-lg"
              style={{ background: 'linear-gradient(135deg, #6d28d9, #db2777)' }}
            >
              {saving ? '保存中…' : '保存'}
            </button>
            <button
              onClick={handleDelete}
              className="border-2 border-red-300 text-red-500 hover:bg-red-500 hover:text-white hover:border-red-500 font-bold px-4 py-1.5 rounded-2xl text-sm transition-all hover:scale-105 active:scale-95"
            >
              🗑 削除
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from { transform: translateY(20px) scale(0.97); opacity: 0; }
          to   { transform: translateY(0) scale(1);       opacity: 1; }
        }
      `}</style>
    </div>
  )
}
