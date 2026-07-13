import React, { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import { Send, AlertCircle, Loader2, Terminal, User } from 'lucide-react';

export default function Advisor({ documentId, isEmbedded = false }) {
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [globalError, setGlobalError] = useState(null);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  useEffect(() => {
    const initChat = async () => {
      try {
        setIsInitializing(true);

        const res = await api.post('/ai/chats', {
          title: documentId ? 'استشارة تحليل الملف' : 'استشارة عامة',
          document_id: documentId || null
        });

        const chatData = res.data || res;
        setChatId(chatData.id);

        if (chatData.messages && chatData.messages.length > 0) {
          setMessages(chatData.messages);
        } else {
          setMessages([{
            role: 'assistant',
            content: documentId
              ? 'تم الاتصال بنجاح. لقد قمت بقراءة وفهرسة بيانات التقرير الحالي. يمكنك البدء بطرح استفساراتك حول القيم الشاذة، الأنماط، أو الاتجاهات.'
              : 'النظام جاهز. المستشار الذكي متصل. يرجى إدخال استفسارك التحليلي.'
          }]);
        }
      } catch (error) {
        setGlobalError(error.sanitizedMessage || 'فشل في الاتصال بمحرك الذكاء الاصطناعي.');
      } finally {
        setIsInitializing(false);
      }
    };

    initChat();
  }, [documentId]);

  const handleSend = async () => {
    if (!input.trim() || !chatId || isTyping) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsTyping(true);
    setGlobalError(null);

    try {
      const response = await api.post(`/ai/chats/${chatId}/ask`, { question: userMsg });
      const answer = response.data?.answer || response.answer;
      setMessages(prev => [...prev, { role: 'assistant', content: answer }]);
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'error',
        content: error.sanitizedMessage || 'تم رصد خطأ أثناء معالجة الطلب.'
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const containerClasses = isEmbedded
    ? "flex flex-col h-full relative bg-white rounded-2xl overflow-hidden"
    : "max-w-5xl mx-auto h-[calc(100vh-6rem)] md:h-[calc(100vh-8rem)] flex flex-col bg-white border border-[#E8E5D9] rounded-2xl shadow-sm relative overflow-hidden";

  return (
    <div className={containerClasses}>
      {/* Header Area */}
      <div className="p-5 border-b border-[#E8E5D9] bg-[#FDFBF7] flex flex-col sm:flex-row items-start sm:items-center justify-between shrink-0 z-10 gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-[#F6F4EB] text-[#D4AF37] p-3 rounded-xl shrink-0 shadow-sm border border-[#E8E5D9]/50">
            <Terminal size={20} strokeWidth={2} />
          </div>
          <div>
            <h2 className="font-bold text-[#2A1A17] text-sm md:text-base flex items-center gap-2">
              المستشار الذكي
              {documentId && <span className="text-[10px] bg-[#E8E5D9]/50 text-[#8D7B68] px-2 py-1 rounded-md font-bold">متصل بالتقرير</span>}
            </h2>
          </div>
        </div>
        <div className="text-xs font-bold text-[#8D7B68] flex items-center gap-2">
          الحالة: <span className={isInitializing ? "text-[#D4AF37] animate-pulse" : "text-[#10b981]"}>{isInitializing ? 'جاري الاتصال...' : 'نشط'}</span>
        </div>
      </div>

      {/* Global Error Banner */}
      {globalError && (
        <div className="m-5 p-4 border border-red-200 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 shrink-0 shadow-sm">
          <AlertCircle size={20} strokeWidth={2} className="shrink-0" />
          <span className="font-bold text-sm">{globalError}</span>
        </div>
      )}

      {/* Messages Ledger */}
      <div className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6 bg-[#FDFBF7] scroll-smooth">
        {isInitializing && !globalError ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <Loader2 className="animate-spin text-[#D4AF37]" size={36} />
            <span className="font-medium text-sm text-[#8D7B68]">تهيئة محرك الاستنتاج...</span>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isError = msg.role === 'error';

            return (
              <div key={idx} className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} animate-in fade-in duration-300`}>
                <div className={`flex max-w-[90%] md:max-w-[75%] gap-3 md:gap-4 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>

                  {/* Avatar Block */}
                  <div className={`shrink-0 w-10 h-10 flex items-center justify-center rounded-full shadow-sm ${
                    isUser ? 'bg-[#2A1A17] text-white' : 'bg-white text-[#D4AF37] border border-[#E8E5D9]'
                  }`}>
                    {isUser ? <User size={18} /> : <Terminal size={18} />}
                  </div>

                  {/* Content Block */}
                  <div className={`p-4 md:p-5 text-sm leading-relaxed font-medium rounded-2xl shadow-sm ${
                      isUser
                        ? 'bg-[#F6F4EB] text-[#2A1A17] border border-[#E8E5D9] rounded-tl-sm'
                        : isError
                        ? 'bg-red-50 text-red-700 border border-red-100 rounded-tr-sm'
                        : 'bg-white text-[#2A1A17] border border-[#E8E5D9] rounded-tr-sm'
                    }`} dir={isUser ? 'rtl' : 'auto'}>
                    <div className="font-bold text-[10px] mb-2 text-[#8D7B68] flex items-center gap-2">
                      {isUser ? 'المستخدم' : isError ? 'استثناء بالنظام' : 'استجابة النظام'}
                    </div>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Typing Indicator */}
        {isTyping && (
          <div className="flex justify-start w-full animate-in fade-in duration-200">
             <div className="flex max-w-[75%] gap-4 flex-row items-center">
                <div className="shrink-0 w-10 h-10 flex items-center justify-center rounded-full bg-white text-[#D4AF37] border border-[#E8E5D9] shadow-sm">
                  <Terminal size={18} />
                </div>
                <div className="p-4 bg-white border border-[#E8E5D9] rounded-2xl rounded-tr-sm shadow-sm font-bold text-xs text-[#8D7B68] flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin text-[#D4AF37]" />
                  <span>تتم المعالجة والاستنتاج...</span>
                </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} className="h-4" />
      </div>

      {/* Input Action Area */}
      <div className="p-4 md:p-5 border-t border-[#E8E5D9] bg-white shrink-0 z-10">
        <div className="flex items-stretch gap-3 relative max-w-5xl mx-auto">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اطرح استفسارك التحليلي هنا..."
            className="flex-1 max-h-32 min-h-[50px] resize-none p-4 border border-[#E8E5D9] bg-[#FDFBF7] rounded-xl focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]/50 focus:bg-white outline-none transition-all text-sm font-medium text-[#2A1A17] placeholder:text-[#8D7B68]/60 shadow-sm"
            disabled={isInitializing || isTyping || globalError}
            rows={1}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isInitializing || isTyping || globalError}
            className="w-[50px] md:w-[60px] shrink-0 bg-[#D4AF37] text-[#2A1A17] rounded-xl hover:bg-[#B8941F] flex items-center justify-center transition-all disabled:opacity-50 shadow-md shadow-[#D4AF37]/20 group"
          >
            {isTyping ? <Loader2 size={22} className="animate-spin" /> : <Send size={22} className="rtl-flip group-hover:-translate-x-1 transition-transform" />}
          </button>
        </div>
      </div>
    </div>
  );
}
