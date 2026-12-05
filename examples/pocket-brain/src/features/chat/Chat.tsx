import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat, useMLCEngine, useWebGPUSupport } from "runinbrowser-ai";
import type { MLCModelIdLike } from "runinbrowser-ai";
import {
  buildGroupedModelsFromMLC,
  customModels,
  modelSupportsThinkingToggle,
  modelSupportsTools,
} from "../../config/models";
import { ChatHeader } from "./components/ChatHeader";
import { ChatArea } from "./components/ChatArea";
import { Sidebar } from "./components/Sidebar";
import { WebGPUModal } from "./modals/WebGPUModal";
import { ChatSettingsModal } from "./modals/ChatSettingsModal";
import { SupportModal } from "./modals/SupportModal";
import { FAQModal } from "./modals/FAQModal";
import { useConversations } from "./hooks/useConversations";
import { usePersistentState } from "../shared/hooks/usePersistentState";
import { builtinTools, TOOL_SUGGESTIONS } from "./tools/builtinTools";
import styles from "./Chat.module.css";

const DEFAULT_MODEL: MLCModelIdLike = "SmolLM2-135M-Instruct-q0f16-MLC";
const DEFAULT_SYSTEM_PROMPT = "You are a helpful assistant.";
const DESKTOP_SIDEBAR_QUERY = "(min-width: 901px)";

function isWebGPUError(error: Error): boolean {
  const errorMessage = error.message.toLowerCase();
  return (
    errorMessage.includes("webgpu") ||
    errorMessage.includes("webgpunotavailable") ||
    error.name === "WebGPUNotAvailableError"
  );
}

export default function ChatInterface() {
  const { groups: hierarchicalGroups, modelIdMap } = useMemo(() => buildGroupedModelsFromMLC(), []);

  // Settings survive reloads
  const [storedModel, setSelectedModel] = usePersistentState<MLCModelIdLike>(
    "pocket-brain:model",
    DEFAULT_MODEL,
  );
  const [temperature, setTemperature] = usePersistentState("pocket-brain:temperature", 0.6);
  const [useWebWorker, setUseWebWorker] = usePersistentState("pocket-brain:web-worker", true);
  const [toolsEnabled, setToolsEnabled] = usePersistentState("pocket-brain:tools", true);
  const [thinkingEnabled, setThinkingEnabled] = usePersistentState("pocket-brain:thinking", true);
  const [systemPrompt, setSystemPrompt] = usePersistentState(
    "pocket-brain:system-prompt",
    DEFAULT_SYSTEM_PROMPT,
  );

  // A stored model can disappear when the model catalog changes between releases
  const selectedModel = storedModel in modelIdMap ? storedModel : DEFAULT_MODEL;

  const isWebGPUSupported = useWebGPUSupport();
  const [showWebGPUModal, setShowWebGPUModal] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [isFAQOpen, setIsFAQOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(
    () => window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches,
  );
  const [loadingText, setLoadingText] = useState<string>("");

  const { engine, isLoading, progress, error, loadModel, clearCache, cachedModels } = useMLCEngine({
    // No modelId - lazy load on first message
    customModels,
    useWorker: useWebWorker,
    onProgress: (progressInfo) => {
      if (typeof progressInfo.text === "string") {
        setLoadingText(progressInfo.text);
      }
    },
    onError: (error) => {
      // Automatically show WebGPU modal if error is WebGPU-related
      if (isWebGPUError(error)) {
        setShowWebGPUModal(true);
      }
    },
  });

  const toolsSupported = modelSupportsTools(selectedModel);
  const thinkingSupported = modelSupportsThinkingToggle(selectedModel);
  const toolsActive = toolsSupported && toolsEnabled;

  const generationOptions = useMemo(
    () => ({
      temperature,
      ...(thinkingSupported && !thinkingEnabled && { extra_body: { enable_thinking: false } }),
    }),
    [temperature, thinkingSupported, thinkingEnabled],
  );

  const {
    messages,
    isStreaming,
    error: chatError,
    send,
    stop,
    regenerate,
    setMessages,
  } = useChat({
    engine,
    systemPrompt,
    generationOptions,
    ...(toolsActive && { tools: builtinTools }),
  });

  // --- Conversations ---------------------------------------------------------------------------
  const {
    conversations,
    activeId,
    setActiveId,
    saveMessages,
    deleteConversation,
    clearAll: clearConversations,
  } = useConversations();
  /** ID the current chat is (or will be) saved under. */
  const conversationIdRef = useRef<string>(crypto.randomUUID());

  // Save once a turn has finished rather than on every streamed token
  useEffect(() => {
    if (isStreaming || messages.length === 0) return;
    saveMessages(conversationIdRef.current, messages);
    setActiveId(conversationIdRef.current);
  }, [messages, isStreaming, saveMessages, setActiveId]);

  const closeSidebarOnMobile = useCallback(() => {
    if (!window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches) setIsSidebarOpen(false);
  }, []);

  const handleNewChat = useCallback(() => {
    conversationIdRef.current = crypto.randomUUID();
    setActiveId(null);
    setMessages([]);
    closeSidebarOnMobile();
  }, [setActiveId, setMessages, closeSidebarOnMobile]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      const conversation = conversations.find((c) => c.id === id);
      if (!conversation) return;
      conversationIdRef.current = id;
      setActiveId(id);
      setMessages(conversation.messages);
      closeSidebarOnMobile();
    },
    [conversations, setActiveId, setMessages, closeSidebarOnMobile],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === conversationIdRef.current) {
        conversationIdRef.current = crypto.randomUUID();
        setMessages([]);
      }
      deleteConversation(id);
    },
    [deleteConversation, setMessages],
  );

  // --- Model loading ---------------------------------------------------------------------------
  /** Make sure the selected model is the one loaded. Loads (or swaps) it if needed. */
  const ensureModelLoaded = useCallback(async (): Promise<boolean> => {
    if (engine.isLoading) return false;
    if (engine.isReady && engine.currentModelId === selectedModel) return true;

    try {
      setLoadingText("Starting model load…");
      await loadModel(selectedModel, { useWorker: useWebWorker });
      return true;
    } catch (error) {
      console.error("Failed to load model:", error);
      return false;
    }
  }, [engine, loadModel, selectedModel, useWebWorker]);

  // Cached models come directly from useMLCEngine
  const cachedModelIds = useMemo(() => new Set<string>(cachedModels), [cachedModels]);
  const getCachedModels = useCallback(() => Promise.resolve([...cachedModels]), [cachedModels]);

  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      await clearCache();
    } finally {
      setClearingCache(false);
    }
  };

  const handleClearAllData = async () => {
    try {
      setClearingCache(true);
      if (caches?.keys) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      localStorage.clear();
      sessionStorage.clear();
      clearConversations();
      conversationIdRef.current = crypto.randomUUID();
      setMessages([]);
    } catch (e) {
      console.error("Error clearing all data:", e);
    } finally {
      setClearingCache(false);
    }
  };

  // --- Sending ---------------------------------------------------------------------------------
  const [input, setInput] = useState("");

  const sendText = async (text: string): Promise<boolean> => {
    if (!isWebGPUSupported) {
      setShowWebGPUModal(true);
      return false;
    }
    if (!(await ensureModelLoaded())) return false;
    void send(text);
    return true;
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput("");
    // Put the text back if the model could not be loaded, so nothing typed is lost
    if (!(await sendText(text))) setInput(text);
  };

  const handleSuggestedActionSelect = async (text: string) => {
    await sendText(text);
  };

  const handleRegenerate = async () => {
    if (await ensureModelLoaded()) regenerate();
  };

  const currentModelName = modelIdMap[selectedModel] || selectedModel;

  return (
    <div className={styles.chatRoot}>
      <Sidebar
        open={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelectConversation}
        onNewChat={handleNewChat}
        onDelete={handleDeleteConversation}
      />

      <div className={styles.chatColumn}>
        <ChatHeader
          onSettingsClick={() => setIsSettingsOpen(true)}
          onSupportClick={() => setIsSupportOpen(true)}
          onFAQClick={() => setIsFAQOpen(true)}
          onMenuClick={() => setIsSidebarOpen((open) => !open)}
          onNewChatClick={handleNewChat}
        />

        <main className={styles.main}>
          <ChatArea
            messages={messages}
            isStreaming={isStreaming}
            chatError={chatError}
            input={input}
            onInputChange={setInput}
            onSend={handleSend}
            onStop={stop}
            onRegenerate={() => void handleRegenerate()}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            hierarchicalGroups={hierarchicalGroups}
            modelIdMap={modelIdMap}
            cachedModelIds={cachedModelIds}
            loadingCachedModels={false}
            getCachedModels={getCachedModels}
            isWebGPUSupported={isWebGPUSupported}
            onWebGPUModalOpen={() => setShowWebGPUModal(true)}
            loading={isLoading}
            loadingProgress={progress}
            loadingText={loadingText}
            loadError={error}
            currentModelName={currentModelName}
            onRetryLoad={error ? () => void ensureModelLoaded() : undefined}
            onSuggestedActionSelect={handleSuggestedActionSelect}
            suggestions={toolsActive ? TOOL_SUGGESTIONS : undefined}
            toolsSupported={toolsSupported}
            toolsEnabled={toolsEnabled}
            onToolsToggle={setToolsEnabled}
            thinkingSupported={thinkingSupported}
            thinkingEnabled={thinkingEnabled}
            onThinkingToggle={setThinkingEnabled}
          />
        </main>
      </div>

      <WebGPUModal open={showWebGPUModal} onOpenChange={setShowWebGPUModal} />

      <ChatSettingsModal
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        temperature={temperature}
        onTemperatureChange={setTemperature}
        useWebWorker={useWebWorker}
        onWebWorkerChange={setUseWebWorker}
        toolsSupported={toolsSupported}
        toolsEnabled={toolsEnabled}
        onToolsChange={setToolsEnabled}
        thinkingSupported={thinkingSupported}
        thinkingEnabled={thinkingEnabled}
        onThinkingChange={setThinkingEnabled}
        systemPrompt={systemPrompt}
        onSystemPromptChange={setSystemPrompt}
        defaultSystemPrompt={DEFAULT_SYSTEM_PROMPT}
        hierarchicalGroups={hierarchicalGroups}
        modelIdMap={modelIdMap}
        cachedModelIds={cachedModelIds}
        loadingCachedModels={false}
        getCachedModels={getCachedModels}
        onClearCache={handleClearCache}
        onClearAllData={handleClearAllData}
        clearingCache={clearingCache}
      />

      <SupportModal open={isSupportOpen} onOpenChange={setIsSupportOpen} />
      <FAQModal open={isFAQOpen} onOpenChange={setIsFAQOpen} />
    </div>
  );
}
