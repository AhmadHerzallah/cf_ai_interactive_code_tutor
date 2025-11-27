# Interactive Code Tutor

An AI-powered educational platform that teaches programming through conversation, visual diagrams, and interactive coding exercises.

## Overview

Interactive Code Tutor is a conversational learning platform built on Cloudflare's Agent SDK. Instead of traditional tutorials, it uses GPT-4o to teach programming concepts through Socratic dialogue, custom metaphors, Mermaid diagrams, and hands-on coding challenges with real-time validation.

**Key Innovation:** The tutor creates **skeleton code exercises** (not complete solutions) and provides **contextualized congratulations** when students pass all test cases, making the learning experience feel personal and encouraging.

**Current Deployment:** Cloudflare Workers

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Cloudflare Workers Edge                      │
│                                                                 │
│  ┌────────────────┐         ┌──────────────────┐                │
│  │  React Client  │────────▶│  Agent Server    │                │
│  │  (Vite + TSX)  │  HTTP   │  (server.ts)     │                │
│  └────────────────┘         └──────────────────┘                │
│         │                            │                          │
│         │                            ▼                          │
│         │                   ┌──────────────────┐                │
│         │                   │  OpenAI GPT-4o   │                │
│         │                   │  (AI SDK)        │                │
│         │                   └──────────────────┘                │
│         │                            │                          │
│         ▼                            ▼                          │
│  ┌────────────────────────────────────────────┐                 │
│  │         Agent Tools                        │                 │
│  │  ┌──────────────┐  ┌──────────────┐        │                 │
│  │  │ Mermaid      │  │ Code         │        │                 │
│  │  │ Diagram      │  │ Workspace    │        │                 │
│  │  │ Generator    │  │ (Pyodide)    │        │                 │
│  │  └──────────────┘  └──────────────┘        │                 │
│  └────────────────────────────────────────────┘                 │
└─────────────────────────────────────────────────────────────────┘
```

**Benefits:**
- **Edge deployment** - Low latency worldwide via Cloudflare's global network
- **Real-time streaming** - Responses stream as GPT generates them
- **In-browser code execution** - Python runs via Pyodide (no server needed)
- **Serverless** - Scales automatically, pay only for usage
- **Modern UI** - ChatGPT-inspired full-width interface

---

## How It Works

### 1. **Conversational Teaching Flow**

```
1. User asks: "Teach me Python conditionals"
   ↓
2. GPT asks background questions
   ↓
3. GPT adapts explanation to user's level
   ↓
4. GPT generates Mermaid diagrams (technical + metaphor versions)
   ↓
5. GPT creates skeleton code exercise with test cases
   ↓
6. User writes code in Monaco editor
   ↓
7. Pyodide executes code + runs test cases
   ↓
8. System detects all tests passing
   ↓
9. Hidden context message sent to GPT
   ↓
10. GPT responds with personalized congratulations
   ↓
11. GPT suggests next concept to explore
```

### 2. **Tool System**

The tutor has access to three specialized tools:

| Tool | Purpose | Implementation |
|------|---------|----------------|
| **generateDiagram** | Creates Mermaid diagrams from structured data | Renders both technical and metaphor versions |
| **createCodeWorkspace** | Generates interactive coding exercises | Monaco editor + Pyodide runtime + test runner |
| **saveExplanation** | Saves important explanations for later | Stores key concepts for review |

### 3. **Skeleton Code Philosophy**

**Problem:** Traditional tutorials provide complete solutions, preventing students from learning through struggle.

**Solution:** GPT generates skeleton code with TODO comments:

```python
# ❌ WRONG: Complete solution
def check_voting_eligibility(age):
    if age >= 18:
        return "Eligible to vote"
    else:
        return "Not eligible to vote"

# ✅ CORRECT: Skeleton code
def check_voting_eligibility(age):
    # TODO: Check if age is 18 or above
    # Return "Eligible to vote" if yes, otherwise "Not eligible to vote"
    pass
```

### 4. **Test Case Validation**

Test cases use **function-based exercises** to enable proper validation:

```python
# Student's function
def check_voting_eligibility(age):
    # Student implements this
    pass

# Test cases can call with different inputs
print(check_voting_eligibility(18))  # Expected: "Eligible to vote"
print(check_voting_eligibility(16))  # Expected: "Not eligible to vote"
```

---

## Problems & Solutions

During development, we encountered **three critical issues** that affected the learning experience.

### Problem 1: System Messages Visible in Chat

**Symptom:**
```
[SYSTEM: Student completed coding exercise]
Exercise: Write a function 'check_voting_eligibility'...
Language: python
Test Cases Passed: 3/3
```

This internal context message (meant only for GPT) was appearing in the user's chat interface.

**Root Cause:**
The `onAllTestsPass` callback in `CodeWorkspace.tsx` sent a message to GPT with exercise context, but the UI displayed all messages including system messages.

**Fix:**
Added content-based filtering in [app.tsx:240-246](src/app.tsx#L240-L246):
```tsx
{agentMessages.filter((m: any) => {
  // Hide system messages that start with [SYSTEM:
  const firstPart = m.parts?.[0];
  if (firstPart?.type === "text" && firstPart.text?.startsWith('[SYSTEM:')) {
    return false;
  }
  return true;
}).map((m, index) => {
```

**Result:** System messages now hidden from UI while still reaching GPT for contextualized responses.

---

### Problem 2: Test Cases Failing with Inline Code

**Symptom:**
User reported test cases behaving unexpectedly. Example:
```python
age = 18  # Code executes immediately
if age >= 18:
    print("Eligible")

# Test case tries to change age, but code already ran!
age = 16  # Too late - if statement already executed
```

Result: 2 out of 3 test cases passing, changing the hardcoded value breaks different tests.

**Root Cause:**
GPT was generating exercises with **inline executable code** instead of **callable functions**. This prevented test cases from running the code multiple times with different inputs.

**Fix:**
Updated AI prompt in [server.ts:89-105](src/server.ts#L89-L105):
```typescript
**CRITICAL: Always provide SKELETON code, NEVER complete solutions!**

**Generating Test Cases - CRITICAL RULES:**
* **ALWAYS structure exercises as FUNCTIONS that can be called with different inputs**
* **NEVER create exercises where code executes immediately**
* Each testCases[i].input should CALL the student's function with test data
* Each testCases[i].expectedOutput should be the expected return value

**CORRECT approach:**
def check_voting_eligibility(age):
    # TODO: Implement this
    pass

# Test cases call the function
print(check_voting_eligibility(18))  # Expected: "Eligible"
print(check_voting_eligibility(16))  # Expected: "Not eligible"
```

**Result:** Test cases now work correctly, allowing students to validate their solutions properly.

---

### Problem 3: Generic Acknowledgments

**Symptom:**
When students passed all tests, GPT responded with generic messages like "Great job!" without acknowledging what they specifically accomplished.

**Root Cause:**
GPT had no context about which exercise the student completed, what programming concept it tested, or how many test cases passed.

**Fix:**
Implemented contextualized success detection in [app.tsx:393-415](src/app.tsx#L393-L415):

1. **Detect success** in `CodeWorkspace.tsx`:
```tsx
const allPassed = results.every(r => r.passed);
if (allPassed && !hasNotifiedSuccess.current) {
  hasNotifiedSuccess.current = true;
  onAllTestsPass();
}
```

2. **Send context to GPT** in `app.tsx`:
```tsx
onAllTestsPass={() => {
  const contextMessage = `[SYSTEM: Student completed coding exercise]
Exercise: ${output.description}
Language: ${output.language}
Test Cases Passed: ${output.testCases?.length}/${output.testCases?.length}

Please send a congratulatory message that:
1. Acknowledges their specific accomplishment
2. Highlights what concept they just mastered
3. Offers to explain any part they found tricky
4. Suggests a next challenge or related concept to explore`;

  sendMessage({ role: "user", parts: [{ type: "text", text: contextMessage }] }, {});
}}
```

**Result:** GPT now responds with personalized congratulations like:
> "Incredible job! You've successfully implemented the `grade_student` function and passed all 5 test cases flawlessly. That's a huge accomplishment—well done! 🙌
>
> This exercise showcased your mastery of **if-elif-else logical structures**, which allow you to handle multiple conditions in a clean and organized way..."

---

## Key Design Decisions

### 1. Why Function-Based Exercises?

**Decision:** Always generate exercises as functions with parameters, never inline code.

**Rationale:**
- **Reusability:** Test cases can call the function multiple times with different inputs
- **Validation:** Enables proper testing of student implementations
- **Real-world practice:** Functions are fundamental to programming
- **Prevents hardcoding:** Students can't just hardcode one test case

**Alternative considered:** Inline code with variable assignments
**Rejected because:** Test cases can't override variables after code executes

---

### 2. Why Pyodide for Code Execution?

**Decision:** Run Python in the browser via Pyodide instead of server-side execution.

**Rationale:**
- **Security:** No server-side code execution risks
- **Instant feedback:** No network latency
- **Scalability:** Zero server load for code execution
- **Offline capability:** Works without backend

**Limitation:** Only Python supported (JavaScript possible with eval, but security-wise? Not worth it **[for now.]** )

---

### 3. Why Skeleton Code Instead of Complete Solutions?

**Decision:** GPT generates TODO comments and function signatures, not implementations.

**Rationale:**
- **Active learning:** Students learn by doing, not reading
- **Struggle is valuable:** Productive struggle leads to better retention
- **Prevents copy-paste:** Forces students to understand the logic
- **Builds confidence:** Passing tests after writing own code is rewarding

**Configuration in GPT prompt:**
```
NEVER provide the complete solution in initialCode
ALWAYS provide skeleton/template code with TODO comments
Use pass or placeholder return values
```

---

## Project Structure

```
agents-starter/
├── src/
│   ├── app.tsx                      # Main chat interface (React)
│   ├── client.tsx                   # Client-side entry point
│   ├── server.ts                    # Agent logic & GPT configuration
│   ├── tools.ts                     # Tool definitions (diagrams, code workspaces)
│   ├── styles.css                   # UI styling (ChatGPT-inspired)
│   ├── components/
│   │   ├── code-workspace/
│   │   │   └── CodeWorkspace.tsx    # Monaco editor + Pyodide runner
│   │   ├── mermaid-diagram/
│   │   │   └── MermaidDiagram.tsx   # Mermaid diagram renderer
│   │   ├── markdown/
│   │   │   └── Markdown.tsx         # Markdown renderer for chat
│   │   └── ui/                      # Shared UI components
│   └── utils.ts                     # Helper functions
├── wrangler.jsonc                   # Cloudflare Workers configuration
├── package.json
└── README.md                        # This file
```

---

## Environment Variables

Create a `.dev.vars` file in the project root:

```bash
# OpenAI API Key (required)
OPENAI_API_KEY=sk-proj-...
```

For production deployment, set the secret via Wrangler:
```bash
npx wrangler secret put OPENAI_API_KEY
```

**Note:** The API key is accessed server-side in `server.ts`, never exposed to the browser.

---

## Deployment

### Prerequisites

- Cloudflare account
- Wrangler CLI installed (`npm install -g wrangler`)
- OpenAI API key

### Deploy to Cloudflare Workers

1. **Install dependencies:**
```bash
npm install
```

2. **Set OpenAI API key:**
```bash
npx wrangler secret put OPENAI_API_KEY
```

3. **Deploy:**
```bash
npm run deploy
```

4. **Access the application:**
```
https://your-worker-name.your-subdomain.workers.dev
```

### Local Development

```bash
npm start
```

**Note:** You'll need `.dev.vars` with your OpenAI API key for local development.

---

## Development

### Running Locally

```bash
npm install
npm start
```

### Project Setup from Template

```bash
npx create-cloudflare@latest --template cloudflare/agents-starter
cd agents-starter
npm install
```

### Customizing the Tutor

#### 1. Modify Teaching Approach

Edit the system prompt in [server.ts:41-140](src/server.ts#L41-L140):
```typescript
const systemPrompt = `You are an Interactive Code Tutor...`;
```

#### 2. Add New Programming Languages

Update `CodeWorkspace.tsx` to support additional languages:
- Add language to Monaco editor configuration
- Add runtime support (e.g., QuickJS for JavaScript)
- Update test case execution logic

#### 3. Customize Themes

Edit [styles.css:7-34](src/styles.css#L7-L34):
```css
/* Color variables */
--color-orange-500: #F48120;
--color-purple-500: #8B5CF6;
--color-cyan-500: #06B6D4;
--color-green-500: #22C55E;
```

#### 4. Create New Tools

Add tools in [tools.ts:12-115](src/tools.ts#L12-L115):
```typescript
const myNewTool = tool({
  description: "Tool description for GPT",
  parameters: z.object({
    param: z.string()
  }),
  execute: async ({ param }) => {
    // Implementation
    return result;
  }
});
```

---

## Technical Stack

- **Frontend:** React 18 with TypeScript
- **Build Tool:** Vite
- **Runtime:** Cloudflare Workers
- **AI:** OpenAI GPT-4o (via Vercel AI SDK)
- **Code Editor:** Monaco Editor
- **Python Runtime:** Pyodide (WebAssembly)
- **Diagrams:** Mermaid.js
- **Styling:** Tailwind CSS
- **Agent Framework:** Cloudflare Agents SDK
- **Streaming:** Server-Sent Events (SSE)

---

## Teaching Philosophy

### The Socratic Method

Instead of lecturing, the tutor:
1. Asks questions to understand the student's background
2. Builds explanations step-by-step through dialogue
3. Checks understanding before moving forward
4. Uses analogies and metaphors tailored to the student

### Active Learning

Students learn by:
- **Writing code** (not just reading)
- **Debugging failures** (productive struggle)
- **Passing tests** (immediate validation)
- **Exploring concepts** (curiosity-driven)

### Personalized Feedback

The tutor:
- Acknowledges specific accomplishments
- Highlights mastered concepts
- Suggests related topics to explore
- Offers to clarify confusing parts

---

## Wanna contribute? Feel free to learn about the tools here

- [Cloudflare Agents Documentation](https://developers.cloudflare.com/agents/)
- [Vercel AI SDK](https://sdk.vercel.ai/docs/introduction)
- [Pyodide Documentation](https://pyodide.org/)
- [Mermaid.js Documentation](https://mermaid.js.org/)
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)

---

## License

MIT
