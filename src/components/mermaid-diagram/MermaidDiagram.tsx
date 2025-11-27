import { useEffect, useRef, useState } from "react";
import mermaid from "mermaid";

interface MermaidDiagramProps {
  diagram: string;
  description?: string;
  id?: string;
}

export function MermaidDiagram({ diagram, description, id }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string>("");
  const diagramId = id || `mermaid-${Math.random().toString(36).substring(2, 11)}`;

  useEffect(() => {
    let cancelled = false;

    const renderDiagram = async () => {
      if (!diagram) return;

      try {
        // Initialize mermaid
        mermaid.initialize({
          startOnLoad: false,
          theme: "default",
          securityLevel: "loose",
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            curve: "basis"
          }
        });

        // Render the diagram
        const { svg: renderedSvg } = await mermaid.render(diagramId, diagram);

        if (!cancelled) {
          setSvg(renderedSvg);
          setError("");
        }
      } catch (err) {
        console.error('Mermaid rendering error:', err);
        if (!cancelled) {
          setError(String(err));
          setSvg("");
        }
      }
    };

    renderDiagram();

    return () => {
      cancelled = true;
    };
  }, [diagram, diagramId]);

  return (
    <div className="my-4 border-2 border-purple-400/50 dark:border-purple-600/50 rounded-xl overflow-hidden shadow-lg diagram-container">
      {description && (
        <div className="px-4 py-3 bg-gradient-to-r from-purple-50 to-purple-100/50 dark:from-purple-950/30 dark:to-purple-900/20 border-b-2 border-purple-300/50 dark:border-purple-700/50">
          <div className="flex items-center gap-2">
            <span className="text-purple-500 text-lg font-bold">✦</span>
            <p className="text-sm font-medium text-purple-900 dark:text-purple-100">{description}</p>
          </div>
        </div>
      )}

      {error ? (
        <div className="p-4 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-800/10 border-2 border-red-400/50 dark:border-red-600/50 rounded-lg m-3">
          <p className="text-red-600 dark:text-red-400 text-sm font-semibold">
            Failed to render diagram: {error}
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-xs font-medium text-red-700 dark:text-red-300">Show diagram code</summary>
            <pre className="mt-2 text-xs overflow-auto bg-white/50 dark:bg-black/30 p-2 rounded border border-red-200 dark:border-red-800">{diagram}</pre>
          </details>
        </div>
      ) : svg ? (
        <div
          ref={containerRef}
          className="mermaid-container bg-gradient-to-br from-white to-purple-50/30 dark:from-neutral-900 dark:to-purple-950/10 p-6 overflow-x-auto transition-opacity duration-200 opacity-100"
          aria-label={description || "Diagram"}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="p-6 bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/20 dark:to-purple-900/10 min-h-[200px] flex items-center justify-center">
          <div className="flex items-center gap-3">
            <div className="animate-spin h-5 w-5 border-3 border-purple-400 dark:border-purple-500 border-t-transparent rounded-full"></div>
            <p className="text-sm text-purple-700 dark:text-purple-300 font-medium">
              Rendering diagram...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
