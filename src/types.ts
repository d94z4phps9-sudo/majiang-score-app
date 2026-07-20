export type Position = 'EAST' | 'SOUTH' | 'WEST' | 'NORTH';
export type GameMode = 'FAN' | 'MULTIPLIER';

export interface Player {
  id: string;
  name: string;
  position: Position;
}

export interface RemotePlayer {
  id: string;
  username: string;
  avatar: string;
  position: Position;
}

export type ActionType = 'BU_GANG' | 'AN_GANG' | 'ZHI_GANG' | 'ZI_MO' | 'LIU_JU';

export interface ActionRecord {
  id: string;
  type: ActionType;
  actor_id?: string;
  target_id?: string;
  score_changes_json?: string;
  scoreChanges?: Record<string, number>;
  timestamp: number;
  details_json?: string;
  details?: {
    handType?: string;
    maCount?: number;
    keepGang?: boolean;
  };
  sequence_num?: number;
}

export interface Round {
  id: string;
  roundNumber: number;
  actions: ActionRecord[];
  isFinished: boolean;
  version: number;
}

export interface RoomConfig {
  mode: GameMode;
  baseScore: number;
}

export interface Room {
  id: string;
  createdAt: number;
  created_at?: number;
  config: RoomConfig;
  config_json?: string;
  players: RemotePlayer[];
  rounds: Round[];
  isFinished: boolean;
  is_finished?: number;
  currentDealerIndex: number;
  current_dealer_index?: number;
  created_by?: string;
}
