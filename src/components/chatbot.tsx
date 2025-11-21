'use client';

import { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BotIcon, UserIcon } from '@/components/ui/icons';
import { generateResponseWithContext } from '@/ai/chatbot/chat';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

// Minimal type-safe access for browser Speech APIs (avoid TS errors)
type MaybeSpeechRecognition = any;

export function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);

  const pathname = usePathname();
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Speech recognition reference
  const recognitionRef = useRef<MaybeSpeechRecognition | null>(null);

  // Initialize SpeechRecognition once on mount (if supported)
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      recognitionRef.current = null;
      return;
    }

    const rec: MaybeSpeechRecognition = new SpeechRecognition();
    rec.lang = 'en-US'; // change if you want different default
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false; // stop automatically when user pauses

    let interimTranscript = '';

    rec.onstart = () => {
      setIsListening(true);
      interimTranscript = '';
    };

    rec.onerror = (e: any) => {
      console.error('Speech recognition error', e);
      setIsListening(false);
    };

    rec.onend = () => {
      setIsListening(false);
    };

    rec.onresult = (event: SpeechRecognitionEvent) => {
      // Build transcript from results
      let finalTranscript = '';
      interimTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const res = event.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) finalTranscript += transcript;
        else interimTranscript += transcript;
      }

      // If final, append to input; otherwise show interim text (don't persist interim)
      setInput((prev) => {
        if (finalTranscript) {
          // If previous input had text, append a space then final transcript
          const base = prev.trim() === '' ? '' : prev.trim() + ' ';
          return (base + finalTranscript).trim();
        }
        // show interim appended to previous base but don't mutate underlying base permanently
        // We don't persist the interim in state; we display it temporarily by returning it
        // (this means the value will show interim — acceptable UX for many apps).
        return interimTranscript ? (prev.trim() + ' ' + interimTranscript).trim() : prev;
      });
    };

    recognitionRef.current = rec;

    return () => {
      try {
        rec.stop?.();
      } catch (e) {}
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: scrollAreaRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  // Format response HTML (you had this)
  const formatResponse = (text: string) => {
    const boldedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    const withLineBreaks = boldedText.replace(/\n/g, '<br />');
    const withLinks = withLineBreaks.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:underline">$1</a>');
    return withLinks;
  };

  // Text-to-speech util
  const speakText = (txt: string) => {
    if (!('speechSynthesis' in window)) {
      console.warn('SpeechSynthesis not supported in this browser.');
      return;
    }

    // Cancel previous utterances to avoid overlap
    window.speechSynthesis.cancel();

    const utter = new SpeechSynthesisUtterance(txt);
    // Optionally change voice/pitch/rate:
    // utter.pitch = 1;
    // utter.rate = 1;
    // Choose voice logic can be added here if desired

    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utter);
  };

  const toggleListening = () => {
    const rec = recognitionRef.current;
    if (!rec) {
      alert('Speech recognition is not supported in this browser. Use Chrome or Edge on desktop/mobile.');
      return;
    }

    if (isListening) {
      try { rec.stop(); } catch (e) { console.warn(e); }
      setIsListening(false);
    } else {
      try {
        // If there's existing text in input, keep it and append new spoken text
        rec.start();
      } catch (e) {
        console.error('Could not start speech recognition', e);
        alert('Could not start speech recognition. Check microphone permissions.');
      }
    }
  };

  const handleSend = async () => {
    if (input.trim() === '') return;

    const userMessage: Message = { role: 'user', content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await generateResponseWithContext({ userInput: input, conversationHistory: newMessages });
      const botMessage: Message = { role: 'assistant', content: response.response };
      setMessages((prev) => {
        const updated = [...prev, botMessage];
        // Speak the bot reply if autoSpeak is enabled
        if (autoSpeak && botMessage.content) {
          speakText(botMessage.content);
        }
        return updated;
      });
    } catch (error) {
      console.error('Chatbot error:', error);
      const errorMessage: Message = {
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment.",
      };
      setMessages((prev) => [...prev, errorMessage]);
      if (autoSpeak) speakText(errorMessage.content);
    } finally {
      setIsLoading(false);
    }
  };

  // Replay last bot message
  const replayLastBotMessage = () => {
    const lastBot = [...messages].reverse().find((m) => m.role === 'assistant');
    if (lastBot?.content) speakText(lastBot.content);
    else alert('No bot message to speak.');
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="fixed bottom-4 right-4 z-50 h-14 w-14 rounded-full shadow-lg">
          <BotIcon className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent className="sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Artisan Assistant</SheetTitle>
        </SheetHeader>
        <div className="flex h-full flex-col py-4">
          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            <div className="space-y-6">
              {messages.map((msg, index) => (
                <div key={index} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'assistant' && <BotIcon className="h-6 w-6 flex-shrink-0" />}
                  <div className={`max-w-xs rounded-lg px-4 py-3 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                    {msg.role === 'assistant' ? (
                      <div dangerouslySetInnerHTML={{ __html: formatResponse(msg.content) }} />
                    ) : (
                      msg.content
                    )}
                  </div>
                  {msg.role === 'user' && <UserIcon className="h-6 w-6 flex-shrink-0" />}
                </div>
              ))}
              {isLoading && (
                <div className="flex items-start gap-4">
                  <BotIcon className="h-6 w-6 flex-shrink-0" />
                  <div className="max-w-xs rounded-lg bg-muted px-4 py-3">
                    Thinking...
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
          <div className="border-t p-4">
            <div className="flex items-center space-x-2">
              {/* Mic button */}
              <Button
                onClick={toggleListening}
                disabled={isLoading}
                className={`h-10 w-10 rounded-full ${isListening ? 'bg-red-100' : ''}`}
                aria-pressed={isListening}
                title={isListening ? 'Stop recording' : 'Start voice input'}
              >
                {/* Simple mic SVG */}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect x="9" y="2" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M19 11a7 7 0 01-14 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M12 21v-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </Button>

              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask about the site..."
                disabled={isLoading}
              />

              <Button onClick={handleSend} disabled={isLoading}>
                Send
              </Button>

              {/* Replay last bot response */}
              <Button onClick={replayLastBotMessage} disabled={isSpeaking || isLoading} title="Replay last bot message">
                🔊
              </Button>

              {/* Auto-speak toggle (simple checkbox-style) */}
              <label className="flex items-center gap-1 text-sm ml-2">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Auto-speak</span>
              </label>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
