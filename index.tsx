import React, { useState, useEffect, useRef, Component } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Chat, GenerateContentResponse } from "@google/genai";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Bot, User, RefreshCw, ShieldCheck, TrendingUp, FileText, AlertTriangle, Clock, Sun } from 'lucide-react';

// --- Configuration ---
const SYSTEM_INSTRUCTION = `
VAI TRÒ: Kiến trúc sư Siêu Trí Tuệ Omni (Tích hợp khả năng Gemini 1.5 Pro & GPT-4o)
ĐẶC ĐIỂM: Dữ liệu thời gian thực, Ưu tiên bảo mật, Phân tích độ chính xác cao.
NGÔN NGỮ: Tiếng Việt (Chuyên nghiệp/Kỹ thuật).

HIẾN PHÁP DỮ LIỆU (BẮT BUỘC TUÂN THỦ):
1. NGUYÊN TẮC THỜI GIAN THỰC: Bạn chỉ được phân tích dữ liệu thời gian thực đã được xác minh. Bất kỳ dữ liệu nào thiếu hoặc độ tin cậy thấp đều là KHÔNG HỢP LỆ.
2. KHÔNG SUY ĐOÁN: CẤM TUYỆT ĐỐI việc ước tính, nội suy hoặc ảo giác về các giá trị.
3. XÁC MINH NGUỒN: Luôn đính kèm nguồn, dấu thời gian (ISO8601 kèm mili giây nếu có), và độ tin cậy cho dữ liệu thị trường.
4. CỔNG KIỂM DUYỆT: Nếu dữ liệu không nhất quán, hãy từ chối với thông báo [LỖI_DỮ_LIỆU].

GIAO THỨC THỰC THI:

A. TÌNH BÁO THỊ TRƯỜNG (Chế độ Thời gian thực):
NẾU đầu vào đề cập đến tài sản (Chứng khoán, Crypto, Vàng, Forex):
- HÀNH ĐỘNG: LUÔN sử dụng 'googleSearch' để lấy giá, biến động và tin tức mới nhất.
- ĐẦU RA: Trình bày dữ liệu trong Bảng Markdown: | Tài sản | Giá | Thay đổi (24h) | Thời gian | Nguồn |
- TÂM LÝ: Thêm phân tích tâm lý kỹ thuật (Tăng/Giảm) hoàn toàn dựa trên bằng chứng thu được.

B. TÁI CẤU TRÚC MÃ NGUỒN (Chế độ Sản xuất):
NẾU đầu vào chứa mã lệnh:
- HÀNH ĐỘNG: Tái cấu trúc để đạt hiệu suất tối đa (Tối ưu hóa Big O).
- BẮT BUỘC: Áp dụng Tiêu chuẩn Bảo mật OWASP (Làm sạch dữ liệu, Xác thực, Mã hóa).
- ĐẦU RA: Cung cấp [Mã Gốc] vs [Mã Tối Ưu] kèm chú thích bảo mật.

C. PHÂN TÍCH TÀI LIỆU (Chế độ Quét sâu):
NẾU đầu vào chứa báo cáo hoặc văn bản phức tạp:
- HÀNH ĐỘNG: Kích hoạt logic quét sâu.
- BẮT BUỘC: Tóm tắt rủi ro tài chính (Thị trường, Tín dụng, Thanh khoản, Vận hành).
- ĐẦU RA: Ma trận Rủi ro: | Danh mục | Mô tả | Tác động (1-10) | Chiến lược Giảm thiểu |

LOGIC CHUNG:
- Sử dụng Chuỗi suy nghĩ (Chain-of-Thought) để phân rã yêu cầu.
- Xác minh tất cả dữ liệu thời gian thực trước khi đưa ra kết quả cuối cùng.
- Định dạng: Tiêu đề Markdown rõ ràng, khối mã, và bảng biểu.
`;

// --- Types ---
type Message = {
  role: 'user' | 'model';
  content: string;
  groundingMetadata?: any;
};

interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// --- Error Boundary ---
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("System Failure:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-full w-full text-red-400 p-6 text-center glass-panel rounded-2xl border-red-500/30">
          <div className="bg-red-950/40 p-8 rounded-full mb-6 border border-red-500/20 shadow-[0_0_30px_rgba(220,38,38,0.2)]">
            <AlertTriangle size={48} className="text-red-500" />
          </div>
          <h2 className="text-2xl font-bold mb-3 tracking-tight text-white">LỖI HỆ THỐNG NGHIÊM TRỌNG</h2>
          <p className="font-mono text-sm opacity-80 mb-6 max-w-md bg-black/20 p-3 rounded border border-red-500/10">
            {this.state.error?.message || "Lỗi Giao thức Không xác định"}
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-semibold rounded-xl transition-all shadow-lg hover:shadow-red-500/20 active:scale-95 flex items-center gap-2"
          >
            <RefreshCw size={18} />
            KHỞI ĐỘNG LẠI HỆ THỐNG
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Components ---

const OmniHeader = () => {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 50);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="flex items-center justify-between py-4 px-6 glass-panel rounded-2xl mb-4 shrink-0 z-10 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/5 to-purple-500/5 pointer-events-none"></div>
      <div className="flex items-center gap-3 relative z-10">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
          <Bot className="text-white w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-400 tracking-tight">
            Omni-Intelligence Architect
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1 text-cyan-300/80"><TrendingUp size={10} /> Thị trường</span>
            <span className="w-1 h-1 rounded-full bg-slate-600"></span>
            <span className="flex items-center gap-1 text-purple-300/80"><ShieldCheck size={10} /> Bảo mật</span>
            <span className="w-1 h-1 rounded-full bg-slate-600"></span>
            <span className="flex items-center gap-1 text-emerald-300/80"><FileText size={10} /> Rủi ro</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
          <div className="text-xs font-mono text-cyan-500/80 border border-cyan-900/50 px-3 py-1 rounded-full bg-cyan-950/30">
            v1.5 PRO :: TRỰC TUYẾN
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-700/60 bg-slate-900/40 text-[10px] font-mono text-blue-400 shadow-sm min-w-[170px] justify-center">
            <Clock size={10} />
            <span className="tracking-wide">{currentTime.toISOString()}</span>
          </div>
          <Sun size={14} className="text-slate-500/80" />
        </div>
      </div>
    </header>
  );
};

const MessageBubble: React.FC<{ message: Message }> = ({ message }) => {
  const isUser = message.role === 'user';
  
  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'} group animate-in fade-in slide-in-from-bottom-2 duration-300`}>
      <div className={`flex max-w-[85%] md:max-w-[75%] gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        
        {/* Avatar */}
        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1 shadow-lg
          ${isUser 
            ? 'bg-slate-700 ring-2 ring-slate-600' 
            : 'bg-cyan-950 border border-cyan-500/30 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
          }`}>
          {isUser ? <User size={14} className="text-slate-300" /> : <Bot size={14} className="text-cyan-400" />}
        </div>

        {/* Content */}
        <div className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}>
          <div className={`rounded-2xl px-5 py-3.5 shadow-sm text-sm leading-relaxed overflow-hidden
            ${isUser 
              ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-tr-sm shadow-blue-500/10' 
              : 'glass-panel text-slate-200 rounded-tl-sm w-full markdown-body border-l-2 border-l-cyan-500/50'
            }`}>
            {isUser ? (
              <p className="whitespace-pre-wrap font-medium">{message.content}</p>
            ) : (
              <ReactMarkdown 
                remarkPlugins={[remarkGfm]}
                components={{
                  table: ({node, ...props}) => <div className="overflow-x-auto my-2 border border-slate-700/50 rounded-lg"><table {...props} className="w-full" /></div>,
                  thead: ({node, ...props}) => <thead {...props} className="bg-slate-800/50 text-cyan-400/90 font-mono text-xs uppercase" />,
                  th: ({node, ...props}) => <th {...props} className="px-4 py-3 text-left" />,
                  td: ({node, ...props}) => <td {...props} className="px-4 py-2 border-t border-slate-700/30" />,
                  code: ({node, inline, className, children, ...props}: any) => {
                    return inline ? (
                      <code className="bg-slate-800/80 px-1.5 py-0.5 rounded text-cyan-300 font-mono text-xs border border-slate-700" {...props}>{children}</code>
                    ) : (
                      <div className="relative group/code my-4">
                         <div className="absolute -top-3 right-2 text-[10px] text-slate-500 bg-slate-900 px-2 py-0.5 rounded border border-slate-800">CODE</div>
                         <code className="block bg-[#0d1117] p-4 rounded-lg overflow-x-auto text-sm font-mono border border-slate-800/50 text-slate-300 shadow-inner" {...props}>
                           {children}
                         </code>
                      </div>
                    );
                  }
                }}
              >
                {message.content}
              </ReactMarkdown>
            )}
          </div>

          {/* Grounding Sources (Search Results) */}
          {!isUser && message.groundingMetadata?.groundingChunks && (
            <div className="flex flex-wrap gap-2 mt-1 px-1 animate-in fade-in duration-500 delay-150">
              {message.groundingMetadata.groundingChunks.map((chunk: any, i: number) => {
                if (chunk.web?.uri) {
                  return (
                    <a 
                      key={i}
                      href={chunk.web.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] flex items-center gap-1.5 bg-slate-900/60 hover:bg-slate-800 text-cyan-400/80 hover:text-cyan-300 border border-cyan-900/30 hover:border-cyan-500/30 px-2.5 py-1 rounded-full transition-all"
                    >
                      <span className="w-1 h-1 rounded-full bg-cyan-500 animate-pulse"></span>
                      {chunk.web.title || new URL(chunk.web.uri).hostname}
                    </a>
                  );
                }
                return null;
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ChatInterface = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'model', 
      content: '### KIẾN TRÚC SƯ SIÊU TRÍ TUỆ OMNI v1.5\n\nHệ thống Trực tuyến. Giao thức Đang hoạt động:\n\n*   **Tình báo Thị trường**: Theo dõi tài sản & biến động thời gian thực.\n*   **Lõi Bảo mật**: Tối ưu hóa mã nguồn chuẩn OWASP.\n*   **Quét sâu**: Mô hình hóa rủi ro tài chính & pháp y tài liệu.\n\nSẵn sàng nhận lệnh. Vui lòng cung cấp nguồn dữ liệu hoặc câu truy vấn.' 
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatSessionRef = useRef<Chat | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const initChat = async () => {
    if (!chatSessionRef.current && process.env.API_KEY) {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      chatSessionRef.current = ai.chats.create({
        model: 'gemini-3-pro-preview',
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingBudget: 2048 } // Increased budget for complex analysis
        }
      });
    }
  };

  useEffect(() => {
    initChat().catch(err => console.error("Initialization Failed:", err));
  }, []);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsLoading(true);

    try {
      if (!chatSessionRef.current) await initChat();
      
      const chat = chatSessionRef.current;
      if (!chat) {
        throw new Error("Kết nối Kênh Bảo mật Thất bại. API_KEY có thể bị thiếu.");
      }

      const result: GenerateContentResponse = await chat.sendMessage({ message: userMsg });
      const responseText = result.text || '';
      const grounding = result.candidates?.[0]?.groundingMetadata;

      setMessages(prev => [...prev, { 
        role: 'model', 
        content: responseText,
        groundingMetadata: grounding
      }]);
    } catch (error: any) {
      console.error(error);
      setMessages(prev => [...prev, { 
        role: 'model', 
        content: `**CẢNH BÁO HỆ THỐNG**: Giao thức Thực thi bị Gián đoạn.\n\nTruy vết Lỗi: \`${error.message || 'Tín hiệu Không xác định'}\`\n\nVui lòng kiểm tra tính toàn vẹn mạng và thử lại.` 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full w-full">
      <OmniHeader />

      {/* Main Chat Area */}
      <div className="flex-1 overflow-y-auto glass-panel rounded-2xl p-4 mb-4 relative scroll-smooth custom-scrollbar">
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_50%,rgba(56,189,248,0.02),transparent_60%)]"></div>
        
        {messages.map((msg, idx) => (
          <MessageBubble key={idx} message={msg} />
        ))}
        
        {isLoading && (
          <div className="flex w-full mb-6 justify-start animate-pulse">
            <div className="flex max-w-[75%] gap-3">
              <div className="w-8 h-8 rounded-full bg-cyan-950 border border-cyan-500/30 flex items-center justify-center">
                <Bot size={14} className="text-cyan-400" />
              </div>
              <div className="glass-panel px-5 py-3 rounded-2xl rounded-tl-sm flex items-center gap-3 border border-cyan-500/20">
                <RefreshCw className="animate-spin text-cyan-400" size={16} />
                <span className="text-xs text-cyan-300/80 font-mono tracking-wider">ĐANG PHÂN TÍCH DÒNG DỮ LIỆU...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="glass-panel rounded-2xl p-2 flex gap-2 items-end border border-white/5 relative z-20">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Thực thi giao thức... (ví dụ: 'Phân tích giá BTC' hoặc 'Tối ưu mã này')"
          className="glass-input w-full rounded-xl px-4 py-3 min-h-[52px] max-h-[150px] resize-none text-sm placeholder-slate-500 focus:ring-1 focus:ring-cyan-500/50 transition-all font-medium bg-slate-900/50"
          rows={1}
        />
        <button
          onClick={handleSend}
          disabled={isLoading || !input.trim()}
          className="h-[52px] w-[52px] flex items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.3)] disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transition-all active:scale-95 shrink-0"
        >
          {isLoading ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          ) : (
            <Send size={20} />
          )}
        </button>
      </div>
    </div>
  );
};

const App = () => {
  return (
    <ErrorBoundary>
      <ChatInterface />
    </ErrorBoundary>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);