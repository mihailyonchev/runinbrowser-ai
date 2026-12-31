import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { prebuiltAppConfig, useChat, useMLCEngine, useWebGPUSupport } from "runinbrowser-ai";
import type { ChatMessage, MLCModelIdLike } from "runinbrowser-ai";
import {
  BOTPSY_DEFAULT_MODEL_ID,
  buildGroupedModelsFromMLC,
  customModels,
  getBaseModelName,
  modelSupportsThinkingToggle,
  modelSupportsTools,
} from "../../config/models";
import { estimateDownloadMB, getModelRatings } from "../../config/models/ratings";
import { detectF16Support } from "../../config/models/recommend";
import { ChatHeader } from "./components/ChatHeader";
import type { ModelStatus } from "./components/ChatHeader";
import { ChatArea } from "./components/ChatArea";
import type { ContextUsage } from "./components/ChatArea";
import type { ModelUpgrade } from "./components/DocumentShelf/DocumentShelf";
import { Sidebar } from "./components/Sidebar";
import { CommandPalette } from "./components/CommandPalette/CommandPalette";
import type { PaletteCommand } from "./components/CommandPalette/CommandPalette";
import { Toaster } from "./components/Toaster/Toaster";
import { WebGPUModal } from "./modals/WebGPUModal";
import { ChatSettingsModal } from "./modals/ChatSettingsModal";
import { SupportModal } from "./modals/SupportModal";
import { FAQModal } from "./modals/FAQModal";
import { useConversations } from "./hooks/useConversations";
import { useDocuments } from "./hooks/useDocuments";
import { compactAnswered, buildPrompt, getPassages, getQuestion } from "./documents/prompt";
import { createSampleFile } from "./documents/sample";
import { findPassages } from "./documents/search";
import { pruneDocuments } from "./documents/storage";
import { usePersistentState } from "../shared/hooks/usePersistentState";
import {
  isAppCache,
  offlineAppStore,
  requestPersistentStorage,
} from "../shared/offline/offlineApp";
import { useTheme } from "../../contexts/useTheme";
import {
  builtinTools,
  CHAT_SUGGESTIONS,
  DOCUMENT_SUGGESTIONS,
  TOOL_SUGGESTIONS,
} from "./tools/builtinTools";
import { showToast } from "./stores/toasts";
import { conversationToMarkdown, downloadTextFile, toFilename } from "./utils/exportChat";
import {
  ChatIcon,
  DownloadIcon,
  HelpCircleIcon,
  LightbulbIcon,
  MoonIcon,
  NewChatIcon,
  SettingsIcon,
  SidebarIcon,
  StopIcon,
  SunIcon,
  WrenchIcon,
} from "~assets/icons";
import styles from "./Chat.module.css";

const DEFAULT_MODEL: MLCModelIdLike = "SmolLM2-135M-Instruct-q0f16-MLC";
const DEFAULT_SYSTEM_PROMPT = "You are a helpful assistant.";
const DESKTOP_SIDEBAR_QUERY = "(min-width: 901px)";

const DEFAULT_CONTEXT_WINDOW = 4096;

/** The support prompt appears once, after this many replies on this device. */
const SUPPORT_PROMPT_AFTER_REPLIES = 2;
const SUPPORT_PROMPT_DELAY_MS = 1500;
const REPLY_COUNT_KEY = "pocket-brain:reply-count";
const SUPPORT_PROMPT_SHOWN_KEY = "pocket-brain:support-prompt-shown";

/** Size of the model's context window in tokens, from its WebLLM record. */
function getContextWindow(modelId: string): number {
  const record =
    customModels.find((m) => m.model_id === modelId) ??
    prebuiltAppConfig.model_list.find((m) => m.model_id === modelId);
  return record?.overrides?.context_window_size ?? DEFAULT_CONTEXT_WINDOW;
}

/** Average for English text with the tokenizers these models use. */
const CHARS_PER_TOKEN = 3.6;

/** Share of the context window that passages from attached files may take. */
const PASSAGES_SHARE = 0.2;
const MAX_PASSAGES_CHARS = 9000;
/** Answers from a file should stick to it, whatever the creativity setting is. */
const DOCUMENT_MAX_TEMPERATURE = 0.1;
/** Smaller models (in billions of parameters) rarely answer correctly from a document. */
const MIN_DOCUMENT_MODEL_B = 0.6;

interface UsageLike {
  prompt_tokens?: number;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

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
  const [disabledToolNames, setDisabledToolNames] = usePersistentState<string[]>(
    "pocket-brain:disabled-tools",
    [],
  );
  const { resolvedTheme, setTheme } = useTheme();
  const { isSaved: isAppSaved } = offlineAppStore.use();

  // A stored model can disappear when the model catalog changes between releases
  const selectedModel = storedModel in modelIdMap ? storedModel : DEFAULT_MODEL;

  const isWebGPUSupported = useWebGPUSupport();
  const [showWebGPUModal, setShowWebGPUModal] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [supportVariant, setSupportVariant] = useState<"default" | "prompt">("default");
  const [isFAQOpen, setIsFAQOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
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
  const disabledTools = useMemo(() => new Set(disabledToolNames), [disabledToolNames]);
  const activeTools = useMemo(
    () => builtinTools.filter((tool) => !disabledTools.has(tool.name)),
    [disabledTools],
  );
  /** ID the current chat is (or will be) saved under. */
  const conversationIdRef = useRef<string>(crypto.randomUUID());
  const {
    documents,
    reading: readingDocuments,
    addFiles,
    removeDocument,
    openConversation: openDocuments,
    forgetConversation: forgetDocuments,
    clearDocuments,
  } = useDocuments(conversationIdRef.current);

  const hasDocuments = documents.length > 0;
  // With a file attached, small models call random tools instead of reading, and the tool
  // definitions take up context the passages need
  const toolsPaused = toolsSupported && toolsEnabled && hasDocuments;
  const toolsActive = toolsSupported && toolsEnabled && activeTools.length > 0 && !hasDocuments;

  const handleToggleTool = (name: string) => {
    setDisabledToolNames(
      disabledTools.has(name)
        ? disabledToolNames.filter((n) => n !== name)
        : [...disabledToolNames, name],
    );
  };

  const generationOptions = useMemo(
    () => ({
      temperature: hasDocuments ? Math.min(temperature, DOCUMENT_MAX_TEMPERATURE) : temperature,
      ...(thinkingSupported && !thinkingEnabled && { extra_body: { enable_thinking: false } }),
    }),
    [temperature, hasDocuments, thinkingSupported, thinkingEnabled],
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
    ...(toolsActive && { tools: activeTools }),
  });

  // --- Conversations ---------------------------------------------------------------------------
  const {
    conversations,
    activeId,
    setActiveId,
    saveMessages,
    deleteConversation,
    renameConversation,
    togglePinned,
    clearAll: clearConversations,
  } = useConversations();

  useEffect(() => {
    void pruneDocuments(new Set(conversations.map((c) => c.id))).catch(() => undefined);
    // Once per visit is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save once a turn has finished rather than on every streamed token
  useEffect(() => {
    if (isStreaming || messages.length === 0) return;
    saveMessages(conversationIdRef.current, messages);
    setActiveId(conversationIdRef.current);
  }, [messages, isStreaming, saveMessages, setActiveId]);

  // One-time support prompt: count finished replies, and ask once after the second
  const wasStreamingRef = useRef(false);
  useEffect(() => {
    const finished = wasStreamingRef.current && !isStreaming;
    wasStreamingRef.current = isStreaming;
    if (!finished || chatError) return;
    const last = messages[messages.length - 1];
    if (last?.role !== "assistant" || !last.content) return;

    try {
      if (localStorage.getItem(SUPPORT_PROMPT_SHOWN_KEY)) return;
      const count = Number(localStorage.getItem(REPLY_COUNT_KEY) ?? 0) + 1;
      localStorage.setItem(REPLY_COUNT_KEY, String(count));
      if (count < SUPPORT_PROMPT_AFTER_REPLIES) return;
      localStorage.setItem(SUPPORT_PROMPT_SHOWN_KEY, "1");
      // Give them a moment to read the answer first, and never stack on another dialog
      // The timer is not cleared on re-render, or the next state change would cancel it
      window.setTimeout(() => {
        if (document.querySelector('[role="dialog"]')) return;
        setSupportVariant("prompt");
        setIsSupportOpen(true);
      }, SUPPORT_PROMPT_DELAY_MS);
    } catch {
      // Storage unavailable: skip the prompt rather than show it every time
    }
  }, [isStreaming, messages, chatError]);

  const closeSidebarOnMobile = useCallback(() => {
    if (!window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches) setIsSidebarOpen(false);
  }, []);

  const handleNewChat = useCallback(() => {
    conversationIdRef.current = crypto.randomUUID();
    setActiveId(null);
    setMessages([]);
    void openDocuments(conversationIdRef.current);
    closeSidebarOnMobile();
    composerRef.current?.focus();
  }, [setActiveId, setMessages, openDocuments, closeSidebarOnMobile]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      const conversation = conversations.find((c) => c.id === id);
      if (!conversation) return;
      conversationIdRef.current = id;
      setActiveId(id);
      setMessages(conversation.messages);
      void openDocuments(id);
      closeSidebarOnMobile();
    },
    [conversations, setActiveId, setMessages, openDocuments, closeSidebarOnMobile],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === conversationIdRef.current) {
        conversationIdRef.current = crypto.randomUUID();
        setMessages([]);
        void openDocuments(conversationIdRef.current);
      }
      deleteConversation(id);
      forgetDocuments(id);
    },
    [deleteConversation, setMessages, openDocuments, forgetDocuments],
  );

  const handleExport = useCallback(
    (id?: string) => {
      const conversation = conversations.find((c) => c.id === (id ?? conversationIdRef.current));
      const toExport = id ? (conversation?.messages ?? []) : messages;
      if (toExport.length === 0) return;
      const title = conversation?.title ?? "Pocket Brain chat";
      downloadTextFile(toFilename(title), conversationToMarkdown(title, toExport));
      showToast("Chat exported as Markdown", "success");
    },
    [conversations, messages],
  );

  // --- Model loading ---------------------------------------------------------------------------
  /** Make sure the selected model is the one loaded. Loads (or swaps) it if needed. */
  const ensureModelLoaded = useCallback(async (): Promise<boolean> => {
    if (engine.isLoading) return false;
    if (engine.isReady && engine.currentModelId === selectedModel) return true;

    try {
      setLoadingText("Starting model load…");
      await loadModel(selectedModel, { useWorker: useWebWorker });
      requestPersistentStorage();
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
        // The saved app is not user data, and without it the site stops opening offline
        await Promise.all(keys.filter((k) => !isAppCache(k)).map((k) => caches.delete(k)));
      }
      localStorage.clear();
      sessionStorage.clear();
      clearConversations();
      await clearDocuments();
      conversationIdRef.current = crypto.randomUUID();
      setMessages([]);
      void openDocuments(conversationIdRef.current);
    } catch (e) {
      console.error("Error clearing all data:", e);
    } finally {
      setClearingCache(false);
    }
  };

  // --- Sending ---------------------------------------------------------------------------------
  const [input, setInput] = useState("");

  /** Send a question on top of `history`, with matching passages if files are attached. */
  const ask = (question: string, history: ChatMessage[]) => {
    setMessages(compactAnswered(history));
    if (documents.length === 0) {
      void send(question);
      return;
    }
    const previous = history.filter((m) => m.role === "user").at(-1);
    const budget = getContextWindow(selectedModel) * PASSAGES_SHARE * CHARS_PER_TOKEN;
    const passages = findPassages(
      documents,
      question,
      Math.min(MAX_PASSAGES_CHARS, budget),
      previous && getQuestion(previous.content),
    );
    void send(buildPrompt(question, passages));
  };

  const sendText = async (text: string): Promise<boolean> => {
    if (!isWebGPUSupported) {
      setShowWebGPUModal(true);
      return false;
    }
    if (!(await ensureModelLoaded())) return false;
    ask(text, messages);
    return true;
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || isStreaming || readingDocuments.length > 0) return;
    setInput("");
    // Put the text back if the model could not be loaded, so nothing typed is lost
    if (!(await sendText(text))) setInput(text);
  };

  const handleRegenerate = async () => {
    if (await ensureModelLoaded()) regenerate();
  };

  /** Replace a user message with new text and answer again from that point. */
  const handleEditMessage = async (messageId: string, text: string) => {
    const index = messages.findIndex((m) => m.id === messageId);
    if (index === -1 || isStreaming) return;
    if (!(await ensureModelLoaded())) return;
    ask(text, messages.slice(0, index));
  };

  const currentModelName = modelIdMap[selectedModel] || selectedModel;

  const [supportsF16, setSupportsF16] = useState<boolean | undefined>();
  useEffect(() => {
    void detectF16Support().then(setSupportsF16);
  }, []);

  const modelUpgrade = useMemo<ModelUpgrade | null>(() => {
    const isTooSmall =
      getModelRatings(getBaseModelName(selectedModel)).paramsB < MIN_DOCUMENT_MODEL_B;
    if (!isTooSmall) return null;
    const base = getBaseModelName(BOTPSY_DEFAULT_MODEL_ID);
    const builds = customModels.filter((m) => getBaseModelName(m.model_id) === base);
    // Prefer a build that is already here, then one this GPU can run
    const build =
      builds.find((m) => cachedModelIds.has(m.model_id)) ??
      builds.find((m) => supportsF16 !== false || !m.model_id.includes("f16_")) ??
      builds[0];
    if (!build) return null;
    const megabytes = estimateDownloadMB(base, build.quantization_id, getModelRatings(base));
    return {
      currentName: currentModelName,
      suggestedName: "BotPsy 0.8B",
      cost: cachedModelIds.has(build.model_id)
        ? "Already on this device"
        : megabytes
          ? `Downloads about ${Math.round(megabytes / 50) * 50} MB, once`
          : "Downloads once",
      onSwitch: () => setSelectedModel(build.model_id),
    };
  }, [selectedModel, currentModelName, cachedModelIds, supportsF16, setSelectedModel]);

  const modelStatus: ModelStatus = isLoading
    ? "loading"
    : engine.isReady && engine.currentModelId === selectedModel
      ? "ready"
      : "idle";

  // Rough size of the conversation in the model's context window. WebLLM only reports the
  // tokens it newly processed per turn, so the first turn's exact prompt size (system prompt,
  // tool definitions, first message) is the base and later messages are estimated from length.
  const contextUsage = useMemo<ContextUsage | null>(() => {
    const firstAssistant = messages.findIndex((m) => m.role === "assistant");
    const base = (messages[firstAssistant]?.meta?.usage as UsageLike | undefined)?.prompt_tokens;
    if (firstAssistant === -1 || !base) return null;
    const rest = messages.slice(firstAssistant).reduce((chars, m) => chars + m.content.length, 0);
    // The first prompt was measured with its passages, which later turns leave out
    const first = messages.find((m) => m.role === "user");
    const dropped =
      first && getQuestion(first.content) === first.content
        ? (getPassages(first)?.items.reduce((chars, p) => chars + p.text.length, 0) ?? 0)
        : 0;
    return {
      used: Math.max(0, Math.round(base + (rest - dropped) / CHARS_PER_TOKEN)),
      limit: getContextWindow(selectedModel),
    };
  }, [messages, selectedModel]);

  // --- Keyboard shortcuts ----------------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === "k") {
        event.preventDefault();
        setIsPaletteOpen((open) => !open);
      } else if (mod && event.shiftKey && key === "o") {
        event.preventDefault();
        handleNewChat();
      } else if (mod && !event.shiftKey && key === "b") {
        event.preventDefault();
        setIsSidebarOpen((open) => !open);
      } else if (event.key === "Escape" && isStreaming) {
        // Leave Escape to whatever dialog or popover is open
        if (!document.querySelector('[role="dialog"]')) stop();
      } else if (event.key === "/" && !mod && !isTypingTarget(event.target)) {
        event.preventDefault();
        composerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewChat, isStreaming, stop]);

  // --- Command palette -------------------------------------------------------------------------
  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const commands: PaletteCommand[] = [];
    const action = (command: Omit<PaletteCommand, "group">) =>
      commands.push({ group: "Actions", ...command });

    if (isStreaming) {
      action({ id: "stop", label: "Stop generating", hint: "Esc", icon: <StopIcon />, run: stop });
    }
    action({
      id: "new-chat",
      label: "New chat",
      hint: "⇧⌘O",
      icon: <NewChatIcon />,
      run: handleNewChat,
    });
    action({
      id: "sidebar",
      label: isSidebarOpen ? "Hide sidebar" : "Show sidebar",
      hint: "⌘B",
      keywords: "history chats notes",
      icon: <SidebarIcon />,
      run: () => setIsSidebarOpen((open) => !open),
    });
    if (toolsSupported) {
      action({
        id: "tools",
        label: toolsEnabled ? "Turn tools off" : "Turn tools on",
        keywords: "tool calling calculator notes timer",
        icon: <WrenchIcon />,
        run: () => setToolsEnabled(!toolsEnabled),
      });
    }
    if (thinkingSupported) {
      action({
        id: "thinking",
        label: thinkingEnabled ? "Turn thinking off" : "Turn thinking on",
        keywords: "reasoning think",
        icon: <LightbulbIcon />,
        run: () => setThinkingEnabled(!thinkingEnabled),
      });
    }
    action({
      id: "theme",
      label: resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme",
      keywords: "appearance mode",
      icon: resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />,
      run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    });
    if (messages.length > 0) {
      action({
        id: "export",
        label: "Export this chat as Markdown",
        keywords: "download save",
        icon: <DownloadIcon />,
        run: () => handleExport(),
      });
    }
    action({
      id: "settings",
      label: "Open settings",
      keywords: "preferences temperature instructions",
      icon: <SettingsIcon />,
      run: () => setIsSettingsOpen(true),
    });
    action({
      id: "faq",
      label: "Open FAQ",
      keywords: "help questions",
      icon: <HelpCircleIcon />,
      run: () => setIsFAQOpen(true),
    });

    conversations.forEach((conversation, index) => {
      commands.push({
        id: `chat-${conversation.id}`,
        group: "Chats",
        label: conversation.title,
        keywords: getQuestion(
          conversation.messages.find((m) => m.role === "user")?.content ?? "",
        ).slice(0, 200),
        icon: <ChatIcon />,
        searchOnly: index >= 4,
        run: () => handleSelectConversation(conversation.id),
      });
    });

    if (!isStreaming && !isLoading) {
      const modelCommands: Array<PaletteCommand & { rank: number }> = [];
      for (const group of hierarchicalGroups) {
        for (const model of group.models) {
          // One entry per model: the build already on this device, else the usual 4-bit one
          const quant =
            model.quantizations.find((q) => cachedModelIds.has(q.modelId)) ??
            model.quantizations.find((q) => q.value === "q4f16_1") ??
            model.quantizations[0];
          if (!quant || quant.modelId === selectedModel) continue;
          const cached = cachedModelIds.has(quant.modelId);
          const tags = model.tags ?? [];
          modelCommands.push({
            id: `model-${quant.modelId}`,
            group: "Switch model",
            label: model.name,
            hint: cached ? "On device" : tags.includes("tools") ? "tools" : undefined,
            keywords: `model ${group.label} ${tags.join(" ")}`,
            searchOnly: !cached && group.label !== "QVAC",
            // Downloaded models first, then the newest ones
            rank: cached ? 0 : group.label === "QVAC" ? 1 : tags.includes("new") ? 2 : 3,
            run: () => setSelectedModel(quant.modelId),
          });
        }
      }
      modelCommands.sort((a, b) => a.rank - b.rank);
      commands.push(...modelCommands);
    }
    return commands;
  }, [
    isStreaming,
    isLoading,
    stop,
    handleNewChat,
    isSidebarOpen,
    toolsSupported,
    toolsEnabled,
    setToolsEnabled,
    thinkingSupported,
    thinkingEnabled,
    setThinkingEnabled,
    resolvedTheme,
    setTheme,
    messages.length,
    handleExport,
    conversations,
    handleSelectConversation,
    hierarchicalGroups,
    cachedModelIds,
    selectedModel,
    setSelectedModel,
  ]);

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
        onRename={renameConversation}
        onTogglePinned={togglePinned}
        onExport={handleExport}
      />

      <div className={styles.chatColumn}>
        <ChatHeader
          modelName={currentModelName}
          modelStatus={modelStatus}
          loadProgress={progress}
          modelCached={cachedModelIds.has(selectedModel)}
          appSaved={isAppSaved}
          onPaletteClick={() => setIsPaletteOpen(true)}
          onSettingsClick={() => setIsSettingsOpen(true)}
          onSupportClick={() => {
            setSupportVariant("default");
            setIsSupportOpen(true);
          }}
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
            onSend={() => void handleSend()}
            onStop={stop}
            onRegenerate={() => void handleRegenerate()}
            onEditMessage={(id, text) => void handleEditMessage(id, text)}
            composerRef={composerRef}
            selectedModel={selectedModel}
            onModelChange={setSelectedModel}
            hierarchicalGroups={hierarchicalGroups}
            modelIdMap={modelIdMap}
            cachedModelIds={cachedModelIds}
            getCachedModels={getCachedModels}
            loading={isLoading}
            loadingProgress={progress}
            loadingText={loadingText}
            loadError={error}
            currentModelName={currentModelName}
            onRetryLoad={error ? () => void ensureModelLoaded() : undefined}
            onSuggestionSelect={(text) => void sendText(text)}
            suggestions={
              documents.length > 0
                ? DOCUMENT_SUGGESTIONS
                : toolsActive
                  ? TOOL_SUGGESTIONS
                  : CHAT_SUGGESTIONS
            }
            toolsSupported={toolsSupported}
            toolsEnabled={toolsEnabled}
            onToolsToggle={setToolsEnabled}
            tools={builtinTools}
            disabledTools={disabledTools}
            onToggleTool={handleToggleTool}
            contextUsage={contextUsage}
            documents={documents}
            readingDocuments={readingDocuments}
            onAddFiles={(files) => void addFiles(files)}
            onRemoveDocument={removeDocument}
            onTrySample={() => void addFiles([createSampleFile()])}
            modelUpgrade={modelUpgrade}
            toolsPaused={toolsPaused}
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

      <SupportModal open={isSupportOpen} onOpenChange={setIsSupportOpen} variant={supportVariant} />
      <FAQModal open={isFAQOpen} onOpenChange={setIsFAQOpen} />
      <CommandPalette
        open={isPaletteOpen}
        onOpenChange={setIsPaletteOpen}
        commands={paletteCommands}
      />
      <Toaster />
    </div>
  );
}
