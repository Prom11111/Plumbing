import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { Send, Copy, ExternalLink, Bot, ArrowLeft, RotateCcw } from 'lucide-react';

const Workspace = () => {
  const { slug } = useParams();
  const [project, setProject] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState('chat'); // 'chat' or 'build'
  const [brain, setBrain] = useState('gemini'); // 'gemini' or 'openai'
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const chatContainerRef = useRef(null);

  useEffect(() => {
    fetchProjectData();
    fetchChatHistory();
  }, [slug]);

  const fetchProjectData = async () => {
    try {
      const res = await axios.get(`/api/projects/${slug}`);
      setProject(res.data);
      if (res.data.preferred_brain) setBrain(res.data.preferred_brain);
    } catch (err) {
      console.error("Failed to load project", err);
    }
  };

  const fetchChatHistory = async () => {
    try {
      const res = await axios.get(`/api/chat/${slug}`);
      setChatHistory(res.data);
    } catch (err) {
      console.error("Failed to load chat history", err);
    }
  };

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = { role: 'user', content: input, mode, timestamp: new Date().toISOString() };
    setChatHistory(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await axios.post('/api/chat', {
        slug,
        provider: brain,
        mode,
        content: userMsg.content
      });

      const aiMsg = { role: 'ai', content: res.data.response, mode, timestamp: new Date().toISOString() };
      setChatHistory(prev => [...prev, aiMsg]);

      if (mode === 'build') {
        // Refresh project data to get updated content
        fetchProjectData();
        showToast('Code updated & saved!');
      }
    } catch (err) {
      console.error(err);
      setChatHistory(prev => [...prev, { role: 'ai', content: 'Error: ' + (err.response?.data?.error || err.message), timestamp: new Date().toISOString() }]);
      showToast('Error processing request', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = async () => {
    try {
        const res = await axios.post(`/api/projects/${slug}/undo`);
        if (res.data.html_content) {
            setProject(prev => ({ ...prev, html_content: res.data.html_content }));
            showToast('Changes undone!');
        } else {
            // Should be covered by catch or 400 error handling
            setProject(prev => ({ ...prev, html_content: '<!-- New Project -->' }));
            showToast('Reset to initial state!');
        }
    } catch (err) {
        showToast(err.response?.data?.error || 'Nothing to undo', 'error');
    }
  };

  const copyPublicLink = () => {
    const url = `${window.location.origin}/v/${slug}`;
    navigator.clipboard.writeText(url);
    showToast('Public link copied to clipboard!');
  };

  const handleBrainSwitch = (newBrain) => {
      setBrain(newBrain);
      showToast(`Switched to ${newBrain === 'gemini' ? 'Gemini' : 'OpenAI'}`);
      // Ideally save preference via API here too
  };

  if (!project) return <div className="p-8">Loading workspace...</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] relative">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-4 right-4 px-4 py-2 rounded shadow-lg text-white z-50 transition-opacity ${toast.type === 'error' ? 'bg-red-500' : 'bg-green-600'}`}>
            {toast.message}
        </div>
      )}

      {/* Workspace Header */}
      <header className="bg-white border-b px-6 py-3 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-4">
          <Link to="/dashboard" className="text-gray-500 hover:text-gray-700">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="font-bold text-lg text-gray-800">{project.slug}</h1>
            <p className="text-xs text-gray-500">Telegram ID: {project.telegram_id || 'Not set'}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Brain Toggle */}
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => handleBrainSwitch('gemini')}
              className={`px-3 py-1 text-sm rounded-md transition ${brain === 'gemini' ? 'bg-white shadow text-blue-600 font-medium' : 'text-gray-500'}`}
            >
              ♊ Gemini
            </button>
            <button
              onClick={() => handleBrainSwitch('openai')}
              className={`px-3 py-1 text-sm rounded-md transition ${brain === 'openai' ? 'bg-white shadow text-green-600 font-medium' : 'text-gray-500'}`}
            >
              🤖 OpenAI
            </button>
          </div>

          {/* Mode Toggle */}
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setMode('chat')}
              className={`px-3 py-1 text-sm rounded-md transition ${mode === 'chat' ? 'bg-white shadow text-purple-600 font-medium' : 'text-gray-500'}`}
            >
              🗨️ Chat Mode
            </button>
            <button
              onClick={() => setMode('build')}
              className={`px-3 py-1 text-sm rounded-md transition ${mode === 'build' ? 'bg-white shadow text-orange-600 font-medium' : 'text-gray-500'}`}
            >
              🛠️ Build Mode
            </button>
          </div>

          <div className="h-6 w-px bg-gray-300 mx-2"></div>

          <button onClick={handleUndo} className="text-gray-600 hover:text-blue-600" title="Undo Changes">
            <RotateCcw size={20} />
          </button>
          <button onClick={copyPublicLink} className="text-gray-600 hover:text-blue-600" title="Copy Public Link">
            <Copy size={20} />
          </button>
          <a href={`/v/${slug}`} target="_blank" rel="noopener noreferrer" className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm flex items-center gap-2 hover:bg-blue-700">
            <ExternalLink size={16} /> Open Live Preview
          </a>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel: Chat Interface */}
        <div className="w-1/3 min-w-[300px] border-r bg-gray-50 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-4" ref={chatContainerRef}>
            {chatHistory.length === 0 && (
              <div className="text-center text-gray-400 mt-10">
                <Bot size={48} className="mx-auto mb-2 opacity-50" />
                <p>Start a conversation with the Architect.</p>
              </div>
            )}
            {chatHistory.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-lg p-3 ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none'
                    : 'bg-white border shadow-sm rounded-bl-none text-gray-800'
                }`}>
                  <div className="text-xs opacity-70 mb-1 flex justify-between gap-2">
                    <span className="font-bold">{msg.role === 'user' ? 'You' : 'Architect'}</span>
                    <span>{msg.mode === 'build' ? '🛠️' : '🗨️'}</span>
                  </div>
                  <div className="whitespace-pre-wrap text-sm">{msg.content}</div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border shadow-sm rounded-lg p-3 rounded-bl-none">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150"></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-4 bg-white border-t">
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={mode === 'chat' ? "Ask for advice..." : "Describe what to build..."}
                className="flex-1 border rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className={`p-2 rounded-lg text-white ${loading || !input.trim() ? 'bg-gray-400' : 'bg-blue-600 hover:bg-blue-700'}`}
              >
                <Send size={20} />
              </button>
            </form>
          </div>
        </div>

        {/* Right Panel: Live Preview */}
        <div className="flex-1 bg-gray-200 flex flex-col relative">
          <div className="absolute top-0 right-0 left-0 bg-gray-100 border-b px-4 py-2 text-xs text-gray-500 flex justify-between">
            <span>Live Preview</span>
            <span>{new Date(project.last_updated || Date.now()).toLocaleString()}</span>
          </div>
          <div className="flex-1 p-4 pt-10 h-full">
            <div className="bg-white w-full h-full shadow-lg rounded-lg overflow-hidden border">
              <iframe
                title="Live Preview"
                srcDoc={project.html_content}
                className="w-full h-full border-0"
                sandbox="allow-scripts"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Workspace;
