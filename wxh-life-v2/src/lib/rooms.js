// ─────────────────────────────────────────────────────────────
// 房间配置（单一数据源）
// 导航、大厅卡片、今日总览、路由都从这里取，避免多处各写一份颜色。
// ─────────────────────────────────────────────────────────────
import { BookOpen, ClipboardList, Dumbbell, Home } from '../icons';

export const ROOMS = [
  {
    id: 'gym',
    name: '健身房',
    subtitle: 'Workout',
    desc: '训练记录 · 有氧 & 无氧',
    emoji: '🏋️',
    color: '#d9603b',
    colorSoft: '#f2c9b5',
    path: '/gym',
    Icon: Dumbbell,
  },
  {
    id: 'foyer',
    name: '玄关',
    subtitle: 'Foyer',
    desc: '待办清单 · 灵感速记',
    emoji: '🚪',
    color: '#b45309',
    colorSoft: '#fef3c7',
    path: '/foyer',
    Icon: ClipboardList,
  },
  {
    id: 'diary',
    name: '书房',
    subtitle: 'Study',
    desc: '每日复盘与记录',
    emoji: '📚',
    color: '#5b6ee1',
    colorSoft: '#e3e8ff',
    path: '/diary',
    Icon: BookOpen,
  },
];

/** 全局导航项：大厅 + 房间 */
export const NAV_ITEMS = [
  { id: 'hall', name: '大厅', emoji: '🏠', path: '/hall', Icon: Home },
  ...ROOMS.map((room) => ({
    id: room.id,
    name: room.name,
    emoji: room.emoji,
    path: room.path,
    Icon: room.Icon,
  })),
];

export function getRoom(id) {
  return ROOMS.find((room) => room.id === id);
}
