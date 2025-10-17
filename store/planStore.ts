import { create } from 'zustand';

// 定义类型
export interface Location {
  city: string;
  lat: number | null;
  lng: number | null;
}

export interface ItineraryItem {
  id: string;
  title: string;
  timeWindow: string;
  location: Location;
  bookingUrl: string | null;
}

export interface DayItinerary {
  date: string;
  items: ItineraryItem[];
}

export interface Itinerary {
  days: DayItinerary[];
}

export interface Message {
  role: 'user' | 'assistant';
  text: string;
}

interface PlanState {
  // 行程数据
  itinerary: Itinerary | null;
  setItinerary: (itinerary: Itinerary | null) => void;
  
  // 聊天消息
  messages: Message[];
  addMessage: (message: Message) => void;
  clearMessages: () => void;
  
  // 悬停状态（用于地图和卡片联动）
  hoverId: string | null;
  setHoverId: (id: string | null) => void;
}

export const usePlanStore = create<PlanState>((set) => ({
  // 初始状态
  itinerary: null,
  messages: [],
  hoverId: null,
  
  // Actions
  setItinerary: (itinerary) => set({ itinerary }),
  
  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),
  
  clearMessages: () => set({ messages: [] }),
  
  setHoverId: (id) => set({ hoverId: id }),
}));
