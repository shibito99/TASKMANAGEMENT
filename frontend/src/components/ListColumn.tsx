import { useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { BoardList, Card } from '../types'
import CardItem from './CardItem'

type SortType = 'priority' | 'due'

type Props = {
  list: BoardList
  onDeleteList: (listId: number) => void
  onUpdateList: (listId: number, title: string) => Promise<void>
  onAddCard: (listId: number, title: string) => Promise<void>
  onDeleteCard: (cardId: number) => void
  onOpenModal: (card: Card) => void
  onSort: (listId: number, type: SortType) => void
}

// 列ごとに循環するカラーテーマ
const COLUMN_THEMES = [
  { header: 'linear-gradient(135deg, #7c3aed, #a855f7)', bg: '#faf5ff', border: '#c4b5fd', sortActive: '#7c3aed', sortBg: '#ede9fe', sortText: '#6d28d9' },
  { header: 'linear-gradient(135deg, #db2777, #f472b6)', bg: '#fdf2f8', border: '#f9a8d4', sortActive: '#db2777', sortBg: '#fce7f3', sortText: '#be185d' },
  { header: 'linear-gradient(135deg, #2563eb, #60a5fa)', bg: '#eff6ff', border: '#93c5fd', sortActive: '#2563eb', sortBg: '#dbeafe', sortText: '#1d4ed8' },
  { header: 'linear-gradient(135deg, #ea580c, #fb923c)', bg: '#fff7ed', border: '#fdba74', sortActive: '#ea580c', sortBg: '#ffedd5', sortText: '#c2410c' },
  { header: 'linear-gradient(135deg, #0d9488, #34d399)', bg: '#f0fdfa', border: '#6ee7b7', sortActive: '#0d9488', sortBg: '#d1fae5', sortText: '#065f46' },
]

export default function ListColumn({
  list, onDeleteList, onUpdateList, onAddCard, onDeleteCard, onOpenModal, onSort,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: `list-${list.id}` })
  const theme = COLUMN_THEMES[(list.id - 1) % COLUMN_THEMES.length]

  const [adding, setAdding] = useState(false)
  const [newCardTitle, setNewCardTitle] = useState('')
  const [cardLoading, setCardLoading] = useState(false)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(list.title)
  const titleInputRef = useRef<HTMLInputElement>(null)

  const [activeSort, setActiveSort] = useState<SortType | null>(null)

  const handleAddCard = async () => {
    if (!newCardTitle.trim()) return
    setCardLoading(true)
    await onAddCard(list.id, newCardTitle.trim())
    setNewCardTitle('')
    setAdding(false)
    setCardLoading(false)
  }

  const handleTitleClick = () => {
    setEditingTitle(true)
    setTitleValue(list.title)
    setTimeout(() => titleInputRef.current?.select(), 0)
  }

  const handleTitleSave = async () => {
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== list.title) {
      await onUpdateList(list.id, trimmed)
    }
    setEditingTitle(false)
  }

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleTitleSave()
    if (e.key === 'Escape') { setEditingTitle(false); setTitleValue(list.title) }
  }

  const handleSort = (type: SortType) => {
    setActiveSort(type)
    onSort(list.id, type)
  }

  return (
    <div
      className="rounded-2xl w-68 min-w-68 max-h-full flex flex-col shadow-xl"
      style={{ background: theme.bg, border: `2px solid ${theme.border}` }}
    >
      {/* カラーヘッダー */}
      <div
        className="rounded-t-2xl px-3 pt-3 pb-2.5"
        style={{ background: theme.header }}
      >
        <div className="flex items-center justify-between gap-2">
          {editingTitle ? (
            <input
              ref={titleInputRef}
              type="text"
              value={titleValue}
              onChange={e => setTitleValue(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={handleTitleKeyDown}
              className="flex-1 font-bold text-sm bg-white/30 text-white placeholder-white/70 border-2 border-white/60 rounded-lg px-2 py-0.5 outline-none"
              autoFocus
            />
          ) : (
            <h3
              onClick={handleTitleClick}
              className="font-black text-sm text-white flex-1 cursor-text rounded-lg px-1.5 py-0.5 hover:bg-white/20 transition-colors truncate drop-shadow"
              title="クリックして編集"
            >
              {list.title}
            </h3>
          )}
          <span className="text-white/70 text-xs font-bold bg-white/20 rounded-full px-2 py-0.5">
            {list.cards.length}
          </span>
          <button
            onClick={() => onDeleteList(list.id)}
            className="text-white/60 hover:text-white hover:bg-white/20 transition-all rounded-lg p-1 flex-shrink-0 text-sm"
            title="リストを削除"
          >
            🗑
          </button>
        </div>

        {/* ソートボタン */}
        <div className="flex gap-1.5 mt-2">
          <button
            onClick={() => handleSort('priority')}
            className="text-xs font-bold px-2.5 py-1 rounded-full transition-all"
            style={activeSort === 'priority'
              ? { background: 'white', color: theme.sortActive }
              : { background: 'rgba(255,255,255,0.25)', color: 'white' }
            }
          >
            ⬆ 優先度
          </button>
          <button
            onClick={() => handleSort('due')}
            className="text-xs font-bold px-2.5 py-1 rounded-full transition-all"
            style={activeSort === 'due'
              ? { background: 'white', color: theme.sortActive }
              : { background: 'rgba(255,255,255,0.25)', color: 'white' }
            }
          >
            📅 期限順
          </button>
        </div>
      </div>

      {/* カード一覧 */}
      <SortableContext
        items={list.cards.map(c => `card-${c.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`flex-1 overflow-y-auto px-2 flex flex-col gap-2 py-2 min-h-12 rounded-lg transition-colors ${isOver ? 'bg-white/60' : ''}`}
        >
          {list.cards.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4">カードがありません</p>
          )}
          {list.cards.map(card => (
            <CardItem
              key={card.id}
              card={card}
              listId={list.id}
              onDelete={cardId => { setActiveSort(null); onDeleteCard(cardId) }}
              onOpenModal={card => { setActiveSort(null); onOpenModal(card) }}
            />
          ))}
        </div>
      </SortableContext>

      {/* カード追加エリア */}
      <div className="px-2 pb-2">
        {adding ? (
          <div className="flex flex-col gap-1.5">
            <textarea
              className="w-full rounded-xl border-2 px-3 py-2 text-sm resize-none outline-none transition-colors"
              style={{ borderColor: theme.sortActive }}
              rows={2}
              placeholder="カードのタイトル…"
              value={newCardTitle}
              onChange={e => setNewCardTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddCard() }
                if (e.key === 'Escape') { setAdding(false); setNewCardTitle('') }
              }}
              autoFocus
            />
            <div className="flex gap-1.5">
              <button
                onClick={handleAddCard}
                disabled={cardLoading}
                className="text-white text-sm font-bold px-4 py-1.5 rounded-xl disabled:opacity-50 transition-opacity"
                style={{ background: theme.header }}
              >
                追加
              </button>
              <button
                onClick={() => { setAdding(false); setNewCardTitle('') }}
                className="text-gray-400 hover:text-gray-600 text-lg leading-none px-1 transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="w-full text-left text-sm font-semibold px-3 py-2 rounded-xl transition-all hover:bg-white/60"
            style={{ color: theme.sortText }}
          >
            ＋ カード追加
          </button>
        )}
      </div>
    </div>
  )
}
