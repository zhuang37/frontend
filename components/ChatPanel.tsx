'use client';

import { useState, useRef, useEffect } from 'react';
import { usePlanStore } from '../store/planStore';

export default function ChatPanel() {
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const { messages, addMessage, setItinerary } = usePlanStore();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    
    const userMessage = input;
    setInput('');
    
    addMessage({ role: 'user', text: userMessage });
    addMessage({ role: 'assistant', text: '' });
    
    setIsStreaming(true);
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'user',
              content: userMessage  // ← 改成 content
            }
          ],
        }),
      });

      if (!response.ok) {
        throw new Error('API request failed');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulatedText = '';
      let jsonBuffer = '';
      let isCollectingJson = false;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          
          // 检查是否有 JSON 标记
          if (chunk.includes('__ITINERARY_JSON__')) {
            isCollectingJson = true;
            const parts = chunk.split('__ITINERARY_JSON__');
            accumulatedText += parts[0];
            jsonBuffer = parts[1] || '';
            
            // 更新显示文本
            usePlanStore.setState((state) => {
              const newMessages = [...state.messages];
              const lastIndex = newMessages.length - 1;
              if (lastIndex >= 0 && newMessages[lastIndex].role === 'assistant') {
                newMessages[lastIndex] = {
                  role: 'assistant',
                  text: accumulatedText + '\n\n✅ Itinerary generated! Check the map →',
                };
              }
              return { messages: newMessages };
            });
            
            continue;
          }

          if (isCollectingJson) {
            jsonBuffer += chunk;
            try {
              // 尝试解析完整的 JSON
              const itinerary = JSON.parse(jsonBuffer);
              console.log('✅ Parsed itinerary:', itinerary);
              
              // 转换后端格式到前端格式
              const convertedItinerary = convertBackendToFrontend(itinerary);
              setItinerary(convertedItinerary);
              
              isCollectingJson = false;
            } catch (e) {
              // JSON 还不完整，继续收集
            }
          } else {
            accumulatedText += chunk;
            
            // 更新最后一条消息
            usePlanStore.setState((state) => {
              const newMessages = [...state.messages];
              const lastIndex = newMessages.length - 1;
              if (lastIndex >= 0 && newMessages[lastIndex].role === 'assistant') {
                newMessages[lastIndex] = {
                  role: 'assistant',
                  text: accumulatedText,
                };
              }
              return { messages: newMessages };
            });
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      usePlanStore.setState((state) => {
        const newMessages = [...state.messages];
        const lastIndex = newMessages.length - 1;
        if (lastIndex >= 0 && newMessages[lastIndex].role === 'assistant') {
          newMessages[lastIndex] = {
            role: 'assistant',
            text: 'Sorry, an error occurred. Please try again.',
          };
        }
        return { messages: newMessages };
      });
    } finally {
      setIsStreaming(false);
    }
  };

  // 转换后端格式到前端格式
  const convertBackendToFrontend = (backendData: any) => {
    if (!backendData || !backendData.itinerary) {
      return null;
    }

    return {
      days: backendData.itinerary.map((day: any) => ({
        date: day.date,
        items: day.activities.map((activity: any, index: number) => ({
          id: `${day.day}-${index}`,
          title: activity.name,
          timeWindow: activity.time,
          location: {
            city: activity.address.split(',')[0] || backendData.destination,
            lat: activity.lat,
            lng: activity.lng,
          },
          bookingUrl: null,
        })),
      })),
    };
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-auto mb-3 pb-20">
        {messages.length === 0 && (
          <div className="text-center text-gray-500 mt-8">
            <p className="text-lg mb-2">👋 Welcome to AtlasOne!</p>
            <p className="text-sm">
              Describe your dream trip and I'll create an itinerary for you.
            </p>
            <div className="mt-4 text-left max-w-md mx-auto">
              <p className="text-xs text-gray-400 mb-2">Try asking:</p>
              <ul className="text-xs text-gray-500 space-y-1">
                <li>• "Plan a 3-day Tokyo trip for culture lovers"</li>
                <li>• "5-day Paris itinerary, mid-range budget"</li>
                <li>• "Weekend in London with kids"</li>
              </ul>
            </div>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`my-1 flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <span
              className={`px-3 py-2 rounded-lg max-w-xs break-words whitespace-pre-wrap ${
                msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-900'
              }`}
            >
              {msg.text || (msg.role === 'assistant' && isStreaming ? 'Thinking...' : '')}
            </span>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <div className="fixed bottom-0 left-0 right-0 md:right-1/2 p-4 bg-white border-t">
        <div className="relative">
          <input
            type="text"
            className="w-full border rounded-full px-4 py-3 pr-24"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isStreaming) sendMessage();
            }}
            placeholder="Plan a trip to..."
            disabled={isStreaming}
          />
          <button
            className={`absolute right-2 top-1/2 transform -translate-y-1/2 px-6 py-2 rounded-full ${
              isStreaming
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            } text-white`}
            onClick={sendMessage}
            disabled={isStreaming}
          >
            {isStreaming ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}