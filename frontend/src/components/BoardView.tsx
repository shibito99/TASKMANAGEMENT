import { useEffect, useState } from 'react'
import {
  DndContext, closestCorners, DragOverlay,
  MouseSensor, TouchSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import type { Board, Card, Label } from '../types'
import ListColumn from './ListColumn'
import CardItem from './CardItem'
import CardModal from './CardModal'
import { createList, deleteList, updateList, createCard, deleteCard, updateCard, getLabels } from '../api/boards'

type Props = {
  board: Board
  onRefresh: () => void
}

export default function BoardView({ board, onRefresh }: Props) {
  // 5px 以上動かさないとドラッグ開始しない → クリックで onClick が正常発火する
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor,  { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  const [addingList, setAddingList] = useState(false)
  const [listTitle, setListTitle] = useState('')
  const [draggingCard, setDraggingCard] = useState<Card | null>(null)
  const [modalCard, setModalCard] = useState<Card | null>(null)
  const [allLabels, setAllLabels] = useState<Label[]>([])

  useEffect(() => { getLabels().then(setAllLabels) }, [])

  const handleOpenModal = (card: Card) => setModalCard(card)
  const handleCloseModal = () => setModalCard(null)

  const handleAddList = async () => {
    if (!listTitle.trim()) return
    await createList(board.id, listTitle.trim())
    setListTitle('')
    setAddingList(false)
    onRefresh()
  }

  const handleDeleteList = async (listId: number) => {
    if (!confirm('このリストとカードをすべて削除しますか？')) return
    await deleteList(listId)
    onRefresh()
  }

  const handleUpdateList = async (listId: number, title: string) => {
    await updateList(listId, { title })
    onRefresh()
  }

  const LABEL_PRIORITY: Record<string, number> = { '#ef4444': 1, '#f59e0b': 2, '#22c55e': 3 }

  const handleSort = async (listId: number, type: 'priority' | 'due') => {
    const list = board.lists.find(l => l.id === listId)
    if (!list) return
    const sorted = [...list.cards].sort((a, b) => {
      if (type === 'priority') {
        const pa = a.labels.length > 0 ? (LABEL_PRIORITY[a.labels[0].color] ?? 4) : 4
        const pb = b.labels.length > 0 ? (LABEL_PRIORITY[b.labels[0].color] ?? 4) : 4
        return pa - pb
      }
      if (!a.dueDate && !b.dueDate) return 0
      if (!a.dueDate) return 1
      if (!b.dueDate) return -1
      return a.dueDate.localeCompare(b.dueDate)
    })
    await Promise.all(sorted.map((card, index) => updateCard(card.id, { position: index })))
    onRefresh()
  }

  const handleAddCard = async (listId: number, title: string) => {
    await createCard(listId, title)
    onRefresh()
  }

  const handleDeleteCard = async (cardId: number) => {
    if (!confirm('このカードを削除しますか？')) return
    await deleteCard(cardId)
    onRefresh()
  }

  const handleDragStart = ({ active }: DragStartEvent) => {
    const cardId = parseInt((active.id as string).replace('card-', ''))
    for (const list of board.lists) {
      const card = list.cards.find(c => c.id === cardId)
      if (card) { setDraggingCard(card); return }
    }
  }

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    setDraggingCard(null)
    if (!over || active.id === over.id) return

    const cardId = parseInt((active.id as string).replace('card-', ''))
    const overId = over.id as string

    // ドロップ先のリストと位置を決定
    let destListId: number
    let newPosition: number

    if (overId.startsWith('card-')) {
      const overCardId = parseInt(overId.replace('card-', ''))
      const destList = board.lists.find(l => l.cards.some(c => c.id === overCardId))
      if (!destList) return
      destListId = destList.id
      newPosition = destList.cards.findIndex(c => c.id === overCardId)
    } else if (overId.startsWith('list-')) {
      destListId = parseInt(overId.replace('list-', ''))
      const destList = board.lists.find(l => l.id === destListId)
      newPosition = destList?.cards.length ?? 0
    } else {
      return
    }

    await updateCard(cardId, { listId: destListId, position: newPosition })
    onRefresh()
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex items-start gap-3 p-4 overflow-x-auto flex-1 min-h-0">
          {board.lists.map(list => (
            <ListColumn
              key={list.id}
              list={list}
              onDeleteList={handleDeleteList}
              onUpdateList={handleUpdateList}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
              onOpenModal={handleOpenModal}
              onSort={handleSort}
            />
          ))}

          {/* リスト追加 */}
          <div className="min-w-60 flex-shrink-0">
            {addingList ? (
              <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-3 flex flex-col gap-2 border border-white/30">
                <input
                  type="text"
                  className="w-full rounded-xl border-2 border-white/60 bg-white/90 px-3 py-2 text-sm outline-none focus:border-white font-semibold"
                  placeholder="リスト名を入力…"
                  value={listTitle}
                  onChange={e => setListTitle(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') handleAddList()
                    if (e.key === 'Escape') { setAddingList(false); setListTitle('') }
                  }}
                  autoFocus
                />
                <div className="flex gap-1.5">
                  <button
                    onClick={handleAddList}
                    className="bg-white text-purple-700 text-sm font-black px-4 py-1.5 rounded-xl hover:bg-white/90 transition-all hover:scale-105 active:scale-95 shadow"
                  >
                    追加
                  </button>
                  <button
                    onClick={() => { setAddingList(false); setListTitle('') }}
                    className="text-white/70 hover:text-white text-lg leading-none px-1 transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingList(true)}
                className="w-full bg-white/20 hover:bg-white/30 text-white font-black text-sm px-4 py-3.5 rounded-2xl transition-all text-left border border-white/20 hover:border-white/40 hover:scale-105 active:scale-95 backdrop-blur-sm"
              >
                ＋ リスト追加
              </button>
            )}
          </div>
        </div>

        {/* ドラッグ中のカードのゴースト表示 */}
        <DragOverlay>
          {draggingCard && (
            <div className="rotate-2 opacity-90 w-64">
              <CardItem card={draggingCard} listId={0} onDelete={() => {}} onOpenModal={() => {}} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* カード詳細モーダル */}
      {modalCard && (
        <CardModal
          card={modalCard}
          listTitle={board.lists.find(l => l.cards.some(c => c.id === modalCard.id))?.title ?? ''}
          allLabels={allLabels}
          onClose={handleCloseModal}
          onRefresh={onRefresh}
        />
      )}
    </>
  )
}
