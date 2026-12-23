import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { InvertEditor } from "../src/react/invert-editor.tsx";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <h1>mcpic example</h1>
      <InvertEditor />
    </StrictMode>,
  );
}
