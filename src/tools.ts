/**
 * Tool definitions for the Diagrammatic Storyteller AI Agent
 * Includes diagram generation from structured data
 */
import { tool, type ToolSet } from "ai";
import { z } from "zod/v3";

// In-memory storage for saved explanations (in production, use Cloudflare KV or Durable Objects)
const explanationStorage = new Map<string, any>();

/**
 * Helper: Generate Mermaid diagram syntax from structured data
 */
function generateMermaidDiagram(data: any): string {

  const { type, nodes, edges } = data;

  let mermaid = '';

  // Add diagram type
  if (type === 'flowchart') {
    mermaid += 'graph TD\n';
  } else if (type === 'sequence') {
    mermaid += 'sequenceDiagram\n';
  } else if (type === 'graph') {
    mermaid += 'graph LR\n';
  } else {
    mermaid += 'graph TD\n'; // default graph
  }

  // Helper: to escape special characters in node labels
  const escapeLabel = (label: string) => {
    // Replace double quotes with single quotes for Mermaid compatibility
    // fix for syntax error coming from GPT's response.
    return `"${label.replace(/"/g, "'")}"`;
  };

  // Add nodes
  if (nodes && Array.isArray(nodes)) {
    nodes.forEach((node: any) => {
      const shape = node.shape || 'rectangle';
      const id = node.id;
      const label = escapeLabel(node.label || node.id);

      // Different shapes
      if (shape === 'rectangle') {
        mermaid += `  ${id}[${label}]\n`;
      } else if (shape === 'rounded') {
        mermaid += `  ${id}(${label})\n`;
      } else if (shape === 'stadium') {
        mermaid += `  ${id}([${label}])\n`;
      } else if (shape === 'cylinder') {
        mermaid += `  ${id}[(${label})]\n`;
      } else if (shape === 'circle') {
        mermaid += `  ${id}((${label}))\n`;
      } else if (shape === 'diamond') {
        mermaid += `  ${id}{${label}}\n`;
      } else {
        mermaid += `  ${id}[${label}]\n`;
      }

      // Add styling if provided
      if (node.style) {
        mermaid += `  style ${id} ${node.style}\n`;
      }
    });
  }

  // Add edges/connections
  if (edges && Array.isArray(edges)) {
    edges.forEach((edge: any) => {
      const from = edge.from;
      const to = edge.to;
      const arrow = edge.arrow || '-->';

      if (edge.label) {
        // For Mermaid, edge labels must use pipe notation with quotes: A -->|"label"| B
        // Escape double quotes in the label text
        const label = edge.label.replace(/"/g, "'");
        mermaid += `  ${from} ${arrow}|"${label}"| ${to}\n`;
      } else {
        mermaid += `  ${from} ${arrow} ${to}\n`;
      }
    });
  }

  return mermaid;
}

/**
 * Generate a diagram from structured data
 */
const generateDiagram = tool({
  description: "Generate a visual diagram from structured data. The AI describes the diagram structure (nodes, edges, labels) and this tool converts it to a visual diagram. Use this to create technical diagrams, flowcharts, or metaphor-based visualizations.",
  inputSchema: z.object({
    type: z.enum(['flowchart', 'sequence', 'graph']).describe("Type of diagram: 'flowchart' (top-down), 'sequence' (sequence diagram), 'graph' (left-right)"),
    title: z.string().optional().describe("Optional title for the diagram"),
    description: z.string().describe("Brief description of what this diagram shows (for accessibility)"),
    nodes: z.array(z.object({
      id: z.string().describe("Unique identifier for this node (e.g., 'A', 'B', 'DNS_RESOLVER')"),
      label: z.string().describe("Display label for this node"),
      shape: z.enum(['rectangle', 'rounded', 'stadium', 'cylinder', 'circle', 'diamond']).optional().describe("Shape of the node (default: rectangle)"),
      style: z.string().optional().describe("Optional CSS-like styling (e.g., 'fill:#f9f,stroke:#333,stroke-width:2px')")
    })).describe("Array of nodes in the diagram"),
    edges: z.array(z.object({
      from: z.string().describe("ID of the source node"),
      to: z.string().describe("ID of the target node"),
      label: z.string().optional().describe("Optional label for the connection"),
      arrow: z.string().optional().describe("Arrow type (default: '-->')")
    })).describe("Array of connections between nodes")
  }),
  execute: async ({ type, title, description, nodes, edges }) => {
    try {
      const mermaidSyntax = generateMermaidDiagram({ type, title, nodes, edges });

      return {
        success: true,
        diagram: mermaidSyntax,
        description,
        type: 'mermaid'
      };
    } catch (error) {
      return {
        success: false,
        error: String(error)
      };
    }
  }
});

const saveExplanation = tool({
  description: "Save an explanation with its diagrams for later reference. Use this when the user asks to save or bookmark an explanation.",
  inputSchema: z.object({
    title: z.string().describe("A short title for this explanation (e.g., 'DNS Explained')"),
    concept: z.string().describe("The concept being explained"),
    theme: z.string().describe("The metaphor/theme used"),
    language: z.string().describe("The language used (e.g., English, Arabic)"),
    technicalExplanation: z.string().describe("The technical explanation text"),
    narrativeExplanation: z.string().describe("The narrative/metaphor explanation text"),
    technicalDiagram: z.string().describe("The technical diagram"),
    narrativeDiagram: z.string().describe("The narrative diagram")
  })
});

const listSavedExplanations = tool({
  description: "Get a list of all saved explanations",
  inputSchema: z.object({}),
  execute: async () => {
    const explanations = Array.from(explanationStorage.values());
    return {
      success: true,
      count: explanations.length,
      explanations: explanations.map(e => ({
        id: e.id,
        title: e.title,
        concept: e.concept,
        theme: e.theme,
        language: e.language,
        savedAt: e.savedAt
      }))
    };
  }
});

const getExplanation = tool({
  description: "Retrieve a previously saved explanation by its ID",
  inputSchema: z.object({
    id: z.string().describe("The ID of the saved explanation")
  }),
  execute: async ({ id }) => {
    const explanation = explanationStorage.get(id);
    if (!explanation) {
      return { success: false, error: "Explanation not found" };
    }
    return { success: true, explanation };
  }
});

const createCodeWorkspace = tool({
  description: "Create an interactive code editor where students can write, edit, and run code. Use this when teaching programming concepts to provide hands-on practice.",
  inputSchema: z.object({
    language: z.enum(['python', 'javascript', 'typescript']).describe("Programming language for the code editor"),
    initialCode: z.string().describe("Initial code to display in the editor (can be empty or a template)"),
    description: z.string().describe("Brief description of what this code demonstrates or what the student should do"),
    testCases: z.array(z.object({
      input: z.string().describe("Code to append and run for this test case"),
      expectedOutput: z.string().describe("Expected output from the test case"),
      description: z.string().optional().describe("Description of what this test case checks")
    })).optional().describe("Optional test cases to validate the student's code")
  }),
  execute: async ({ language, initialCode, description, testCases }) => {
    return {
      success: true,
      type: 'code-workspace',
      language,
      code: initialCode,
      description,
      testCases: testCases || []
    };
  }
});

export const tools = {
  generateDiagram,
  saveExplanation,
  listSavedExplanations,
  getExplanation,
  createCodeWorkspace
} satisfies ToolSet;


export const executions = {
  saveExplanation: async ({
    title,
    concept,
    theme,
    language,
    technicalExplanation,
    narrativeExplanation,
    technicalDiagram,
    narrativeDiagram
  }: any) => {
    const id = `explanation-${Date.now()}`;
    const explanation = {
      id,
      title,
      concept,
      theme,
      language,
      technicalExplanation,
      narrativeExplanation,
      technicalDiagram,
      narrativeDiagram,
      savedAt: new Date().toISOString()
    };

    explanationStorage.set(id, explanation);

    return {
      success: true,
      message: `Explanation "${title}" saved successfully`,
      id
    };
  }
};
