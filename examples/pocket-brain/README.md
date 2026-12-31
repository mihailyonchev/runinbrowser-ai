# Brain Pocket (runinbrowser-ai example)

This is a complete, production-ready example of how to build an AI-powered landing page and chat interface using `runinbrowser-ai`.

**Note:** This showcase is **vibe-coded 🎨**. While the core `runinbrowser-ai` library is where the primary engineering focus and resources are devoted, this example was built to quickly demonstrate the potential of browser-based AI.

## Features

- **Full Landing Page:** Hero section, "How it Works", and Waitlist integration.
- **Advanced Chat Interface:** Built with `useMLCEngine` and `useChat` hooks.
- **Tool Calling:** Built-in browser tools (calculator, unit converter, timer, date & time, notes, device status) that tool-trained models such as QVAC BotPsy and Qwen 3.5 can call, each switchable from the composer. See `src/features/chat/tools`.
- **Private Documents:** Attach or drop in PDFs and text files and ask about them. Files are parsed, searched and stored (IndexedDB) in the browser, and each answer lists the passages the model was given. See `src/features/chat/documents`.
- **Opens Offline:** A service worker saves the app, so it opens and reloads without a connection after the first visit and can be installed. Test it with `npm run build && npm run preview`: the dev server does not register it. See `src/features/shared/offline`.
- **Command Palette:** Cmd/Ctrl+K to search chats, switch models and run actions, plus shortcuts for new chat, sidebar and stop.
- **Rich Messages:** Syntax-highlighted code blocks with copy, tables, edit-and-resend, regenerate, read aloud, and per-response speed stats.
- **Custom Models:** QVAC BotPsy-0.8B is registered through `customModels`, reusing WebLLM's Qwen3.5-0.8B WebGPU library. See `src/config/models/custom-models.ts`.
- **Saved Conversations:** Search, pin, rename and export chats as Markdown. History, settings and notes persist in `localStorage`; nothing leaves the device.
- **Reasoning Controls:** Collapsible thought process and a per-model thinking toggle.
- **Modern UI:** Responsive design using CSS Modules and a clean, aesthetic look.
- **In-App Browser Support:** Special handling for Instagram/Twitter browsers to ensure WebGPU compatibility.
- **Optimized for WebGPU:** Direct hardware acceleration in the browser.

## Getting Started

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Run development server:**

   ```bash
   npm run dev
   ```

3. **Build for production:**
   ```bash
   npm run build
   ```

## Structure

- `src/features/chat`: Core chat logic and UI components.
- `src/components`: Reusable layout components like Hero, Header, and Footer.
- `src/hooks`: Custom hooks for browser detection and media queries.
- `src/assets/icons`: SVG icon system.

## runinbrowser-ai Integration

This example showcases the primary hooks from the `runinbrowser-ai` SDK:

```tsx
import { useMLCEngine, useChat } from "runinbrowser-ai";

const mlc = useMLCEngine({ customModels }); // prebuilt models + your own MLC builds
const chat = useChat({ engine: mlc.engine, tools }); // tools run in the browser
```

For more details on the SDK, see the [root README](../../README.md).
