import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { assistantAPI } from '../services/api';
import { Mic, MicOff, Send, Bot, Sparkles, Database, Volume2, VolumeX } from 'lucide-react';

const ROUTES = [
  { match: ['overview', 'dashboard', 'home'], path: '/dashboard', label: 'Overview' },
  { match: ['teacher', 'teachers', 'staff list'], path: '/teachers', label: 'Teachers' },
  { match: ['live attendance', 'attendance session', 'session', 'qr code'], path: '/attendance-session', label: 'Live Attendance' },
  { match: ['attendance record', 'records'], path: '/attendance-records', label: 'Attendance Records' },
  { match: ['report', 'reports', 'analytics'], path: '/reports', label: 'Reports' },
  { match: ['settings', 'school settings'], path: '/school-settings', label: 'Settings' },
  { match: ['performance', 'score'], path: '/performance', label: 'Performance' },
  { match: ['leave', 'leave requests'], path: '/leave-requests', label: 'Leave Requests' },
  { match: ['notification', 'notifications'], path: '/notifications', label: 'Notifications' },
  { match: ['emergency', 'alert'], path: '/emergency-alerts', label: 'Emergency Alerts' },
  { match: ['fraud', 'security'], path: '/fraud-detection', label: 'Fraud Detection' },
  { match: ['profile'], path: '/profile', label: 'Profile' },
];

const SUGGESTIONS = [
  'How many teachers are present today?',
  'Who is late today?',
  'Who is absent today?',
  'Who is repeatedly late?',
  'Generate a weekly report',
  'Compare this month to last month',
  'Who has the highest attendance rate?',
  'Show unusual attendance patterns',
  'How many pending approvals are there?',
];

export default function Assistant() {
  const navigate = useNavigate();
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [speakAnswers, setSpeakAnswers] = useState(false);
  const [log, setLog] = useState([
    {
      from: 'assistant',
      text: 'Hello. I answer questions using only the data stored in this attendance system. Ask about present, late or absent teachers, repeated lateness, weekly reports, month comparisons, top attendance or unusual patterns.',
    },
  ]);
  const recognitionRef = useRef(null);
  const speakRef = useRef(false);

  useEffect(() => {
    speakRef.current = speakAnswers;
  }, [speakAnswers]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSupported(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      handleCommand(transcript, true);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    return () => {
      try { recognition.stop(); } catch (error) { /* noop */ }
    };
  }, []);

  const speak = (text) => {
    if (!speakRef.current || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const handleCommand = async (raw, spoken = false) => {
    const command = raw.trim().toLowerCase();
    if (!command || thinking) return;
    setLog(prev => [...prev, { from: 'user', text: raw.trim() }]);

    const navigationRequest = command.includes('open') || command.includes('show page')
      || command.includes('go to') || command.includes('navigate');
    const route = navigationRequest
      ? ROUTES.find(item => item.match.some(keyword => command.includes(keyword)))
      : null;

    if (route) {
      navigate(route.path);
      const text = `Opening ${route.label}.`;
      setLog(prev => [...prev, { from: 'assistant', text }]);
      if (spoken && speakRef.current) speak(text);
      return;
    }

    setThinking(true);
    try {
      const response = await assistantAPI.query(raw.trim());
      const answer = response.data.data?.answer || 'I could not find an answer in the attendance data.';
      setLog(prev => [...prev, { from: 'assistant', text: answer }]);
      if (spoken) speak(answer);
    } catch (error) {
      const message = error.response?.data?.message || 'The assistant could not read attendance data right now.';
      setLog(prev => [...prev, { from: 'assistant', text: message }]);
    } finally {
      setThinking(false);
    }
  };

  const startListening = () => {
    if (!recognitionRef.current) return;
    try {
      window.speechSynthesis?.cancel();
      recognitionRef.current.start();
      setListening(true);
    } catch (error) {
      setListening(false);
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch (error) { /* noop */ }
    setListening(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const value = input;
    setInput('');
    handleCommand(value);
  };

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Smart Attendance AI</h1>
        <p className="page-subtitle">
          Answers are calculated from live attendance records only. The assistant never invents data and never punishes teachers.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="card lg:col-span-2">
          <div className="card-body text-center py-8">
            <div className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center transition-colors ${listening ? 'bg-red-100 animate-pulse' : 'bg-primary-100'}`}>
              <Bot className={`w-12 h-12 ${listening ? 'text-red-600' : 'text-primary-600'}`} />
            </div>
            <p className="text-lg font-semibold text-gray-900 mt-4">
              {listening ? 'Listening...' : thinking ? 'Reading attendance data...' : 'Ask about your attendance'}
            </p>
            <p className="text-sm text-gray-500 mt-1 px-4">
              {supported
                ? 'Use the microphone or type a question below.'
                : 'Voice recognition is not supported in this browser. Type a question instead.'}
            </p>

            {supported && (
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                className={listening ? 'btn-danger mt-6' : 'btn-primary mt-6'}
              >
                {listening ? <MicOff className="w-5 h-5 mr-2" /> : <Mic className="w-5 h-5 mr-2" />}
                {listening ? 'Stop listening' : 'Start listening'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSpeakAnswers(value => !value)}
              className={`mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                speakAnswers
                  ? 'border-primary-200 bg-primary-50 text-primary-700'
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {speakAnswers ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              {speakAnswers ? 'Spoken answers on' : 'Spoken answers off'}
            </button>

            <div className="mt-6 mx-4 p-3 rounded-lg bg-secondary-50 border border-secondary-100 text-xs text-secondary-800 flex items-start gap-2 text-left">
              <Database className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>Every answer is generated from the MongoDB attendance database at the moment you ask.</span>
            </div>
          </div>
        </div>

        <div className="card lg:col-span-3">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-accent-600" />
              Ask one of these
            </h3>
            <p className="text-sm text-gray-500 mt-0.5">Real questions the headteacher dashboard can answer.</p>
          </div>
          <div className="card-body grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SUGGESTIONS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => handleCommand(example)}
                disabled={thinking}
                className="text-left px-3 py-2 rounded-lg bg-gray-50 text-sm text-gray-700 hover:bg-primary-50 hover:text-primary-700 transition-colors disabled:opacity-60"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-gray-900">Conversation</h3>
        </div>
        <div className="card-body space-y-3 max-h-96 overflow-y-auto">
          {log.map((entry, index) => (
            <div key={index} className={`flex ${entry.from === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                entry.from === 'user' ? 'bg-primary-700 text-white' : 'bg-gray-100 text-gray-800'
              }`}>
                {entry.text}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="px-4 py-2.5 rounded-2xl bg-gray-100 text-sm text-gray-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:120ms]" />
                <span className="w-2 h-2 rounded-full bg-gray-400 animate-bounce [animation-delay:240ms]" />
              </div>
            </div>
          )}
        </div>
        <form onSubmit={handleSubmit} className="p-4 border-t border-gray-100 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="input flex-1"
            placeholder="Ask about attendance, lateness, reports..."
          />
          <button type="submit" className="btn-primary" disabled={!input.trim() || thinking}>
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
