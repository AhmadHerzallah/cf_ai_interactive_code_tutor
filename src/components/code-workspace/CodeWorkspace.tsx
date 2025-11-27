import { useState, useRef, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { Play, Check, X, Confetti } from "@phosphor-icons/react";
import { Button } from "@/components/button/Button";

interface CodeWorkspaceProps {
  initialCode: string;
  language: string;
  description?: string;
  id?: string;
  testCases?: Array<{ input: string; expectedOutput: string; description?: string }>;
  onAllTestsPass?: () => void;
}

export function CodeWorkspace({
  initialCode,
  language,
  description,
  id,
  testCases,
  onAllTestsPass
}: CodeWorkspaceProps) {
  const [code, setCode] = useState(initialCode);
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [testResults, setTestResults] = useState<Array<{ passed: boolean; description?: string; output: string; expected?: string }>>([]);
  const [allTestsPassed, setAllTestsPassed] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const pyodideRef = useRef<any>(null);
  const hasNotifiedSuccess = useRef(false);

  // Initialize Pyodide on mount
  useEffect(() => {
    if (language === "python" && !pyodideRef.current) {
      loadPyodide();
    }
  }, [language]);

  const loadPyodide = async () => {
    try {
      // @ts-ignore - Pyodide is loaded globally
      const pyodide = await window.loadPyodide({
        indexURL: "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/"
      });
      pyodideRef.current = pyodide;
    } catch (error) {
      console.error("Failed to load Pyodide:", error);
    }
  };

  const runPythonCode = async (codeToRun: string): Promise<string> => {
    if (!pyodideRef.current) {
      await loadPyodide();
    }

    try {
      // Capture stdout
      pyodideRef.current.runPython(`
import sys
from io import StringIO
sys.stdout = StringIO()
`);

      // Run the user's code
      await pyodideRef.current.runPythonAsync(codeToRun);

      // Get the output
      const stdout = pyodideRef.current.runPython("sys.stdout.getvalue()");
      return stdout || "Code executed successfully (no output)";
    } catch (error: any) {
      return `Error: ${error.message}`;
    }
  };

  const handleRun = async () => {
    setIsRunning(true);
    setOutput("");
    setTestResults([]);

    try {
      if (language === "python") {
        const result = await runPythonCode(code);
        setOutput(result);
      } else {
        setOutput("Language not supported yet. Only Python is currently supported.");
      }
    } catch (error: any) {
      setOutput(`Error: ${error.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunTests = async () => {
    if (!testCases || testCases.length === 0) return;

    setIsRunning(true);
    setOutput("");
    const results: Array<{ passed: boolean; description?: string; output: string; expected?: string }> = [];

    for (const testCase of testCases) {
      try {
        // Run the student's code plus the test input so tests validate their solution
        const combinedCode = `${code}\n\n${testCase.input}`;
        const result = await runPythonCode(combinedCode);
        const passed = result.trim() === testCase.expectedOutput.trim();

        results.push({
          passed,
          description: testCase.description,
          output: result,
          expected: testCase.expectedOutput
        });
      } catch (error: any) {
        results.push({
          passed: false,
          description: testCase.description,
          output: `Error: ${error.message}`,
          expected: testCase.expectedOutput
        });
      }
    }

    setTestResults(results);
    setIsRunning(false);

    // Check if all tests passed
    const allPassed = results.length > 0 && results.every(r => r.passed);
    setAllTestsPassed(allPassed);

    if (allPassed && !hasNotifiedSuccess.current) {
      hasNotifiedSuccess.current = true;
      setShowSuccessMessage(true);

      // Trigger the callback to notify the chat
      if (onAllTestsPass) {
        onAllTestsPass();
      }

      // Hide success message after 5 seconds
      setTimeout(() => {
        setShowSuccessMessage(false);
      }, 5000);
    }
  };

  return (
    <div className="my-4 border-2 border-cyan-400/50 dark:border-cyan-600/50 rounded-xl overflow-hidden shadow-lg code-workspace-container">
      {description && (
        <div className="px-4 py-3 bg-gradient-to-r from-cyan-50 to-cyan-100/50 dark:from-cyan-950/30 dark:to-cyan-900/20 border-b-2 border-cyan-300/50 dark:border-cyan-700/50">
          <div className="flex items-center gap-2">
            <span className="text-cyan-500 text-lg font-bold">⚡</span>
            <p className="text-sm font-medium text-cyan-900 dark:text-cyan-100">{description}</p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-neutral-900">
        <Editor
          height="300px"
          language={language}
          value={code}
          onChange={(value) => setCode(value || "")}
          theme="vs-dark"
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2
          }}
        />
      </div>

      <div className="px-4 py-3 bg-gradient-to-r from-neutral-50 to-neutral-100/50 dark:from-neutral-800 dark:to-neutral-850 border-t-2 border-cyan-300/50 dark:border-cyan-700/50 flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={handleRun}
          disabled={isRunning}
          className="flex items-center gap-2 bg-gradient-to-r from-cyan-500 to-cyan-600 hover:from-cyan-600 hover:to-cyan-700 text-white border-cyan-400 shadow-md hover:shadow-lg transition-all"
        >
          <Play size={16} weight="fill" />
          {isRunning ? "Running..." : "Run Code"}
        </Button>

        {testCases && testCases.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRunTests}
            disabled={isRunning}
            className="flex items-center gap-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white border-green-400 shadow-md hover:shadow-lg transition-all"
          >
            <Check size={16} weight="bold" />
            Run Tests ({testCases.length})
          </Button>
        )}

        <span className="ml-auto text-xs font-bold px-2 py-1 rounded-md bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700">
          {language.toUpperCase()}
        </span>
      </div>

      {output && (
        <div className="px-4 py-3 bg-gradient-to-br from-neutral-900 to-black border-t-2 border-cyan-700/50">
          <p className="text-xs text-cyan-400 mb-2 font-semibold flex items-center gap-2">
            <span>▸</span> Output:
          </p>
          <pre className="text-sm text-neutral-100 font-mono whitespace-pre-wrap bg-black/30 p-3 rounded-lg border border-cyan-800/30">{output}</pre>
        </div>
      )}

      {showSuccessMessage && (
        <div className="px-4 py-3 bg-gradient-to-r from-green-500 to-green-600 border-t-2 border-green-400 animate-pulse">
          <div className="flex items-center gap-3 text-white">
            <Confetti size={24} weight="fill" className="animate-bounce" />
            <div>
              <p className="font-bold text-sm">All Tests Passed!</p>
              <p className="text-xs opacity-90">Great work! The AI tutor has been notified.</p>
            </div>
          </div>
        </div>
      )}

      {testResults.length > 0 && (
        <div className={`px-4 py-3 bg-gradient-to-br from-neutral-50 to-neutral-100/50 dark:from-neutral-800 dark:to-neutral-850 border-t-2 ${allTestsPassed ? 'border-green-400/50 dark:border-green-600/50' : 'border-cyan-300/50 dark:border-cyan-700/50'}`}>
          <p className={`text-xs mb-3 font-bold flex items-center gap-2 ${allTestsPassed ? 'text-green-700 dark:text-green-300' : 'text-neutral-700 dark:text-neutral-300'}`}>
            <span className={allTestsPassed ? 'text-green-500' : 'text-neutral-500'}>{allTestsPassed ? '✓✓✓' : '✓'}</span> Test Results: {allTestsPassed ? 'All Passed!' : `${testResults.filter(r => r.passed).length}/${testResults.length} Passed`}
          </p>
          <div className="space-y-2">
            {testResults.map((result, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg border-2 shadow-sm transition-all ${
                  result.passed
                    ? "bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-900/20 dark:to-green-800/10 border-green-400/50 dark:border-green-600/50"
                    : "bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-800/10 border-red-400/50 dark:border-red-600/50"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  {result.passed ? (
                    <Check size={16} className="text-green-600 dark:text-green-400" weight="bold" />
                  ) : (
                    <X size={16} className="text-red-600 dark:text-red-400" weight="bold" />
                  )}
                  <span className={`text-xs font-bold ${result.passed ? "text-green-700 dark:text-green-300" : "text-red-700 dark:text-red-300"}`}>
                    {result.description || `Test ${idx + 1}`}
                  </span>
                </div>
                {!result.passed && (
                  <pre className="text-xs text-red-600 dark:text-red-400 ml-6 mt-2 bg-white/50 dark:bg-black/20 p-2 rounded border border-red-200 dark:border-red-800">
                    {result.output}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
