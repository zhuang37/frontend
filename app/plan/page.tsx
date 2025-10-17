'use client';

import ChatPanel from '../../components/ChatPanel';
import { usePlanStore } from '../../store/planStore';
import MapView from '../../components/MapView';

export default function PlanPage() {
  const { itinerary } = usePlanStore();

  return (
    <div className="flex flex-col h-screen">
      {/* 顶部栏 */}
      <header className="bg-white border-b px-6 py-4 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">AtlasOne</h1>
      </header>

      {/* 主内容区域 */}
      <main className="flex flex-col md:flex-row flex-1 overflow-hidden">
        {/* 左侧聊天区域 */}
        <section className="md:w-1/2 p-4 border-r overflow-auto">
          <ChatPanel />
        </section>
        
        {/* 右侧地图区域 */}
        <section className="md:w-1/2 p-4">
          <div className="h-full">
            {itinerary ? (
              <MapView />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                <div className="text-center">
                  <p className="text-lg mb-2">📍 No itinerary yet</p>
                  <p className="text-sm">Start chatting to plan your trip!</p>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}