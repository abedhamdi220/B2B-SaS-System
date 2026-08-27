import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, Lightbulb, Loader2, RefreshCw, Send, ShieldCheck, User } from 'lucide-react';
import api from '../api/axios';

const suggestions = [
  'ما أهم الأنماط التي أحتاج إلى مراجعتها؟',
  'هل توجد قيم شاذة أو بيانات ناقصة؟',
  'اقترح خطوات عملية لتحسين جودة البيانات.',
];

export default function Advisor({ documentId, isEmbedded = false }) {
  const [chatId, setChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initializationError, setInitializationError] = useState(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const initializeChat = useCallback(async () => {
    try {
      setIsInitializing(true);
      setInitializationError(null);
      setChatId(null);
      const response = await api.post('/ai/chats', {
        title: documentId ? 'استشارة حول تقرير' : 'استشارة عامة',
        document_id: documentId || null,
      });
      const chatData = response.data || response;
      setChatId(chatData.id);
      setMessages(chatData.messages?.length ? chatData.messages : [{
        role: 'assistant',
        content: documentId
          ? 'أنا جاهز لمساعدتك في فهم هذا التقرير. اسأل عن الأنماط أو القيم الناقصة أو النقاط التي تستحق المراجعة.'
          : 'أنا جاهز لمساعدتك في تنظيم أسئلتك التحليلية. ابدأ بسؤال محدد عن بياناتك أو تقريرك.',
      }]);
    } catch (error) {
      setInitializationError(error.sanitizedMessage || 'تعذر بدء جلسة المستشار الآن. يمكنك إعادة المحاولة بعد التحقق من الاتصال.');
    } finally {
      setIsInitializing(false);
    }
  }, [documentId]);

  useEffect(() => {
    initializeChat();
  }, [initializeChat]);

  const askQuestion = async (question) => {
    const userQuestion = question.trim();
    if (!userQuestion || !chatId || isTyping) return;

    setInput('');
    setLastFailedQuestion(null);
    setMessages((current) => [...current, { role: 'user', content: userQuestion }]);
    setIsTyping(true);

    try {
      const response = await api.post(`/ai/chats/${chatId}/ask`, { question: userQuestion });
      const answer = response.data?.answer || response.answer;
      setMessages((current) => [...current, {
        role: 'assistant',
        content: answer || 'لم أتلق إجابة قابلة للعرض. حاول صياغة السؤال بصورة أكثر تحديداً.',
      }]);
    } catch (error) {
      setLastFailedQuestion(userQuestion);
      setMessages((current) => [...current, {
        role: 'error',
        content: error.sanitizedMessage || 'تعذر إكمال الإجابة الآن. لم يُفقد سؤالك ويمكنك المحاولة مجدداً.',
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    askQuestion(input);
  };

  const containerClasses = isEmbedded
    ? 'relative flex h-full flex-col overflow-hidden rounded-2xl bg-white'
    : 'relative mx-auto flex h-[calc(100vh-9rem)] min-h-[36rem] max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#E4DDD3] bg-white shadow-sm';

  return (
    <section className={containerClasses} aria-label="المستشار التحليلي">
      <header className="flex flex-col gap-4 border-b border-[#E4DDD3] bg-[#FCFBF8] p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F5F1E9] text-[#7A5A00]"><Bot size={21} aria-hidden="true" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-extrabold text-[#241815]">المستشار التحليلي</h2>{documentId && <span className="rounded-full bg-[#F5F1E9] px-2.5 py-1 text-[11px] font-bold text-[#62544A]">مرتبط بالتقرير</span>}</div>
            <p className="mt-1 text-xs leading-5 text-[#62544A]">يساعدك على صياغة أسئلة وتحليل النتائج. راجع الاستنتاجات قبل اتخاذ قرارات مهمة.</p>
          </div>
        </div>
        <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs font-extrabold ${isInitializing ? 'bg-amber-50 text-amber-800' : initializationError ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800'}`}>
          <span className={`h-2 w-2 rounded-full ${isInitializing ? 'bg-amber-500 animate-pulse' : initializationError ? 'bg-red-600' : 'bg-emerald-600'}`} aria-hidden="true" />
          {isInitializing ? 'جارٍ بدء الجلسة' : initializationError ? 'الجلسة غير متاحة' : 'الجلسة جاهزة'}
        </span>
      </header>

      {initializationError ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#B42318]"><AlertCircle size={27} aria-hidden="true" /></span>
          <h3 className="mt-5 text-xl font-extrabold text-[#241815]">تعذر بدء المستشار</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#62544A]">{initializationError}</p>
          <button type="button" onClick={initializeChat} className="button-primary focus-ring mt-6"><RefreshCw size={17} aria-hidden="true" />إعادة المحاولة</button>
        </div>
      ) : (
        <>
          <div className="scrollbar-subtle flex-1 space-y-5 overflow-y-auto bg-[#FAF8F3] p-5 md:p-7">
            {isInitializing ? (
              <div className="flex h-full min-h-64 flex-col items-center justify-center gap-4" role="status" aria-live="polite"><Loader2 className="animate-spin text-[#7A5A00]" size={34} aria-hidden="true" /><span className="text-sm font-semibold text-[#62544A]">جارٍ تجهيز جلسة آمنة…</span></div>
            ) : (
              <>
                {messages.map((message, index) => {
                  const isUser = message.role === 'user';
                  const isError = message.role === 'error';
                  return (
                    <article key={message.id || `${message.role}-${index}`} className={`flex ${isUser ? 'justify-start' : 'justify-end'}`}>
                      <div className={`flex max-w-[94%] gap-3 sm:max-w-[82%] ${isUser ? 'flex-row' : 'flex-row-reverse'}`}>
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isUser ? 'bg-[#241815] text-white' : isError ? 'bg-red-100 text-[#B42318]' : 'bg-white text-[#7A5A00] shadow-sm ring-1 ring-[#E4DDD3]'}`} aria-hidden="true">{isUser ? <User size={17} /> : isError ? <AlertCircle size={17} /> : <Bot size={17} />}</span>
                        <div className={`rounded-2xl p-4 text-sm leading-7 shadow-sm ${isUser ? 'rounded-tr-sm bg-[#241815] text-white' : isError ? 'rounded-tl-sm border border-red-200 bg-red-50 text-red-800' : 'rounded-tl-sm border border-[#E4DDD3] bg-white text-[#241815]'}`}>
                          <p className={`mb-1 text-[11px] font-extrabold ${isUser ? 'text-white/70' : isError ? 'text-red-700' : 'text-[#62544A]'}`}>{isUser ? 'أنت' : isError ? 'تعذر إرسال الإجابة' : 'المستشار'}</p>
                          <p className="whitespace-pre-wrap">{message.content}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
                {messages.length <= 1 && !isTyping && (
                  <div className="rounded-2xl border border-dashed border-[#D7CFC3] bg-white/70 p-4"><div className="flex items-center gap-2 text-sm font-extrabold text-[#241815]"><Lightbulb size={17} className="text-[#7A5A00]" aria-hidden="true" />أسئلة يمكنك البدء بها</div><div className="mt-3 flex flex-wrap gap-2">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => askQuestion(suggestion)} className="focus-ring rounded-lg border border-[#D7CFC3] bg-white px-3 py-2 text-right text-xs font-bold leading-5 text-[#62544A] transition-colors hover:border-[#CDBEAB] hover:text-[#241815]" disabled={!chatId}>{suggestion}</button>)}</div></div>
                )}
                {isTyping && <div className="flex justify-end"><div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#E4DDD3] bg-white px-4 py-3 text-xs font-bold text-[#62544A]"><Loader2 size={15} className="animate-spin text-[#7A5A00]" aria-hidden="true" />جارٍ تحليل السؤال…</div></div>}
                {lastFailedQuestion && !isTyping && <div className="flex justify-end"><button type="button" onClick={() => askQuestion(lastFailedQuestion)} className="focus-ring button-secondary text-xs"><RefreshCw size={15} aria-hidden="true" />إعادة إرسال السؤال</button></div>}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-[#E4DDD3] bg-white p-4 md:p-5">
            <label htmlFor="advisor-question" className="sr-only">سؤالك للمستشار التحليلي</label>
            <div className="flex items-end gap-3">
              <textarea id="advisor-question" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) handleSubmit(event); }} placeholder="مثال: ما أهم الأنماط أو القيم التي تحتاج إلى مراجعة؟" className="focus-ring min-h-12 flex-1 resize-none rounded-xl border border-[#D7CFC3] bg-[#FCFBF8] p-3 text-sm font-medium leading-6 text-[#241815] placeholder:text-[#62544A]/70 focus:border-[#7A5A00]" disabled={isInitializing || isTyping} rows={2} />
              <button type="submit" disabled={!input.trim() || isInitializing || isTyping || !chatId} className="button-primary focus-ring min-w-12 px-4" aria-label="إرسال السؤال"><span className="hidden sm:inline">إرسال</span><Send className="rtl-flip" size={18} aria-hidden="true" /></button>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] leading-5 text-[#62544A]"><ShieldCheck size={13} aria-hidden="true" />اضغط Enter لسطر جديد وCtrl + Enter للإرسال.</div>
          </form>
        </>
      )}
    </section>
  );
}
