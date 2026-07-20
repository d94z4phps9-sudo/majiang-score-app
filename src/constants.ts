import { Position } from './types';

export const HAND_TYPES = [
  { name: '鸡胡', fan: 1, multiplier: 1 },
  { name: '碰碰胡', fan: 2, multiplier: 4 },
  { name: '混一色', fan: 2, multiplier: 4 },
  { name: '七对', fan: 3, multiplier: 8 },
  { name: '混碰', fan: 4, multiplier: 16 },
  { name: '清一色', fan: 4, multiplier: 16 },
  { name: '豪华七对', fan: 4, multiplier: 16 },
  { name: '双豪七对', fan: 5, multiplier: 32 },
  { name: '清碰', fan: 5, multiplier: 32 },
  { name: '混幺九', fan: 5, multiplier: 32 },
  { name: '小三元', fan: 5, multiplier: 32 },
  { name: '小四喜', fan: 5, multiplier: 32 },
  { name: '三豪七对', fan: 6, multiplier: 64 },
  { name: '字一色', fan: 6, multiplier: 64 },
  { name: '清幺九', fan: 6, multiplier: 64 },
  { name: '九莲宝灯', fan: 6, multiplier: 64 },
  { name: '大三元', fan: 6, multiplier: 64 },
  { name: '大四喜', fan: 6, multiplier: 64 },
  { name: '十三幺', fan: 6, multiplier: 64 },
  { name: '十八罗汉', fan: 6, multiplier: 64 },
];

export const POSITION_LABELS: Record<Position, string> = {
  EAST: '东',
  SOUTH: '南',
  WEST: '西',
  NORTH: '北',
};

export const MA_TILES: Record<number, string[]> = {
  0: ['一万', '五万', '九万', '一筒', '五筒', '九筒', '一条', '五条', '九条', '红中', '东风'],
  1: ['二万', '六万', '二筒', '六筒', '二条', '六条', '南风', '发财'],
  2: ['三万', '七万', '三筒', '七筒', '三条', '七条', '西风', '白板'],
  3: ['四万', '八万', '四筒', '八筒', '四条', '八条', '北风'],
};

export const MA_TILES_SHORT: Record<number, string> = {
  0: '一五九中东',
  1: '二六南发',
  2: '三七西白',
  3: '四八北',
};

export const getMaHint = (position: Position) => {
  switch (position) {
    case 'EAST': return '一、五、九、东、中';
    case 'SOUTH': return '二、六、南、发';
    case 'WEST': return '三、七、西、白';
    case 'NORTH': return '四、八、北';
  }
};

export const getMaHintByOffset = (offset: number): string => {
  return MA_TILES_SHORT[offset] || '';
};

export const getMaTilesByOffset = (offset: number): string[] => {
  return MA_TILES[offset] || [];
};

export const calculateOffset = (playerIndex: number, dealerIndex: number): number => {
  return (playerIndex - dealerIndex + 4) % 4;
};
